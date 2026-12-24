import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import WeddingInvite from './index.js';
import invitation from './config/demoData.js';
import { previewAttendanceAdapter } from './model/attendance/index.js';
import './styles/document.css';
import './lib/motion/motionTokens.css';

document.title = invitation.event.title || 'Приглашение';
createRoot(document.getElementById('root')).render(
  <StrictMode><a className="catalog-back" href="/templates">← К макетам</a><WeddingInvite invitation={invitation} attendanceAdapter={previewAttendanceAdapter} /></StrictMode>,
);
