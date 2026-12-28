import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const digest = value => createHash('sha256').update(value).digest()
const lifetime = 8 * 60 * 60
const windowMs = 15 * 60 * 1000
const hashPassword = (password, salt) => derive(password, salt, 64, {
  N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024,
})

export class ApiError extends Error {
  constructor(status, code) {
    super(code)
    this.status = status
    this.code = code
  }
}

function normalize(login, password) {
  if (typeof login !== 'string' || !/^[a-zA-Z0-9._-]{3,64}$/.test(login) ||
      typeof password !== 'string' || !password.length || password.length > 256 || !password.isWellFormed()) {
    throw new ApiError(400, 'invalid_credentials_format')
  }
  return login.toLowerCase()
}

export function createAuth(db, transaction, audit, now = Date.now) {
  let pending = 0

  // Only the local operator can provision accounts. No role input from HTTP.
  async function provision(login, password, role = 'USER') {
    login = normalize(login, password)
    if (Array.from(password).length < 15 || !password.trim()) throw new ApiError(400, 'invalid_password')
    const salt = randomBytes(16)
    const hash = await hashPassword(password, salt)
    return transaction(() => {
      if (role === 'ADMIN' && db.prepare("SELECT 1 FROM users WHERE role = 'ADMIN'").get()) {
        throw new ApiError(409, 'admin_exists')
      }
      const id = randomUUID()
      db.prepare('INSERT INTO users (id, role) VALUES (?, ?)').run(id, role)
      db.prepare('INSERT INTO credentials VALUES (?, ?, ?, ?)').run(id, login, salt, hash)
      audit.record('operator', role === 'ADMIN' ? 'account.bootstrap' : 'account.create', id)
      return { id, role }
    })
  }

  function allowAttempt(login, peer) {
    return transaction(() => {
      const time = now()
      db.prepare('DELETE FROM login_attempts WHERE expires_at <= ?').run(time)
      const count = db.prepare(`INSERT INTO login_attempts VALUES (?, 1, ?)
        ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1 RETURNING attempts`)
      const hit = key => count.get(digest(key), time + windowMs).attempts
      return hit('peer:' + peer) <= 60 && hit('account:' + login) <= 5
    })
  }

  function current(token) {
    if (!token) return null
    const row = db.prepare(`SELECT u.id, u.role FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ?`).get(digest(token), now())
    return row ? { ...row } : null
  }

  async function login({ login, password }, peer, previous) {
    login = normalize(login, password)
    if (pending >= 4 || !allowAttempt(login, peer)) throw new ApiError(429, 'try_later')
    const row = db.prepare('SELECT * FROM credentials WHERE login = ?').get(login)
    pending++
    try {
      const hash = await hashPassword(password, row?.salt ?? randomBytes(16))
      if (!timingSafeEqual(hash, row?.password_hash ?? Buffer.alloc(64)) || !row) {
        audit.record('anonymous', 'session.login', null, 'denied')
        throw new ApiError(401, 'invalid_credentials')
      }
      return transaction(() => {
        db.prepare('DELETE FROM login_attempts WHERE bucket = ?').run(digest('account:' + login))
        db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now())
        if (previous) removeSession(previous)
        const token = randomBytes(32).toString('base64url')
        db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), row.user_id, now() + lifetime * 1000)
        audit.record(row.user_id, 'session.login', row.user_id)
        return { token, user: current(token), maxAge: lifetime }
      })
    } finally { pending-- }
  }

  function removeSession(token) {
    const user = current(token)
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(digest(token))
    if (user) audit.record(user.id, 'session.logout', user.id)
  }

  function logout(token) {
    if (token) transaction(() => removeSession(token))
  }

  function revoke(login) {
    return transaction(() => {
      const row = db.prepare('SELECT user_id FROM credentials WHERE login = ?').get(login.toLowerCase())
      if (!row) return 0
      const { changes } = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id)
      audit.record('operator', 'session.revoke', row.user_id)
      return changes
    })
  }

  return { provision, login, current, logout, revoke }
}
