import { ApiError } from './auth.mjs'
import { requireAdmin } from './invitation-access.mjs'

export function createAccountAdmin(db, auth, transaction, audit) {
  function list(token) {
    const actor = requireAdmin(auth, token)
    const users = db.prepare(`SELECT u.id, u.role, coalesce(p.nickname, c.login) AS login,
      p.first_name AS firstName, p.last_name AS lastName,
      CASE WHEN ? THEN p.email END AS email, a.user_id IS NOT NULL AS permanent
      FROM users u JOIN credentials c ON c.user_id = u.id
      LEFT JOIN account_profiles p ON p.user_id = u.id
      LEFT JOIN primary_admin a ON a.user_id = u.id
      ORDER BY permanent DESC, u.role, c.login`).all(Number(actor.permanent))
      .map(row => ({ ...row, permanent: Boolean(row.permanent) }))
    return { users, canManage: actor.permanent }
  }

  function change(token, id, operation) {
    const action = { promote: 'account.promote', demote: 'account.demote', revoke: 'session.revoke' }[operation]
    if (typeof action !== 'string') throw new ApiError(400, 'invalid_action')
    let actor, target
    try {
      return transaction(() => {
        actor = requireAdmin(auth, token)
        if (!actor.permanent) throw new ApiError(403, 'forbidden')
        if (actor.id === id) throw new ApiError(409, 'permanent_admin')
        target = db.prepare('SELECT u.id, role FROM users u JOIN credentials c ON c.user_id = u.id WHERE u.id = ?').get(id)
        if (!target) throw new ApiError(404, 'not_found')
        if (operation !== 'revoke') {
          const role = operation === 'promote' ? 'ADMIN' : 'USER'
          if (target.role === role) throw new ApiError(409, 'role_changed')
          db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id)
        }
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id)
        audit.record(actor.id, action, id)
        return { ok: true }
      })
    } catch (error) {
      if (actor) audit.record(actor.id, action, target?.id ?? null,
        error.status === 403 ? 'denied' : error.status === 409 ? 'conflict' : 'failed')
      throw error
    }
  }

  return { list, change }
}
