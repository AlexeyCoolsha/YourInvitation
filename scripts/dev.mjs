import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { startApi } from '../server/postgres/index.js'
import { parseHost } from './host-args.mjs'

const host = parseHost(process.argv.slice(2))
const client = new URL('../client/', import.meta.url)
const fromClient = createRequire(new URL('package.json', client))
const { createServer } = await import(pathToFileURL(fromClient.resolve('vite')).href)

const api = await startApi(host)
try {
  const vite = await createServer({
    root: fileURLToPath(client),
    configLoader: 'runner',
    ...(host !== undefined && { server: { host } }),
  })
  await vite.listen()
  vite.printUrls()
} catch (error) {
  api.close()
  throw error
}
