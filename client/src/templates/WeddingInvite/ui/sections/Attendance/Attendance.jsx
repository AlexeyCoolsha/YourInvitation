import { useAttendanceForm } from '@invite/model/attendance';
import Heading from '@invite/ui/components/Heading/Heading';
import Paragraph from '@invite/ui/components/Paragraph/Paragraph';
import MotionReveal from '@invite/ui/components/MotionReveal/MotionReveal';
import AttendanceField from '../../components/AttendanceField/AttendanceField';
import decoration from '../../../assets/images/form-decoration.svg';
import styles from './Attendance.module.css';

export default function Attendance({ id, data = {}, attendanceAdapter }) {
  const fields = data.fields || [];
  const { values, errors, status, change, submit } = useAttendanceForm(fields, attendanceAdapter);
  if (!fields.length) return null;
  const notice = data.demoNotice;
  const messages = { demo: notice || 'Демонстрационный режим: данные не отправлены.', unavailable: 'Отправка пока недоступна. Данные не отправлены.', error: 'Не удалось отправить анкету. Попробуйте ещё раз.', invalid: 'Пожалуйста, проверьте отмеченные поля.', submitting: 'Отправляем анкету…' };
  return <MotionReveal as="section" id={id} className={styles.root}>
    <img src={decoration} className={styles.decoration} alt="" aria-hidden="true" loading="lazy" />
    {(data.title || data.text) && <div className={styles.block}>
      {data.title && <Heading className={styles.title}>{data.title}</Heading>}
      {data.text && <Paragraph className={styles.text}>{data.text}</Paragraph>}
    </div>}
    <form className={styles.form} onSubmit={submit} noValidate>
      {fields.map(field => <AttendanceField key={field.id} field={field} value={values[field.id]} error={errors[field.id]} change={change} disabled={status === 'submitting'} />)}
      {notice && <Paragraph className={styles.notice}>{notice}</Paragraph>}
      <button type="submit" className={styles.submit} disabled={status === 'submitting'}>{data.submitLabel || 'Отправить'}</button>
      <div className={styles.status} role="status" aria-live="polite">{messages[status] || ''}</div>
    </form>
  </MotionReveal>;
}
