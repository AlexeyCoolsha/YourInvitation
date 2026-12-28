import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { openTemplateRegistry } from '../server/postgres/template-registry.mjs'
import { ApiError } from '../server/postgres/auth.mjs'

async function readPassword() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('TTY required')
  const muted = new Writable({ write(chunk, encoding, done) { done() } })
  const input = createInterface({ input: process.stdin, output: muted, terminal: true, historySize: 0 })
  try {
    process.stdout.write('Password (15–256 characters): ')
    const password = await input.question('')
    process.stdout.write('\nRepeat password: ')
    if (password !== await input.question('')) throw new ApiError(400, 'password_mismatch')
    return password
  } finally {
    input.close()
    process.stdout.write('\n')
  }
}

const [command, login, ...rest] = process.argv.slice(2)
if (!['bootstrap', 'create-user', 'revoke'].includes(command) || !login || rest.length) {
  console.error('Usage: node scripts/account.mjs bootstrap|create-user|revoke LOGIN')
  process.exitCode = 1
} else {
  let registry
  try {
    const password = command === 'revoke' ? null : await readPassword()
    registry = await openTemplateRegistry()
    if (command === 'revoke') console.log('Revoked sessions:', await registry.auth.revoke(login))
    else console.log(await registry.auth.provision(login, password, command === 'bootstrap' ? 'ADMIN' : 'USER'))
  } catch (error) {
    console.error(error instanceof ApiError ? error.code : 'Account operation failed. Check terminal, login and database.')
    process.exitCode = 1
  } finally { await registry?.close() }
}
