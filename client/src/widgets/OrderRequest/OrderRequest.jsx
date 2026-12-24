import { useDarkTheme } from '@s/lib/useDarkTheme';
import espresso from '@sas/images/order-espresso.webp';
import mobileEspresso from '@sas/images/order-mobile-espresso.webp';
import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import MotionReveal from '@su/MotionReveal/MotionReveal';
import OrderForm from '@/features/order-form/ui/OrderForm';
import desktopIllustration from '@s/assets/images/order-request-illustration.png.png';
import mobileIllustration from '@s/assets/images/order-request-illustration-mobile.png';
import styles from './OrderRequest.module.css';

function OrderRequest() {
  const dark = useDarkTheme();
  return (
    <MotionReveal as="section" className={styles.root} aria-labelledby="order-request-title">
      <div className={styles.intro}>
        <picture className={styles.illustration}>
          <source media="(max-width: 830px)" srcSet={dark ? mobileEspresso : mobileIllustration} width="350" height="250" />
          <img src={dark ? espresso : desktopIllustration} alt="" width="360" height="854" loading="lazy" decoding="async" />
        </picture>
        <div className={styles.copy}>
          <Heading id="order-request-title" className={styles.heading}>Оставьте заявку</Heading>
          <Paragraph className={styles.text}>Заполните форму и укажите информацию для приглашения. Мы проверим заявку и свяжемся с вами, чтобы подтвердить детали заказа.</Paragraph>
          <Paragraph className={styles.text}>Для индивидуального дизайна вы можете указать предпочтения по стилю и настроению в поле с дополнительной информацией.</Paragraph>
        </div>
      </div>
      <div className={styles.form}><OrderForm /></div>
    </MotionReveal>
  );
}
export default OrderRequest;
