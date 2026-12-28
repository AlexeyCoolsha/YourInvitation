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
const {openTemplateRegistry} = await moduleAt('server/postgres/template-registry.mjs')
const {createApiServer} = await moduleAt('server/postgres/http.js')
const registry = await openTemplateRegistry({artifactRoot:join(data,'artifacts'),releaseInbox:join(data,'releases')})
const api = createApiServer({registry,appOrigin:'https://site.example.org',previewOrigin:'https://preview.example.org'})
try {
  api.listen(0,'127.0.0.1')
  await once(api,'listening')
  const get = path => fetch('http://127.0.0.1:'+api.address().port+'/api/'+path)
  assert.deepEqual(await (await get('health')).json(),{status:'ok'})
  assert.equal((await (await get('templates')).json()).templates[0].id,'wedding-invite')
  assert.equal((await get('admin/users')).status,403)
  const secret = crypto.randomUUID()
  await registry.auth.provision('operator',secret,'ADMIN')
  const session = await registry.auth.login({login:'operator',password:secret},'local')
  const token = session.token
  assert.equal((await registry.auth.current(token)).permanent,true)
  const user = await registry.auth.register({login:'guest',password:secret,email:'guest@example.org',birthDate:'1999-01-01',firstName:'Test',lastName:'Guest',consent:true},'local')
  assert.equal((await registry.accounts.list(token)).users.length,2)
  await assert.rejects(registry.accounts.list(user.token),{status:403})
  const options = await registry.invitations.options(token)
  const t = options.templates[0]
  const draft = await registry.invitations.change(token,null,{ownerId:user.user.id,title:'Demo',templateId:t.id,templateVersion:t.version})
  assert.equal((await registry.invitations.list(user.token)).length,1)
  await registry.invitations.change(token,draft.id,{expectedRevision:1,data:draft.data})
  await assert.rejects(registry.invitations.change(token,draft.id,{expectedRevision:1,data:draft.data}),{status:409})
  assert.ok((await registry.invitations.history(token,new URLSearchParams())).events.length)
  await registry.accounts.change(token,user.user.id,'promote')
  assert.equal(await registry.auth.current(user.token),null)
  await registry.auth.logout(token)
  assert.equal(await registry.auth.current(token),null)
} finally { api.close(); await registry.close() }
