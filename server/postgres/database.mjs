import postgres from 'postgres'
import { AsyncLocalStorage } from 'node:async_hooks'
import { readFileSync } from 'node:fs'

export async function connect(url) {
  if (!url || !/^postgres(ql)?:\/\//.test(url)) throw new Error('DATABASE_URL is required')
  const host = new URL(url).hostname
  const pooler = host.endsWith('.pooler.supabase.com')
  const tls = pooler ? { ssl: {
    ca: readFileSync(new URL('./supabase-ca.crt', import.meta.url), 'utf8'),
    servername: host, rejectUnauthorized: true,
  } } : {}
  const sql = postgres(url, { ...tls, max: pooler ? 2 : 5, idle_timeout: 20, connect_timeout: 10, prepare: false,
    types: { safeInteger: { to: 20, from: [20], serialize: String, parse(value) {
      const n = Number(value)
      if (!Number.isSafeInteger(n)) throw new Error('Unsafe integer')
      return n
    } } } })
  const scope = new AsyncLocalStorage()
  const transaction = work => sql.begin(async tx => {
    // Coordinate registry filesystem writes and role changes across API and CLI.
    await tx`SELECT pg_advisory_xact_lock(73512601)`
    return scope.run(tx, work)
  })
  try {
    await transaction(async () => {
      const tx = scope.getStore()
      await tx`CREATE TABLE IF NOT EXISTS invitation_migrations(version INTEGER PRIMARY KEY)`
      const applied = await tx`SELECT version FROM invitation_migrations`
      if (applied.some(row => row.version !== 1)) throw new Error('Unsupported database version')
      if (!applied.length) {
        await tx.unsafe(readFileSync(new URL('./001.sql',import.meta.url),'utf8')).simple()
        await tx`INSERT INTO invitation_migrations VALUES (1)`
      }
    })
  } catch (error) { await sql.end(); throw error }
  function prepare(statement) {
    let n = 0
    const text = statement.replaceAll('?', () => '$' + (++n))
    const query = (...values) => (scope.getStore() ?? sql).unsafe(text, values)
    return {
      get: async (...values) => (await query(...values))[0],
      all: async (...values) => Array.from(await query(...values)),
      run: async (...values) => ({changes: (await query(...values)).count}),
    }
  }
  return {prepare, transaction, close: () => sql.end()}
}
