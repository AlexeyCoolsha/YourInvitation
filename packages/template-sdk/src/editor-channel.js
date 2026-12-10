import { hasFields, PROTOCOL_VERSION } from './configuration.js'

const editorHash = '#template-editor'
const envelopeFields = ['type', 'protocolVersion', 'templateId', 'templateVersion', 'channelId', 'payload']
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

export function getEditorOrigin(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (url.origin === value && (url.protocol === 'https:' ||
        (url.protocol === 'http:' && loopbackHosts.has(url.hostname)))) return value
  } catch {
    // Unconfigured or invalid origins fail closed.
  }
  return null
}

export function canRequestEditor(view, editorOrigin) {
  return Boolean(view && view.parent !== view && view.location.hash === editorHash && getEditorOrigin(editorOrigin))
}

export function connectEditor({ view, editorOrigin, manifest, validate, onData }) {
  if (!canRequestEditor(view, editorOrigin) || manifest.protocolVersion !== PROTOCOL_VERSION) return () => {}

  const parent = view.parent
  const channelId = Array.from(view.crypto.getRandomValues(new Uint8Array(16)),
    (byte) => byte.toString(16).padStart(2, '0')).join('')
  const scope = { protocolVersion: PROTOCOL_VERSION, templateId: manifest.id, templateVersion: manifest.version, channelId }
  const send = (type, payload) => parent.postMessage({ type, ...scope, payload }, editorOrigin)
  const report = (code) => send('ERROR', { code })
  let initialized = false

  const receive = (event) => {
    if (event.origin !== editorOrigin || event.source !== parent) return
    const message = event.data
    if (!message || (message.type !== 'INIT' && message.type !== 'UPDATE') || message.channelId !== channelId) return
    if (message.protocolVersion !== PROTOCOL_VERSION) return report('PROTOCOL_MISMATCH')
    if (!hasFields(message, envelopeFields) || message.templateId !== manifest.id ||
        message.templateVersion !== manifest.version || !hasFields(message.payload, ['data'])) return report('MESSAGE_INVALID')
    if (message.type === 'UPDATE' && !initialized) return report('INIT_REQUIRED')
    if (!validate(message.payload.data)) return report('CONFIG_INVALID')

    initialized = true
    onData(message.payload.data)
  }

  view.addEventListener('message', receive)
  send('TEMPLATE_READY', {})
  return () => view.removeEventListener('message', receive)
}
