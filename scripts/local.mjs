import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const mode = process.argv[2] ?? 'start'
if (!['start','stop','admin','check'].includes(mode)) throw new Error('Use npm run local')
const key = '.env.local-postgres'
if (!existsSync(key)) writeFileSync(key, randomBytes(32).toString('hex'), {flag:'wx',mode:0o600})
const password = readFileSync(key,'utf8').trim()
if (!/^[a-f0-9]{64}$/.test(password)) throw new Error('Invalid local PostgreSQL key')
const compose = (...args) => execFileSync('docker',['compose','--env-file','deploy/local.env','-f','compose.local.yaml',...args],{
  stdio:'inherit',env:{...process.env,INVITATION_LOCAL_PASSWORD:password}
})
if (mode === 'stop') {
  compose('stop')
  process.exit(0)
}
const npm = (...args) => execFileSync(process.execPath,[process.env.npm_execpath,...args],{stdio:'inherit'})
if (!existsSync('node_modules/vite') || !existsSync('node_modules/postgres') || !existsSync('node_modules/ajv')) npm('ci')
Object.assign(process.env,{
  NODE_ENV:'development', DATABASE_URL:'postgres://invitation:'+password+'@127.0.0.1:55432/invitation',
  TEMPLATE_ARTIFACT_ROOT:resolve('storage/local/artifacts'), TEMPLATE_RELEASE_INBOX:resolve('storage/local/releases'),
  API_PORT:'3001',PREVIEW_PORT:'3002',PREVIEW_ORIGIN:'http://127.0.0.1:3002',
  APP_ORIGIN:'http://127.0.0.1:5173', VITE_STATIC_ONLY:'false', VITE_TEMPLATE_CATALOG:'registry'
})
compose('up','-d','--wait','--wait-timeout','120','db')
if (mode === 'admin') {
  execFileSync(process.execPath,['scripts/account.mjs','bootstrap','admin'],{stdio:'inherit'})
  process.exit(0)
}
const {openTemplateRegistry} = await import('../server/postgres/template-registry.mjs')
const registry = await openTemplateRegistry()
try {
  const wedding = 'templates/wedding/wedding-invite'
  const manifest = JSON.parse(readFileSync(wedding+'/manifest.json','utf8'))
  if (!(await registry.listCategories()).some(c=>c.slug==='wedding')) {
    await registry.createCategory({slug:'wedding',name:'Свадьба'})
  }
  if (!(await registry.listTemplates()).some(t=>t.id===manifest.id)) {
    npm('--prefix',wedding,'ci')
    npm('--prefix',wedding,'run','build')
    await registry.registerPackage(resolve(wedding),{requireChecksum:false})
  }
} finally { await registry.close() }

const {startApi} = await import('../server/postgres/index.js')
const {createServer} = await import('vite')
const api = await startApi()
let vite
try {
  vite = await createServer({root:resolve('client'),configLoader:'runner',server:{host:'127.0.0.1',port:5173,strictPort:true}})
  await vite.listen()
  vite.printUrls()
  if (mode === 'check') {
    const get = path => fetch(process.env.APP_ORIGIN+path)
    assert.equal((await get('/')).status,200)
    assert.equal((await (await get('/api/health')).json()).status,'ok')
    assert.equal((await get('/api/auth/session')).status,401)
    const {templates} = await (await get('/api/templates')).json()
    const item = templates.find(t=>t.id==='wedding-invite')
    assert.equal(new URL(item.previewUrl).origin,process.env.PREVIEW_ORIGIN)
    assert.equal((await fetch(item.previewUrl)).status,200)
    console.log('Local site, API, PostgreSQL and preview OK')
  }
} catch (error) {
  await vite?.close()
  api.close()
  throw error
}
if (mode === 'check') {
  await vite.close()
  api.close()
}
