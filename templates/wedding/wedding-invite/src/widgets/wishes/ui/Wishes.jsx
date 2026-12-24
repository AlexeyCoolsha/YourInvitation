import { css } from '@invite/shared/styles/classes.js';
import { Block, Decoration } from '@invite/shared/ui/Block';
import decoration from '@invite/shared/assets/images/wishes-card-decoration.svg';
function WishCard({ item, decorated }) {
  return (
    <div className={css('wishes__card')}>
      {decorated && <Decoration src={decoration} className={css('wishes__card-decoration')} />}
      <Block
        title={item.title}
        text={item.text}
        as="h3"
        className={css('block--align-left block--compact block--wishes')}
      />
    </div>
  );
}
export default function Wishes({ id, data }) {
  return (
    <section id={id} className={css('section wishes')}>
      <Block title={data.title} />
      <div className={css('wishes__split')}>
        {data.items?.map((item, i) => (
          <WishCard key={item.title + item.text} item={item} decorated={!i} />
        ))}
      </div>
    </section>
  );
}
