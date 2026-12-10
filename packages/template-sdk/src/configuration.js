import Ajv2020 from 'ajv/dist/2020.js'

export const PROTOCOL_VERSION = 1

export function hasFields(value, fields) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === fields.length && fields.every((field) => Object.hasOwn(value, field))
}

// Structured clone accepts more than JSON (cycles, Dates, Maps, NaN, etc.).
function isJsonData(value) {
  const stack = [[value, 0]]
  let visited = 0
  while (stack.length) {
    const [item, depth] = stack.pop()
    if (++visited > 20_000 || depth > 64) return false
    if (item === null || typeof item === 'string' || typeof item === 'boolean' || Number.isFinite(item)) continue
    if (!item || typeof item !== 'object') return false
    const array = Array.isArray(item)
    if (!array && Object.getPrototypeOf(item) !== Object.prototype) return false
    const keys = Object.keys(item)
    if (keys.length + stack.length + visited > 20_000 || (array && keys.length !== item.length)) return false
    for (const [index, key] of keys.entries()) {
      if (array && key !== String(index)) return false
      stack.push([item[key], depth + 1])
    }
  }
  return true
}

export function createInvitationValidator(schema) {
  const ajv = new Ajv2020({ ownProperties: true })
  ajv.addKeyword({
    keyword: 'x-ui-widget',
    metaSchema: { enum: ['text', 'textarea', 'checkbox', 'select', 'media'] },
  })
  const compiled = ajv.compile(schema)
  if (compiled.$async) throw new Error('Invitation schema must be synchronous')
  return (data) => isJsonData(data) && compiled(data) === true
}

export async function loadPublishedInvitation({ manifest, validate, documentUrl = globalThis.document?.URL, fetcher = globalThis.fetch }) {
  const response = await fetcher(new URL('./invitation.json', documentUrl), {
    credentials: 'omit',
    redirect: 'error',
  })
  if (!response.ok) throw new Error('Published invitation not found')

  const snapshot = await response.json()
  if (!hasFields(snapshot, ['protocolVersion', 'templateId', 'templateVersion', 'data']) ||
      snapshot.protocolVersion !== PROTOCOL_VERSION || manifest.protocolVersion !== PROTOCOL_VERSION ||
      snapshot.templateId !== manifest.id || snapshot.templateVersion !== manifest.version ||
      !validate(snapshot.data)) {
    throw new Error('Incompatible published invitation')
  }
  return snapshot.data
}
