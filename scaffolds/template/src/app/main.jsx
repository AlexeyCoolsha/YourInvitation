import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createTemplateApp } from 'template-runtime'
import { InvitationPage } from '../pages/invitation/index.js'
import './document.css'

const root = createRoot(document.getElementById('root'))

async function render() {
  const app = await createTemplateApp(<InvitationPage />)
  root.render(<StrictMode>{app}</StrictMode>)
}

render().catch(() => {
  root.render(<main role="alert">Приглашение недоступно.</main>)
})
