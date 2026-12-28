import { ApiError } from './auth.mjs'
import { createDraftRepository } from './invitation-drafts.mjs'

const summary = `SELECT i.id, i.owner_id AS "ownerId", i.title, i.template_id AS "templateId",
  i.template_version AS "templateVersion", i.created_at AS "createdAt",
  CASE WHEN p.revision IS NULL THEN 'draft' ELSE 'published' END AS status
  FROM invitations i LEFT JOIN active_publications p ON p.invitation_id = i.id`

async function requireUser(auth, token) {
  const user = await auth.current(token)
  if (!user) throw new ApiError(401, 'unauthenticated')
  return user
}

export async function requireAdmin(auth, token) {
  const user = await requireUser(auth, token)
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

  async function list(token) {
    const user = await requireUser(auth, token)
    const order = ' ORDER BY i.created_at DESC, i.id'
    if (user.role === 'ADMIN') return await db.prepare(summary + order).all()
    return await db.prepare(summary + ' WHERE i.owner_id = ?' + order).all(user.id)
  }

  async function detail(token, id) {
    const user = await requireUser(auth, token)
    const row = await db.prepare(summary + " WHERE i.id = ? AND (i.owner_id = ? OR ? = 'ADMIN')").get(id, user.id, user.role)
    if (!row) throw new ApiError(404, 'not_found')
    return row
  }

  async function draft(token, id) {
    await requireAdmin(auth, token)
    const record = await drafts.read(id)
    if (!record) throw new ApiError(404, 'not_found')
    return record
  }

  async function options(token) {
    await requireAdmin(auth, token)
    const owners = await db.prepare(`SELECT u.id, c.login FROM users u LEFT JOIN credentials c ON u.id = c.user_id
      WHERE u.role = 'USER' ORDER BY c.login, u.id`).all()
    return { owners, templates: await activeTemplates() }
  }

  async function create(body) {
    if (typeof body.ownerId !== 'string' || typeof body.title !== 'string' || body.title.length > 200 ||
        typeof body.templateId !== 'string' || typeof body.templateVersion !== 'string') {
      throw new ApiError(400, 'invalid_invitation')
    }
    if (!await db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'USER'").get(body.ownerId)) {
      throw new ApiError(404, 'not_found')
    }
    if (!(await activeTemplates()).some(t => t.id === body.templateId && t.version === body.templateVersion)) {
      throw new ApiError(409, 'inactive_template')
    }
    return drafts.create(body)
  }

  async function change(token, id, body) {
    const action = id ? 'draft.save' : 'invitation.create'
    let actor
    try {
      return await transaction(async () => {
        actor = await requireUser(auth, token)
        if (actor.role !== 'ADMIN') throw new ApiError(403, 'forbidden')
        const record = id ? await drafts.save(id, body) : await create(body)
        await audit.record(actor.id, action, record.id)
        return record
      })
    } catch (error) {
      const failure = translateError(error)
      if (actor) {
        // The business transaction has rolled back. Never copy arbitrary URL input into the log.
        const target = id && await db.prepare('SELECT id FROM invitations WHERE id = ?').get(id)
        const result = failure.status === 403 ? 'denied' : failure.status === 409 ? 'conflict' : 'failed'
        await audit.record(actor.id, action, target?.id ?? null, result)
      }
      throw failure
    }
  }

  async function history(token, query) {
    await requireAdmin(auth, token)
    return audit.list(query)
  }

  return { list, detail, draft, change, history, options }
}
