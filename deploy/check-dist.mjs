import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const [root,data] = process.argv.slice(2)
const env = { ...process.env, INVITATION_DATA:data }
const cli = (...args) => execFileSync(process.execPath,['start.mjs','template',...args],{cwd:root,env,stdio:'inherit'})
cli('category:create','wedding','--name','Свадьба')
cli('template:register','--package','wedding')
const moduleAt = path => import(pathToFileURL(join(root,path)))
const {openTemplateRegistry} = await moduleAt('server/src/template-registry.mjs')
const {createApiServer} = await moduleAt('server/src/http.js')
const registry = openTemplateRegistry({databasePath:join(data,'registry.sqlite'),artifactRoot:join(data,'artifacts'),releaseInbox:join(data,'releases')})
const api = createApiServer({registry,appOrigin:'https://site.example.org',previewOrigin:'https://preview.example.org'})
try {
  api.listen(0,'127.0.0.1')
  await once(api,'listening')
  const get = path => fetch('http://127.0.0.1:'+api.address().port+'/api/'+path)
  assert.deepEqual(await (await get('health')).json(),{status:'ok'})
  assert.equal((await (await get('templates')).json()).templates[0].id,'wedding-invite')
  assert.equal((await get('admin/users')).status,403)
} finally { api.close(); registry.close() }
