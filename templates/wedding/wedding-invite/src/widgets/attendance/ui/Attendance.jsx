import { useId } from 'react';
import Heading from '@invite/shared/ui/Heading';
import Paragraph from '@invite/shared/ui/Paragraph';
import MotionReveal from '@invite/shared/ui/MotionReveal';
import decoration from '@invite/shared/assets/images/form-decoration.svg';
import AttendanceField from './AttendanceField/AttendanceField.jsx';
import styles from './Attendance.module.css';

export default function Attendance({ id, data }) {
  const noticeId = useId();
  const titleId = useId();

  return (
    <MotionReveal as="section" id={id} className={styles.root} aria-labelledby={titleId}>
      <img src={decoration} className={styles.decoration} alt="" aria-hidden="true" loading="lazy" />
      <div className={styles.block}>
        <Heading id={titleId} className={styles.title}>{data.title}</Heading>
        <Paragraph className={styles.text}>{data.text}</Paragraph>
      </div>
      <div className={styles.form} role="group" aria-labelledby={titleId} aria-describedby={noticeId}>
        <Paragraph id={noticeId} className={styles.notice}>Анкета недоступна: поля отключены, ответы не отправляются и не сохраняются.</Paragraph>
        {data.fields.map((field, index) => <AttendanceField key={index} field={field} />)}
        <button type="button" className={styles.submit} disabled>{data.submitLabel}</button>
      </div>
    </MotionReveal>
  );
}
