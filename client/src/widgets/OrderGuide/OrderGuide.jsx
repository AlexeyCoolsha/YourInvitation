import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import MotionGroup from '@su/MotionGroup/MotionGroup';
import styles from './OrderGuide.module.css';

const steps = [
  { title: 'Оформление заявки', text: 'В форме обратной связи укажите выбранный шаблон, дату события, контакты и информацию для приглашения.' },
  { title: 'Согласование деталей', text: 'Мы проверим заявку и свяжемся с вами. Для индивидуального заказа отдельно обсудим оформление и пожелания.' },
  { title: 'Оплата заказа', text: 'После согласования деталей мы отправим информацию для оплаты.' },
  { title: 'Создание приглашения', text: 'Мы подготовим приглашение, добавим имена, дату, время, фотографии, тайминг и другую важную информацию.', note: '*Для индивидуального оформления отдельно согласуем дизайн.' },
  { title: 'Получение приглашения', text: 'Готовое приглашение будет доступно по персональной ссылке.' },
];

function OrderGuide() {
  return (
    <section className={styles.root} aria-labelledby="order-guide-title">
      <Heading id="order-guide-title" className={styles.heading}>Как оформить заказ</Heading>
      <MotionGroup as="ol" className={styles.steps}>
        {steps.map(({ title, text, note }, index) => (
          <li key={title} className={styles.step}>
            <span className={styles.number} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <div>
              <Heading as="h3" className={styles.title}>{title}</Heading>
              <Paragraph className={styles.text}>{text}</Paragraph>
              {note && <Paragraph className={styles.note}>{note}</Paragraph>}
            </div>
          </li>
        ))}
      </MotionGroup>
    </section>
  );
}
export default OrderGuide;
