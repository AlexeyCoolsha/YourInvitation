// Operator-only offline migration. The old database is always read-only.
import { DatabaseSync } from 'node:sqlite'
import { resolve } from 'node:path'
import { connect } from '../server/postgres/database.mjs'

const source = process.argv[2]
if (!source || process.argv.length !== 3) throw new Error('Expected path to a backed-up SQLite database')
const sqlite = new DatabaseSync(resolve(source), { readOnly: true })
const tables = ['template_categories','templates','template_versions','users','credentials',
  'account_profiles','primary_admin','invitations','invitation_drafts','invitation_publications',
  'active_publications','audit_events']
let db
try {
  sqlite.exec('BEGIN')
  if (sqlite.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
      sqlite.prepare('PRAGMA foreign_key_check').get()) throw new Error('Invalid SQLite source')
  if (sqlite.prepare('SELECT name FROM registry_migrations').all().length !== 6 ||
      !sqlite.prepare("SELECT 1 FROM registry_migrations WHERE name='006-accounts.sql'").get()) {
    throw new Error('Expected SQLite schema through migration 006')
  }
  db = await connect(process.env.DATABASE_URL)
  await db.transaction(async () => {
    for (const table of tables) {
      if (await db.prepare('SELECT 1 FROM '+table+' LIMIT 1').get()) throw new Error('Target is not empty')
      const columns = (await db.prepare('SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=? ORDER BY ordinal_position').all(table)).map(c=>c.column_name)
      if (!columns.length || columns.some(key=>!/^\w+$/.test(key))) throw new Error('Invalid target schema')
      const names = columns.join(',')
      const insert = db.prepare('INSERT INTO '+table+' ('+names+') VALUES ('+columns.map(()=>'?').join(',')+')')
      let count = 0
      for (const row of sqlite.prepare('SELECT '+names+' FROM '+table).iterate()) {
        if (table === 'template_versions' && (row.preview_path !== row.template_id+'/'+row.checksum+'/preview' ||
            row.published_path !== row.template_id+'/'+row.checksum+'/published' || !/^[a-z0-9-]+$/.test(row.template_id))) throw new Error('Invalid artifact path')
        await insert.run(...columns.map(k=>row[k] instanceof Uint8Array ? Buffer.from(row[k]) : row[k]))
        count++
      }
      if ((await db.prepare('SELECT count(*) AS n FROM '+table).get()).n !== count) throw new Error('Count mismatch: '+table)
    }
    for (const [table,column] of [['template_versions','release_order'],['audit_events','id']]) {
      await db.prepare("SELECT setval(pg_get_serial_sequence('"+table+"','"+column+"'),coalesce(max("+column+"),1),count(*)>0) FROM "+table).get()
    }
  })
  console.log('Import committed. Sessions excluded. Restore matching artifacts before starting the API.')
} finally {
  sqlite.close()
  await db?.close()
}
