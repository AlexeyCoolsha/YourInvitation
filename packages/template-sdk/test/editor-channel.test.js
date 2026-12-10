import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createInvitationValidator } from '../src/index.js'
import { connectEditor, getEditorOrigin } from '../src/editor-channel.js'

const editorOrigin = 'https://editor.example'
const manifest = { protocolVersion: 1, id: 'template-example', version: '0.1.0' }
const validate = createInvitationValidator({
  type: 'object', additionalProperties: false, required: ['title'],
  properties: { title: { type: 'string', minLength: 1 } },
})

function setup({ hash = '#template-editor', framed = true, origin = editorOrigin } = {}) {
  const outgoing = []
  const data = []
  const listeners = new Set()
  const parent = { postMessage: (message, targetOrigin) => outgoing.push({ message, targetOrigin }) }
  let nonce = 0
  const view = {
    location: { hash },
    parent,
    crypto: { getRandomValues: (buffer) => buffer.fill(++nonce) },
    addEventListener(type, receive) { assert.equal(type, 'message'); listeners.add(receive) },
    removeEventListener(type, receive) { assert.equal(type, 'message'); listeners.delete(receive) },
  }
  if (!framed) view.parent = view
  const connect = () => connectEditor({ view, editorOrigin: origin, manifest, validate, onData: (value) => data.push(value) })
  return {
    listeners, outgoing, data, connect,
    deliver(message = {}, event = {}) {
      const { protocolVersion, templateId, templateVersion, channelId } = outgoing.findLast(
        ({ message }) => message.type === 'TEMPLATE_READY',
      )?.message ?? {}
      const incoming = { type: 'INIT', protocolVersion, templateId, templateVersion, channelId,
        payload: { data: { title: 'Initial' } }, ...message }
      for (const receive of listeners) receive({ origin: editorOrigin, source: parent, data: incoming, ...event })
    },
  }
}

test('public preview, top-level and malformed editor origins do not register or send', () => {
  for (const config of [{ hash: '' }, { framed: false }, { origin: '' }, { origin: '*' },
    { origin: 'https://editor.example/' }, { origin: 'null' }, { origin: 'http://editor.example' }]) {
    const { connect, outgoing, listeners, deliver, data } = setup(config)
    connect()
    deliver()
    assert.equal(listeners.size, 0)
    assert.deepEqual(outgoing, [])
    assert.deepEqual(data, [])
  }
  assert.equal(getEditorOrigin('http://127.0.0.1:5173'), 'http://127.0.0.1:5173')
  assert.equal(getEditorOrigin('http://[::1]:5173'), 'http://[::1]:5173')
  assert.equal(getEditorOrigin('https://editor.example:443'), null)
  assert.equal(getEditorOrigin('https://admin:secret@editor.example'), null)
})

test('READY → INIT → UPDATE and full INIT replacement use exact targetOrigin', () => {
  const { connect, deliver, outgoing, data } = setup()
  connect()
  assert.deepEqual(outgoing[0], {
    targetOrigin: editorOrigin,
    message: { type: 'TEMPLATE_READY', protocolVersion: 1, templateId: manifest.id,
      templateVersion: manifest.version, channelId: '01'.repeat(16), payload: {} },
  })
  deliver({ type: 'UPDATE' })
  assert.deepEqual(outgoing.at(-1), {
    targetOrigin: editorOrigin,
    message: { ...outgoing[0].message, type: 'ERROR', payload: { code: 'INIT_REQUIRED' } },
  })
  assert.deepEqual(data, [])
  deliver()
  deliver({ type: 'UPDATE', payload: { data: { title: 'Updated' } } })
  deliver({ payload: { data: { title: 'Reinitialized' } } })
  assert.deepEqual(data, ['Initial', 'Updated', 'Reinitialized'].map((title) => ({ title })))
})

test('wrong origin, source, type and session are ignored; invalid trusted payloads do not overwrite state', () => {
  const { connect, deliver, outgoing, data } = setup()
  connect()
  deliver()
  deliver({}, { origin: 'https://editor.example.attacker.invalid' })
  deliver({}, { source: {} })
  deliver({}, { source: null })
  deliver({ type: 'ERROR' })
  deliver({ channelId: 'stale' })
  assert.equal(outgoing.length, 1)

  const cyclic = { title: 'valid-looking' }
  cyclic.extra = cyclic
  for (const [changes, code] of [
    [{ protocolVersion: '1' }, 'PROTOCOL_MISMATCH'],
    [{ protocolVersion: 2 }, 'PROTOCOL_MISMATCH'],
    [{ templateId: 'other' }, 'MESSAGE_INVALID'],
    [{ templateVersion: '0.2.0' }, 'MESSAGE_INVALID'],
    [{ extra: true }, 'MESSAGE_INVALID'],
    [{ payload: { data: { title: 'Valid' }, extra: true } }, 'MESSAGE_INVALID'],
    [{ payload: null }, 'MESSAGE_INVALID'],
    [{ payload: { data: { title: 7 } } }, 'CONFIG_INVALID'],
    [{ payload: { data: { title: '', extra: 'private-test-value' } } }, 'CONFIG_INVALID'],
    [{ payload: { data: cyclic } }, 'CONFIG_INVALID'],
  ]) {
    deliver({ type: 'UPDATE', ...changes })
    assert.deepEqual(outgoing.at(-1).message.payload, { code })
    assert.equal(outgoing.at(-1).targetOrigin, editorOrigin)
  }
  assert.deepEqual(data, [{ title: 'Initial' }])
  assert.ok(!JSON.stringify(outgoing).includes('private-test-value'))
})

test('cleanup removes the listener and reconnect requires INIT on a new channel', () => {
  const { connect, deliver, outgoing, listeners, data } = setup()
  const disconnect = connect()
  const oldChannel = outgoing[0].message.channelId
  deliver()
  disconnect()
  assert.equal(listeners.size, 0)
  deliver({ payload: { data: { title: 'After cleanup' } } })
  const disconnectAgain = connect()
  assert.equal(listeners.size, 1)
  assert.notEqual(outgoing.at(-1).message.channelId, oldChannel)
  deliver({ channelId: oldChannel })
  deliver({ type: 'UPDATE' })
  assert.equal(outgoing.at(-1).message.payload.code, 'INIT_REQUIRED')
  deliver({ payload: { data: { title: 'Second channel' } } })
  disconnectAgain()
  assert.deepEqual(data, [{ title: 'Initial' }, { title: 'Second channel' }])
  assert.equal(listeners.size, 0)
})
