import './preview.css';
import { useEffect, useState } from 'react';
import { createInvitationValidator } from '@your-invitation/template-sdk';
import { PreviewTemplateProvider } from '@your-invitation/template-sdk/preview';
import defaults from '../../defaults.json';
import manifest from '../../manifest.json';
import schema from '../../schema.json';
import { createPreviewData } from './previewData.js';

const validate = createInvitationValidator(schema);
const freshPreview = () => createPreviewData(defaults, Date.now());

export default function PreviewRoot({ children, editorOrigin }) {
  const [sample, setSample] = useState(freshPreview);
  useEffect(() => {
    const target = Date.parse(sample.event.startsAt);
    function refresh() {
      if (Date.now() >= target - 60_000) setSample(freshPreview());
    }
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [sample]);
  return (
    <PreviewTemplateProvider manifest={manifest} defaults={sample} validate={validate}
      editorOrigin={editorOrigin}>
      {window.self === window.top && (
        window.location.pathname.startsWith('/preview/') && document.referrer && window.history.length > 1
          ? <button type="button" className="catalog-back" onClick={() => window.history.back()}>← К макетам</button>
          : <a className="catalog-back" href={new URL('/templates', editorOrigin || window.location.origin).href}>← К макетам</a>
      )}
      {children}
    </PreviewTemplateProvider>
  );
}
