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

function emailAddress(value) {
  if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value) ||
      /[\p{C}]/u.test(value)) throw new ApiError(400, 'invalid_email')
  return value.toLowerCase()
}

function personName(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 80 || /[\p{C}]/u.test(value)) {
    throw new ApiError(400, 'invalid_name')
  }
  return value.trim()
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

  // CLI provisioning is the only way to bootstrap the permanent administrator.
  async function provision(login, password, role = 'USER') {
    return createAccount(login, password, role)
  }

  async function createAccount(nickname, password, role, profile, previous) {
    const login = normalize(nickname, password)
    if (Array.from(password).length < 15 || !password.trim()) throw new ApiError(400, 'invalid_password')
    const salt = randomBytes(16)
    const hash = await hashPassword(password, salt)
    return transaction(() => {
      if (role === 'ADMIN' && db.prepare("SELECT 1 FROM users WHERE role = 'ADMIN'").get()) {
        throw new ApiError(409, 'admin_exists')
      }
      if (db.prepare('SELECT 1 FROM credentials WHERE login = ?').get(login) ||
          (profile && db.prepare('SELECT 1 FROM account_profiles WHERE email = ?').get(profile.email))) {
        throw new ApiError(409, 'account_exists')
      }
      const id = randomUUID()
      db.prepare('INSERT INTO users (id, role) VALUES (?, ?)').run(id, role)
      db.prepare('INSERT INTO credentials VALUES (?, ?, ?, ?)').run(id, login, salt, hash)
      if (role === 'ADMIN') db.prepare('INSERT INTO primary_admin VALUES (1, ?)').run(id)
      if (profile) {
        db.prepare('INSERT INTO account_profiles VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(id, nickname, profile.email, profile.firstName, profile.lastName, profile.birthDate, now())
        audit.record(id, 'account.register', id)
        return startSession(id, previous)
      }
      audit.record('operator', role === 'ADMIN' ? 'account.bootstrap' : 'account.create', id)
      return { id, role, login, permanent: role === 'ADMIN' }
    })
  }

  async function register(body, peer, previous) {
    const { login, password, birthDate } = body
    normalize(login, password)
    if (login.toLowerCase() === 'admin') throw new ApiError(409, 'account_exists')
    if (body.consent !== true) throw new ApiError(400, 'consent_required')
    const email = emailAddress(body.email)
    const firstName = personName(body.firstName)
    const lastName = personName(body.lastName)
    if (typeof birthDate !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(birthDate) ||
        !Number.isFinite(Date.parse(birthDate)) || new Date(birthDate).toISOString().slice(0, 10) !== birthDate ||
        birthDate < '0001-01-01' || birthDate > new Date(now()).toISOString().slice(0, 10)) {
      throw new ApiError(400, 'invalid_birth_date')
    }
    if (pending >= 4 || !allowAttempt(null, peer)) throw new ApiError(429, 'try_later')
    pending++
    try {
      return await createAccount(login, password, 'USER', { email, firstName, lastName, birthDate }, previous)
    } finally { pending-- }
  }

  function allowAttempt(login, peer) {
    return transaction(() => {
      const time = now()
      db.prepare('DELETE FROM login_attempts WHERE expires_at <= ?').run(time)
      const count = db.prepare(`INSERT INTO login_attempts VALUES (?, 1, ?)
        ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1 RETURNING attempts`)
      const hit = key => count.get(digest(key), time + windowMs).attempts
      if (login === null) return hit('register:' + peer) <= 15
      return hit('peer:' + peer) <= 60 && hit('account:' + login) <= 5
    })
  }

  function current(token) {
    if (!token) return null
    const row = db.prepare(`SELECT u.id, u.role, coalesce(p.nickname, c.login) AS login,
      a.user_id IS NOT NULL AS permanent FROM sessions s JOIN users u ON u.id = s.user_id
      JOIN credentials c ON c.user_id = u.id LEFT JOIN account_profiles p ON p.user_id = u.id
      LEFT JOIN primary_admin a ON a.user_id = u.id
      WHERE s.token_hash = ? AND s.expires_at > ?`).get(digest(token), now())
    return row ? { ...row, permanent: Boolean(row.permanent) } : null
  }

  async function login({ login, password }, peer, previous) {
    if (typeof login === 'string' && login.includes('@')) {
      const email = emailAddress(login)
      normalize('email', password)
      login = db.prepare(`SELECT c.login FROM credentials c JOIN account_profiles p
        ON p.user_id = c.user_id WHERE p.email = ?`).get(email)?.login ?? email
    } else login = normalize(login, password)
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
        return startSession(row.user_id, previous)
      })
    } finally { pending-- }
  }

  function startSession(id, previous) {
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now())
    if (previous) removeSession(previous)
    const token = randomBytes(32).toString('base64url')
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), id, now() + lifetime * 1000)
    audit.record(id, 'session.login', id)
    return { token, user: current(token), maxAge: lifetime }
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

  return { provision, register, login, current, logout, revoke }
}
