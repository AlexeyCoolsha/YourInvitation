import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { ApiError } from './auth.mjs'
import { requireAdmin } from './invitation-access.mjs'
import { inspectTemplatePackage } from '../src/template-package.mjs'

// Only the operator can place packages in this private, read-only inbox.
export function createTemplateAdmin({ inbox, auth, audit, install, describe }) {
  function slots() {
    try {
      return readdirSync(inbox, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && !entry.isSymbolicLink() && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(entry.name))
        .map(entry => entry.name).sort()
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
  }

  function read(slot) {
    if (!slots().includes(slot)) throw new ApiError(400, 'invalid_slot')
    try {
      return inspectTemplatePackage(join(inbox, slot))
    } catch {
      throw new ApiError(422, 'invalid_package')
    }
  }

  async function inspect(token, slot) {
    await requireAdmin(auth, token)
    const snapshot = read(slot)
    const { manifest: { id, version, name, protocolVersion }, checksum, files } = snapshot
    const builds = ['preview', 'published'].map(target => {
      const entries = files.filter(file => file.target === target)
      return { target, count: entries.length, bytes: entries.reduce((sum, file) => sum + file.content.length, 0) }
    })
    return { id, version, name, protocolVersion, checksum, builds, ...await describe(snapshot) }
  }

  async function register(token, { slot, checksum }) {
    const actor = await auth.current(token)
    if (!actor) throw new ApiError(401, 'unauthenticated')
    let target = null
    try {
      await requireAdmin(auth, token)
      const snapshot = read(slot)
      const { id, version } = snapshot.manifest
      target = id + '@' + version
      if (snapshot.checksum !== checksum) throw new ApiError(409, 'package_changed')
      return await install(snapshot, {}, async status => {
        const admin = await requireAdmin(auth, token)
        await audit.record(admin.id, 'template.register', target, status === 'registered' ? 'success' : 'unchanged')
      })
    } catch (error) {
      const result = error.status === 403 ? 'denied' : error.status === 409 ? 'conflict' : 'failed'
      await audit.record(actor.id, 'template.register', target, result)
      throw error
    }
  }

  async function list(token) {
    await requireAdmin(auth, token)
    return { slots: slots() }
  }
  return { list, inspect, register }
}
