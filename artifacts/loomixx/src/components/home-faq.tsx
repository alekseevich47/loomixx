import { ArrowUpRight, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'wouter';
import { TBankOffers } from '@/components/tbank-offers';
import { FAQ_GROUPS, type FaqItem } from '@/faq';

function FaqEntry({ item, heading: Heading }: { item: FaqItem; heading: 'h3' | 'h4' }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`faq-item${open ? ' is-open' : ''}`}>
      <Heading className="faq-item__heading">
        <button
          type="button"
          id={`${id}-q`}
          className="faq-item__q"
          aria-expanded={open}
          aria-controls={`${id}-a`}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{item.q}</span>
          <span className="faq-item__icon" aria-hidden="true"><Plus size={16} /></span>
        </button>
      </Heading>
      <div id={`${id}-a`} className="faq-item__a" role="region" aria-labelledby={`${id}-q`} inert={!open}>
        <div className="faq-item__clip">
          <div className="faq-item__body">
            {item.a.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
            {item.link ? (
              <Link href={item.link.href} className="faq-item__link">{item.link.label} <ArrowUpRight size={14} /></Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FaqList({ items, heading = 'h4' }: { items: FaqItem[]; heading?: 'h3' | 'h4' }) {
  return (
    <div className="faq-group__list">
      {items.map((item) => <FaqEntry key={item.q} item={item} heading={heading} />)}
    </div>
  );
}

export function HomeFaq() {
  return (
    <section className="home-faq container-wide" aria-labelledby="home-faq-title">
      <header className="home-faq__head">
        <div className="eyebrow"><span className="status-dot" />Вопросы и ответы</div>
        <h2 id="home-faq-title">Здесь мы собрали всю информацию, которая Вам может пригодиться.</h2>
        <p className="page-lead">
          Как устроена работа студии Loomixx, сколько стоит и сколько длится разработка сайтов, веб-приложений,
          мини-приложений для Telegram и MAX и приложений для Android, что происходит после запуска.
          Не нашли ответ — спросите Люмика внизу экрана.
        </p>
        <TBankOffers />
      </header>
      <div className="home-faq__groups">
        {FAQ_GROUPS.map((group) => (
          <section className="faq-group" key={group.title}>
            <h3 className="faq-group__title">{group.title}</h3>
            <FaqList items={group.items} />
          </section>
        ))}
      </div>
    </section>
  );
}
