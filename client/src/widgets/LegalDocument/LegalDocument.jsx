import { Link } from 'react-router';
import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import { legalRoutes } from '@s/config/legalRoutes';
import { legalDocumentHref } from '@/entities/legal-document/model/documents';
import styles from './LegalDocument.module.css';

function LegalDocument({ document, kind }) {
  if (!document) {
    return (
      <article className={styles.root}>
        <Heading as="h1" className={styles.heading}>Редакция не найдена</Heading>
        <Paragraph>Документ с указанной версией не опубликован. Показ другой редакции вместо запрошенной не выполняется.</Paragraph>
        <Link className={styles.link} to={legalRoutes[kind].path}>Открыть текущую редакцию</Link>
      </article>
    );
  }
  const related = kind === 'consent' ? 'privacy' : 'consent';
  const draft = !document.approved || document.missingParameters.length > 0;
  return (
    <article className={styles.root} aria-labelledby="legal-title">
      <header className={styles.intro}>
        <Paragraph className={styles.eyebrow}>Правовая информация</Paragraph>
        <Heading as="h1" id="legal-title" className={styles.heading}>{document.title}</Heading>
        <Paragraph className={styles.description}>{document.description}</Paragraph>
        <Paragraph className={styles.metadata}>
          Актуализация: <time dateTime={document.updatedAt}>{new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC' }).format(new Date(`${document.updatedAt}T00:00:00Z`))}</time>
          {' · '}Редакция {document.version}
        </Paragraph>
      </header>
      {draft && (
        <aside className={styles.draft} aria-labelledby="legal-draft-title">
          <Heading as="h2" id="legal-draft-title" className={styles.draftTitle}>Проект документа — не утверждён для приёма заявок</Heading>
          <Paragraph>Реквизиты и фактические процессы обработки требуют заполнения и проверки оператором. Серверный приём заявок и хранение согласий не реализованы. Пока условия публикации не выполнены, отправка формы отключена.</Paragraph>
          {document.missingParameters.length > 0 && <>
            <Paragraph>До публикации необходимо заполнить:</Paragraph>
            <ul>{document.missingParameters.map(label => <li key={label}>{label}.</li>)}</ul>
          </>}
          <Paragraph>Предложенный срок 90 дней требует утверждения оператором. Само размещение проекта не подтверждает выполнение требований законодательства.</Paragraph>
        </aside>
      )}
      {document.sections.map(({ id, title, paragraphs, items, after }, index) => (
        <section key={id} id={`legal-${id}`} className={styles.section} aria-labelledby={`legal-heading-${id}`}>
          <Heading id={`legal-heading-${id}`} className={styles.sectionHeading}>{index + 1}. {title}</Heading>
          {paragraphs?.map(text => <Paragraph key={text}>{text}</Paragraph>)}
          {items && <ul>{items.map(text => <li key={text}>{text}</li>)}</ul>}
          {after?.map(text => <Paragraph key={text}>{text}</Paragraph>)}
        </section>
      ))}
      <nav className={styles.related} aria-label="Юридические документы">
        <Link className={styles.link} to={legalDocumentHref(related, document.version)}>{legalRoutes[related].label}</Link>
        <Link className={styles.link} to="/contacts">К форме заявки</Link>
      </nav>
    </article>
  );
}
export default LegalDocument;
