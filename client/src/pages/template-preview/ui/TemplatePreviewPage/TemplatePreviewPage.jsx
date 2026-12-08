import { useEffect } from 'react';
import { Link } from 'react-router';
import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import PageTitle from '@s/lib/page-title/PageTitle';
import { resolveTemplateDestination } from '../../model/destination.js';
import styles from './TemplatePreviewPage.module.css';

// Only a compatibility page for old catalog URLs / unavailable static deployments.
// A published invitation URL serves its own index.html before the site's SPA fallback.
function TemplatePreviewPage({ template }) {
  const destination = resolveTemplateDestination(template?.demoUrl, window.location.href);
  useEffect(() => {
    if (destination) window.location.replace(destination);
  }, [destination]);
  const title = destination ? 'Открываем приглашение…' : template ? 'Предпросмотр временно недоступен' : 'Шаблон не найден';
  return <div className={styles.root}>
    <PageTitle title={`${title} — Твоё приглашение`} />
    <main className={styles.state}>
      <Heading as="h1">{title}</Heading>
      <Paragraph>{template ? 'Приглашение открывается как отдельный сайт. Если оно недоступно, вернитесь к каталогу.' : 'Такого приглашения нет. Выберите шаблон в каталоге.'}</Paragraph>
      {destination && <a className={styles.action} href={destination}>Открыть приглашение</a>}
      <Link className={styles.action} to="/templates">← К шаблонам</Link>
    </main>
  </div>;
}

export default TemplatePreviewPage;
