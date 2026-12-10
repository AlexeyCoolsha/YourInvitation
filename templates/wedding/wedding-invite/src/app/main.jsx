import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createTemplateApp } from 'template-runtime';
import { InvitationPage } from '@invite/pages/invitation';
import './document.css';
import '@invite/shared/lib/motion/motionTokens.css';

const root = createRoot(document.getElementById('root'));

async function render() {
  const app = await createTemplateApp(<InvitationPage />);
  root.render(<StrictMode>{app}</StrictMode>);
}

render().catch(() => {
  root.render(<main className="bootstrap-error" role="alert">Приглашение недоступно.</main>);
});
