import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

export const apiHost = '127.0.0.1'

export function getApiPort() {
  let local = {}
  try {
    local = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const value = process.env.API_PORT ?? local.API_PORT ?? '3001'
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535) {
    throw new Error('API_PORT must be an integer from 1 to 65535')
  }
  return Number(value)
}
