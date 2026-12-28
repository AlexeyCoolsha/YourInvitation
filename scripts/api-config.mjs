import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

export const apiHost = '127.0.0.1'

function setting(key, fallback) {
  let local = {}
  try {
    local = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return process.env[key] ?? local[key] ?? fallback
}

function port(key, fallback) {
  const value = setting(key, fallback)
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535) {
    throw new Error(`${key} must be an integer from 1 to 65535`)
  }
  return Number(value)
}

export function getAppOrigin() {
  const value = setting('APP_ORIGIN', process.env.NODE_ENV === 'production' ? '' : 'http://127.0.0.1:5173')
  if (!value || (process.env.NODE_ENV === 'production' && !value.startsWith('https://'))) {
    throw new Error('Set APP_ORIGIN to the HTTPS site origin in production')
  }
  const url = new URL(value)
  if (url.href !== url.origin + '/') throw new Error('APP_ORIGIN must not contain a path or credentials')
  return url.origin
}

export const getApiPort = () => port('API_PORT', '3001')

export function getPreviewConfig() {
  const previewPort = port('PREVIEW_PORT', '3002')
  const local = `http://${apiHost}:${previewPort}`
  const url = new URL(setting('PREVIEW_ORIGIN', local))
  if (url.href !== url.origin + '/' || (url.origin !== local && url.protocol !== 'https:')) {
    throw new Error('PREVIEW_ORIGIN must be an HTTPS origin without a path or the local preview URL')
  }
  return { port: previewPort, origin: url.origin }
}
