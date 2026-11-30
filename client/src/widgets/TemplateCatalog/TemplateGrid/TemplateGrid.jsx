import TemplateCard from '@/entities/template/ui/TemplateCard/TemplateCard';
import MotionGroup from '@su/MotionGroup/MotionGroup';
import styles from './TemplateGrid.module.css';

function TemplateGrid({ templates }) {
  return (
    <MotionGroup as="ul" role="list" variant="stagger-grid-reveal" className={styles.root}>
      {templates.map((template, index) => (
        <li key={template.id}>
          <TemplateCard template={template} priority={index < 2} />
        </li>
      ))}
    </MotionGroup>
  );
}

export default TemplateGrid;
