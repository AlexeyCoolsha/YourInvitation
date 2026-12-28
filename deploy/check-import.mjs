import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { openTemplateRegistry as old } from '../server/src/template-registry.mjs'
import { openTemplateRegistry } from '../server/postgres/template-registry.mjs'

const root = process.argv[2]
if (!root || new URL(process.env.DATABASE_URL).pathname !== '/migration_test') throw new Error('Use an isolated migration_test database')
const databasePath = join(root,'source.sqlite')
const source = old({databasePath,artifactRoot:join(root,'artifacts')})
const secret = randomUUID()
const account = await source.auth.provision('operator',secret,'ADMIN')
source.createCategory({slug:'wedding',name:'Свадьба'})
source.registerPackage('dist/wedding')
source.close()
const migrate = () => execFileSync(process.execPath,['scripts/import-sqlite.mjs',databasePath],{stdio:'pipe'})
migrate()
assert.throws(migrate)
const target = await openTemplateRegistry({artifactRoot:join(root,'artifacts')})
try {
  const {user} = await target.auth.login({login:'operator',password:secret},'local')
  assert.equal(user.id,account.id)
  assert.equal(user.permanent,true)
  assert.equal((await target.listPublicTemplates())[0].id,'wedding-invite')
} finally { await target.close() }
