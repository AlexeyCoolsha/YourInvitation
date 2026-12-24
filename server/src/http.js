import { createServer } from 'node:http'

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

export function createApiServer({ registry, previewOrigin, reportError = console.error } = {}) {
  const routes = new Map([['/api/health', () => ({ status: 'ok' })]])
  if (registry) {
    routes.set('/api/template-categories', () => ({ categories: registry.listPublicCategories() }))
    routes.set('/api/templates', () => ({
      templates: registry.listPublicTemplates(undefined, Boolean(previewOrigin)).map(({ cover, ...template }) => {
        if (!previewOrigin) return template
        const { id, version } = template
        const previewUrl = `${previewOrigin}/preview/${id}/${version}/`
        return { ...template, previewUrl, coverUrl: previewUrl + cover }
      }),
    }))
  }
  return createServer((request, response) => {
    const read = routes.get(request.url?.split('?', 1)[0])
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
      sendJson(response, 200, read())
    } catch (error) {
      reportError(error)
      sendJson(response, 500, { error: 'internal_error' })
    }
  })
}
