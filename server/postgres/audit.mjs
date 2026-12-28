import { ApiError } from './auth.mjs'

function positiveNumber(value, fallback) {
  if (value === null) return fallback
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new ApiError(400, 'invalid_page')
  }
  return Number(value)
}

export function createAudit(db, now = Date.now) {
  const insert = db.prepare(`INSERT INTO audit_events (occurred_at, actor_id, action, object_id, result)
    VALUES (?, ?, ?, ?, ?)`)

  // Only internal identifiers and fixed event codes belong here. No request or error payloads.
  async function record(actorId, action, objectId, result = 'success') {
    await insert.run(now(), actorId, action, objectId, result)
  }

  async function list(query) {
    for (const key of query.keys()) {
      if (!['invitationId', 'before', 'limit'].includes(key) || query.getAll(key).length !== 1) {
        throw new ApiError(400, 'invalid_filter')
      }
    }
    const limit = positiveNumber(query.get('limit'), 25)
    const before = positiveNumber(query.get('before'), Number.MAX_SAFE_INTEGER)
    if (limit > 100) throw new ApiError(400, 'invalid_page')
    const invitationId = query.get('invitationId')
    const filters = ['id < ?']
    const params = [before]
    if (invitationId !== null) {
      if (!/^[\w-]{1,64}$/.test(invitationId)) throw new ApiError(400, 'invalid_filter')
      filters.push("object_id = ? AND action IN ('invitation.create', 'draft.save')")
      params.push(invitationId)
    }
    const events = await db.prepare(`SELECT id, occurred_at AS "occurredAt", actor_id AS "actorId", action,
      object_id AS "objectId", result, actor.login AS "actorLogin", target.login AS "objectLogin"
      FROM audit_events
      LEFT JOIN credentials actor ON actor.user_id = actor_id
      LEFT JOIN credentials target ON target.user_id = object_id
        AND action IN ('account.bootstrap', 'account.create', 'account.register', 'account.promote', 'account.demote', 'session.login', 'session.logout', 'session.revoke')
      WHERE ${filters.join(' AND ')}
      ORDER BY id DESC LIMIT ?`).all(...params, limit + 1)
    const more = events.length > limit
    if (more) events.pop()
    return { events, nextBefore: more ? events.at(-1).id : null }
  }

  return { record, list }
}
