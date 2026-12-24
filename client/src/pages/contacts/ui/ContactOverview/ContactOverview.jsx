import NetworkIcon from '@su/NetworkIcon';
import Heading from '@su/Heading';
import Paragraph from '@su/Paragraph';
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
