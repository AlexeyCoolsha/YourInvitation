import { createApiServer } from '../server/postgres/http.js'
import { openTemplateRegistry } from '../server/postgres/template-registry.mjs'

let ready
async function initialize() {
  const app = new URL(process.env.APP_ORIGIN)
  if (app.protocol !== 'https:' || app.origin !== process.env.APP_ORIGIN) throw new Error('Invalid APP_ORIGIN')
  const preview = process.env.PREVIEW_ORIGIN
  if (preview && (new URL(preview).protocol !== 'https:' || new URL(preview).hostname === app.hostname)) throw new Error('Invalid Preview')
  const registry = await openTemplateRegistry()
  const api = createApiServer({registry,appOrigin:app.origin,previewOrigin:preview})
  return api.listeners('request')[0]
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  const fail = (status,error) => {
    res.writeHead(status,{'Content-Type':'application/json'})
    res.end(JSON.stringify({error}))
  }
  if (!process.env.DATABASE_URL || !process.env.APP_ORIGIN) return fail(503,'api_not_configured')
  if (req.headers.host !== new URL(process.env.APP_ORIGIN).host) return fail(403,'untrusted_origin')
  if (req.url.split('?')[0].startsWith('/api/admin/releases')) return fail(503,'requires_persistent_storage')
  try {
    ready ??= initialize().catch(error => { ready = undefined; throw error })
    const serve = await ready
    await serve(req,res)
  } catch (error) {
    const code = String(error?.code ?? '')
    console.error('API request failed', /^[A-Z0-9_]{2,48}$/.test(code) ? code : 'UNKNOWN')
    if (!res.headersSent) fail(503,'service_unavailable')
    else res.end()
  }
}
