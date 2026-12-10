import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { apiHost, getApiPort } from '../../scripts/api-config.mjs'
import { createApiServer } from './http.js'
import { openTemplateRegistry } from './template-registry.mjs'

export async function startApi() {
  const port = getApiPort()
  const registry = openTemplateRegistry()
  const api = createApiServer({ registry })
  try {
    api.listen(port, apiHost)
    await once(api, 'listening')
  } catch (error) {
    registry.close()
    throw error
  }
  api.once('close', () => registry.close())
  console.log(`API: http://${apiHost}:${port}/api/health`)
  return api
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startApi()
}
