import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import styles from './ContactOverview.module.css';

// Temporary links lead to the platforms, not invented recipient accounts.
// Replace them with the owner's profiles through VITE_CONTACT_*_URL.
const networks = [
  { label: 'Telegram', url: import.meta.env.VITE_CONTACT_TELEGRAM_URL || 'https://t.me/', host: 't.me' },
  { label: 'ВКонтакте', url: import.meta.env.VITE_CONTACT_VK_URL || 'https://vk.com/', host: 'vk.com' },
  { label: 'Instagram', url: import.meta.env.VITE_CONTACT_INSTAGRAM_URL || 'https://www.instagram.com/', host: 'www.instagram.com' },
];
function profileUrl(value, host) {
  try { const url = new URL(value); return url.protocol === 'https:' && url.hostname === host && !url.username && !url.password ? url.href : ''; }
  catch { return ''; }
}

function NetworkIcon({ label }) {
  if (label === 'Instagram') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>;
  if (label === 'ВКонтакте') return <svg data-network={label} viewBox="0 0 36 24" fill="currentColor" aria-hidden="true"><path d="M1 3h6c.5 6.8 3.1 10.5 5.2 11V3h5.5v6.5c2.1-.2 4.3-3.1 5.1-6.5h5.6c-.6 3.8-3.2 6.9-5 8.2 1.8 1 5 3.7 6.2 8.8h-6.1c-1-3.2-3.2-5.6-5.8-5.9V20h-.7C6.4 20 1.5 13 1 3Z" /></svg>;
  return <svg viewBox="0 0 28 24" fill="currentColor" aria-hidden="true"><path d="M25.7 1.2 1.5 10.5c-1.7.7-1.7 1.7-.3 2.1l6.2 1.9L21.8 5.4c.7-.4 1.3-.2.8.3L11 16.2l-.4 6.2c.6 0 .9-.3 1.3-.6l3-2.9 6.2 4.6c1.1.6 1.9.3 2.2-1.1l4-18.9c.4-1.7-.6-2.5-1.6-2.3Z" /></svg>;
}

function ContactOverview() {
  return (
    <section className={styles.root} aria-labelledby="contacts-title">
      <Heading as="h1" id="contacts-title" className={styles.heading}>Контакты</Heading>
      <ul className={styles.networks} aria-label="Социальные сети">
        {networks.map(({ label, url, host }) => {
          const href = profileUrl(url, host);
          return <li key={label}>{href ? <a href={href} target="_blank" rel="noopener noreferrer" className={styles.network}><NetworkIcon label={label} />{label}</a> : <span className={styles.network}><NetworkIcon label={label} />{label}</span>}</li>;
        })}
      </ul>
      <Paragraph className={styles.description}>Выберите удобный способ связи или заполните форму ниже.</Paragraph>
    </section>
  );
}
export default ContactOverview;
