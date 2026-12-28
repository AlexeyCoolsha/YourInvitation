import { createServer } from 'node:http'
import { ApiError } from './auth.mjs'
import { privateApi } from './private-api.mjs'

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

export function createApiServer({ registry, previewOrigin, appOrigin, reportError = console.error } = {}) {
  const routes = new Map([['/api/health', () => ({ status: 'ok' })]])
  if (registry) {
    routes.set('/api/template-categories', async () => ({ categories: await registry.listPublicCategories() }))
    routes.set('/api/templates', async () => ({
      templates: (await registry.listPublicTemplates(undefined, Boolean(previewOrigin))).map(({ cover, ...template }) => {
        if (!previewOrigin) return template
        const { id, version } = template
        const previewUrl = `${previewOrigin}/preview/${id}/${version}/`
        return { ...template, previewUrl, coverUrl: previewUrl + cover }
      }),
    }))
  }
  const handle = registry && appOrigin && privateApi(registry, appOrigin, previewOrigin)
  return createServer(async (request, response) => {
    const path = request.url.split('?', 1)[0]
    if (handle && /^\/api\/(?:auth|invitations|audit|admin)(?:\/|$)/.test(path)) {
      try {
        sendJson(response, 200, await handle(request, response, path))
      } catch (error) {
        if (error instanceof ApiError) return sendJson(response, error.status, { error: error.code })
        reportError('Private API request failed')
        sendJson(response, 500, { error: 'internal_error' })
      }
      return
    }
    const read = routes.get(path)
    if (!read) {
      sendJson(response, 404, { error: 'not_found' })
      return
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD')
      sendJson(response, 405, { error: 'method_not_allowed' })
      return
    }
    try {
      sendJson(response, 200, await read())
    } catch (error) {
      reportError('Public API request failed')
      sendJson(response, 500, { error: 'internal_error' })
    }
  })
}
