import { ApiError } from './auth.mjs'
import { createDraftRepository } from './invitation-drafts.mjs'

const summary = `SELECT i.id, i.owner_id AS ownerId, i.title, i.template_id AS templateId,
  i.template_version AS templateVersion, i.created_at AS createdAt,
  CASE WHEN p.revision IS NULL THEN 'draft' ELSE 'published' END AS status
  FROM invitations i LEFT JOIN active_publications p ON p.invitation_id = i.id`

function requireUser(auth, token) {
  const user = auth.current(token)
  if (!user) throw new ApiError(401, 'unauthenticated')
  return user
}

export function requireAdmin(auth, token) {
  const user = requireUser(auth, token)
  if (user.role !== 'ADMIN') throw new ApiError(403, 'forbidden')
  return user
}

function translateError(error) {
  switch (error.code) {
    case 'INVALID_DRAFT':
    case 'INVALID_REVISION':
    case 'INVALID_INVITATION':
      return new ApiError(400, error.code.toLowerCase())
    case 'DRAFT_CONFLICT':
      return new ApiError(409, 'draft_conflict')
    case 'DRAFT_NOT_FOUND':
    case 'TEMPLATE_VERSION_NOT_FOUND':
      return new ApiError(404, 'not_found')
    default:
      return error
  }
}

export function createInvitationAccess(db, auth, transaction, audit, activeTemplates) {
  // The service owns the entire write transaction, including the authorization check.
  const drafts = createDraftRepository(db, work => work())

  function list(token) {
    const user = requireUser(auth, token)
    const order = ' ORDER BY i.created_at DESC, i.id'
    if (user.role === 'ADMIN') return db.prepare(summary + order).all()
    return db.prepare(summary + ' WHERE i.owner_id = ?' + order).all(user.id)
  }

  function detail(token, id) {
    const user = requireUser(auth, token)
    const row = db.prepare(summary + " WHERE i.id = ? AND (i.owner_id = ? OR ? = 'ADMIN')").get(id, user.id, user.role)
    if (!row) throw new ApiError(404, 'not_found')
    return row
  }

  function draft(token, id) {
    requireAdmin(auth, token)
    const record = drafts.read(id)
    if (!record) throw new ApiError(404, 'not_found')
    return record
  }

  function options(token) {
    requireAdmin(auth, token)
    const owners = db.prepare(`SELECT u.id, c.login FROM users u LEFT JOIN credentials c ON u.id = c.user_id
      WHERE u.role = 'USER' ORDER BY c.login, u.id`).all()
    return { owners, templates: activeTemplates() }
  }

  function create(body) {
    if (typeof body.ownerId !== 'string' || typeof body.title !== 'string' || body.title.length > 200 ||
        typeof body.templateId !== 'string' || typeof body.templateVersion !== 'string') {
      throw new ApiError(400, 'invalid_invitation')
    }
    if (!db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'USER'").get(body.ownerId)) {
      throw new ApiError(404, 'not_found')
    }
    if (!activeTemplates().some(t => t.id === body.templateId && t.version === body.templateVersion)) {
      throw new ApiError(409, 'inactive_template')
    }
    return drafts.create(body)
  }

  function change(token, id, body) {
    const action = id ? 'draft.save' : 'invitation.create'
    let actor
    try {
      return transaction(() => {
        actor = requireUser(auth, token)
        if (actor.role !== 'ADMIN') throw new ApiError(403, 'forbidden')
        const record = id ? drafts.save(id, body) : create(body)
        audit.record(actor.id, action, record.id)
        return record
      })
    } catch (error) {
      const failure = translateError(error)
      if (actor) {
        // The business transaction has rolled back. Never copy arbitrary URL input into the log.
        const target = id && db.prepare('SELECT id FROM invitations WHERE id = ?').get(id)
        const result = failure.status === 403 ? 'denied' : failure.status === 409 ? 'conflict' : 'failed'
        audit.record(actor.id, action, target?.id ?? null, result)
      }
      throw failure
    }
  }

  function history(token, query) {
    requireAdmin(auth, token)
    return audit.list(query)
  }

  return { list, detail, draft, change, history, options }
}
