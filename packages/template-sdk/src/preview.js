import { createElement, useEffect, useState } from 'react'
import { canRequestEditor, connectEditor } from './editor-channel.js'
import { PROTOCOL_VERSION, TemplateProvider } from './index.js'
import './preview.css'

export function PreviewTemplateProvider({ manifest, defaults, validate, editorOrigin, children }) {
  const view = globalThis.window
  const available = manifest.protocolVersion === PROTOCOL_VERSION && validate(defaults)
  const editorRequested = available && canRequestEditor(view, editorOrigin)
  const [editorData, setEditorData] = useState(null)

  useEffect(() => {
    if (!editorRequested) return undefined
    return connectEditor({ view, editorOrigin, manifest, validate, onData: (data) => setEditorData({ data }) })
  }, [editorRequested, view, editorOrigin, manifest, validate])

  const initialized = editorRequested && editorData !== null
  return createElement(
    TemplateProvider,
    { mode: initialized ? 'editor' : 'preview', data: initialized ? editorData.data : defaults },
    available ? children : createElement('main', { role: 'alert' }, 'Приглашение недоступно.'),
    createElement('span', { className: 'template-sdk-watermark' }, 'Предпросмотр'),
  )
}
