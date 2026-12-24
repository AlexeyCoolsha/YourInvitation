import { css } from '@invite/shared/styles/classes.js';
import { AttendanceForm } from '@invite/features/respond-to-invitation';
import { Block, Decoration } from '@invite/shared/ui/Block';
import decoration from '@invite/shared/assets/images/form-decoration.svg';
export default function Attendance({ id, data, onSubmit }) {
  return (
    <section id={id} className={css('section form-section')}>
      <Decoration className={css('form-section-decoration')} src={decoration} />
      <Block title={data.title} text={data.text} />
      <AttendanceForm fields={data.fields} submitLabel={data.submitLabel} onSubmit={onSubmit} />
    </section>
  );
}
