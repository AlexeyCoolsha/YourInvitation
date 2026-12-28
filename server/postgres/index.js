import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { apiHost, getApiPort, getAppOrigin, getPreviewConfig } from '../../scripts/api-config.mjs'
import { createPreviewServer } from './preview.js'
import { createApiServer } from './http.js'
import { openTemplateRegistry } from './template-registry.mjs'

export async function startApi(host = apiHost) {
  const port = getApiPort()
  const preview = getPreviewConfig()
  const appOrigin = getAppOrigin()
  const registry = await openTemplateRegistry()
  const assets = createPreviewServer(registry)
  let api
  try {
    api = createApiServer({ registry, previewOrigin: preview.origin, appOrigin })
    const previewHost = preview.origin.startsWith('http://') ? host : apiHost
    assets.listen(preview.port, previewHost === true ? undefined : previewHost)
    await once(assets, 'listening')
    api.listen(port, apiHost)
    await once(api, 'listening')
  } catch (error) {
    assets.close()
    registry.close()
    throw error
  }
  api.once('close', () => assets.close(() => registry.close()))
  console.log(`Preview: ${preview.origin} (local port ${preview.port})`)
  console.log(`API: http://${apiHost}:${port}/api/health`)
  return api
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startApi()
}
