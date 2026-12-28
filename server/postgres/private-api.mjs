import { ApiError } from './auth.mjs'
import { requireAdmin } from './invitation-access.mjs'

async function readJson(request, maxBytes) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError(415, 'json_required')
  }
  const chunks = []
  let size = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBytes) {
      request.resume()
      throw new ApiError(413, 'body_too_large')
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch { throw new ApiError(400, 'invalid_json') }
}

function exactFields(body, keys) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== keys.length || keys.some(key => !Object.hasOwn(body, key))) {
    throw new ApiError(400, 'invalid_fields')
  }
  return body
}

export function privateApi(registry, appOrigin, previewOrigin) {
  const site = new URL(appOrigin)
  const secure = site.protocol === 'https:'
  if (site.origin !== appOrigin || (!secure && !(site.protocol === 'http:' && site.hostname === '127.0.0.1')) ||
      (secure && previewOrigin && site.hostname === new URL(previewOrigin).hostname) || appOrigin === previewOrigin) {
    throw new Error('APP_ORIGIN requires HTTPS or local 127.0.0.1 and isolation from Preview')
  }
  const localAlias = !secure && new URL(site.origin.replace('127.0.0.1', 'localhost'))
  const name = secure ? '__Host-invitation' : 'invitation_dev'
  const scope = secure ? 'Secure; Path=/' : 'Path=/api'
  function setCookie(response, token, age) {
    response.setHeader('Set-Cookie', `${name}=${token}; Max-Age=${age}; HttpOnly; SameSite=Strict; ${scope}`)
  }

  return async function handle(request, response, path) {
    const { method, headers } = request
    const expected = localAlias && headers.host === localAlias.host ? localAlias : site
    if (headers.host !== expected.host || (headers.origin && headers.origin !== expected.origin)) {
      throw new ApiError(403, 'untrusted_origin')
    }
    if (method !== 'GET' && (headers.origin !== expected.origin || headers['x-invitation-request'] !== '1')) {
      throw new ApiError(403, 'untrusted_origin')
    }
    const cookies = (headers.cookie || '').split(';').map(pair => pair.trim()).filter(pair => pair.startsWith(name + '='))
    const value = cookies.length === 1 ? cookies[0].slice(name.length + 1) : ''
    const token = /^[a-zA-Z0-9_-]{43}$/.test(value) ? value : null
    const { auth } = registry
    if (path === '/api/auth/register' && method === 'POST') {
      const fields = ['login', 'password', 'firstName', 'lastName', 'birthDate', 'email', 'consent']
      const body = exactFields(await readJson(request, 8192), fields)
      const result = await auth.register(body, request.socket.remoteAddress, token)
      setCookie(response, result.token, result.maxAge)
      return { user: result.user }
    }
    if (path === '/api/auth/login' && method === 'POST') {
      const body = exactFields(await readJson(request, 4096), ['login', 'password'])
      const result = await auth.login(body, request.socket.remoteAddress, token)
      setCookie(response, result.token, result.maxAge)
      return { user: result.user }
    }
    if (path === '/api/auth/logout' && method === 'POST') {
      await auth.logout(token)
      setCookie(response, '', 0)
      return { ok: true }
    }
    if (path === '/api/auth/session' && method === 'GET') {
      const user = await auth.current(token)
      if (!user) throw new ApiError(401, 'unauthenticated')
      return { user }
    }
    if (path === '/api/admin/users' && method === 'GET') return registry.accounts.list(token)
    const account = /^\/api\/admin\/users\/([\w-]{1,64})\/(promote|demote|revoke)$/.exec(path)
    if (account && method === 'POST') {
      exactFields(await readJson(request, 1024), [])
      return registry.accounts.change(token, account[1], account[2])
    }
    if (path === '/api/admin/templates' && method === 'GET') {
      await requireAdmin(auth, token)
      const categories = new Map((await registry.listCategories()).map(row => [row.slug, row]))
      const templates = (await registry.listTemplates()).map(({ id, name, category, version, isActive }) => {
        const group = categories.get(category)
        return { id, name, version, category: group.name, isActive, categoryActive: group.isActive }
      })
      return { templates }
    }
    if (path === '/api/admin/releases' && method === 'GET') return registry.releases.list(token)
    if (path === '/api/admin/releases/inspect' && method === 'POST') {
      const { slot } = exactFields(await readJson(request, 1024), ['slot'])
      return registry.releases.inspect(token, slot)
    }
    if (path === '/api/admin/releases/register' && method === 'POST') {
      const input = exactFields(await readJson(request, 1024), ['slot', 'checksum'])
      return registry.releases.register(token, input)
    }
    if (path === '/api/admin/options' && method === 'GET') return registry.invitations.options(token)
    if (path === '/api/audit' && method === 'GET') {
      return registry.invitations.history(token, new URL(request.url, site).searchParams)
    }
    const match = /^\/api\/invitations(?:\/([\w-]{1,64})(\/draft)?)?$/.exec(path)
    if (match) {
      const [, id, draft] = match
      const { invitations } = registry
      if (method === 'GET') {
        if (!id) return { invitations: await invitations.list(token) }
        if (draft) return { draft: await invitations.draft(token, id) }
        return { invitation: await invitations.detail(token, id) }
      }
      if ((!id && method === 'POST') || (draft && method === 'PUT')) {
        const keys = draft ? ['expectedRevision', 'data'] : ['ownerId', 'title', 'templateId', 'templateVersion']
        const body = exactFields(await readJson(request, draft ? 1024 * 1024 : 4096), keys)
        return { draft: await invitations.change(token, id, body) }
      }
      throw new ApiError(405, 'method_not_allowed')
    }
    throw new ApiError(404, 'not_found')
  }
}
