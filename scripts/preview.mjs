import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { startApi } from '../server/src/index.js'
import { parseHost } from './host-args.mjs'

const host = parseHost(process.argv.slice(2))
const client = new URL('../client/', import.meta.url)
const fromClient = createRequire(new URL('package.json', client))
const { preview } = await import(pathToFileURL(fromClient.resolve('vite')).href)

const api = await startApi()
try {
  const vite = await preview({
    root: fileURLToPath(client),
    configLoader: 'runner',
    ...(host !== undefined && { preview: { host } }),
  })
  vite.printUrls()
} catch (error) {
  api.close()
  throw error
}
