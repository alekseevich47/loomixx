import { ArrowUpRight, Plus } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'wouter';
import { LumikInline } from '@/components/lumik-inline';
import { TBankOffers } from '@/components/tbank-offers';
import { FAQ_GROUPS, type FaqItem } from '@/faq';

function isSafeFaqHref(href: string) {
  return href.startsWith('/') && !href.startsWith('//') && !href.includes('\\') && !href.includes('://');
}

function clearSelectionInside(root: HTMLElement | null) {
  if (!root) return;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (
    root.contains(range.commonAncestorContainer) ||
    root.contains(selection.anchorNode) ||
    root.contains(selection.focusNode)
  ) {
    selection.removeAllRanges();
  }
}

function FaqEntry({
  item,
  heading: Heading,
  open,
  onToggle,
}: {
  item: FaqItem;
  heading: 'h3' | 'h4';
  open: boolean;
  onToggle: () => void;
}) {
  const id = useId();
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) clearSelectionInside(bodyRef.current);
  }, [open]);

  return (
    <div className={`faq-item${open ? ' is-open' : ''}`}>
      <Heading className="faq-item__heading">
        <button
          type="button"
          id={`${id}-q`}
          className="faq-item__q"
          aria-expanded={open}
          aria-controls={`${id}-a`}
          onClick={onToggle}
        >
          <span>{item.q}</span>
          <span className="faq-item__icon" aria-hidden="true"><Plus size={16} /></span>
        </button>
      </Heading>
      <div id={`${id}-a`} className="faq-item__a" role="region" aria-labelledby={`${id}-q`} inert={!open}>
        <div className="faq-item__clip">
          <div className="faq-item__body" ref={bodyRef}>
            {item.a.map((paragraph, index) => (
              <p key={paragraph.slice(0, 40)}>
                {item.lumik && index === 0 ? <LumikInline /> : null}
                {paragraph}
              </p>
            ))}
            {item.link && isSafeFaqHref(item.link.href) ? (
              <Link href={item.link.href} className="faq-item__link" data-testid={item.link.href === '/rassrochka' ? 'link-faq-installment' : undefined}>
                {item.link.label} <ArrowUpRight size={14} />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FaqList({
  items,
  heading = 'h4',
  openQ,
  onOpenChange,
}: {
  items: FaqItem[];
  heading?: 'h3' | 'h4';
  openQ?: string | null;
  onOpenChange?: (question: string | null) => void;
}) {
  const [innerOpen, setInnerOpen] = useState<string | null>(null);
  const current = openQ !== undefined ? openQ : innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  return (
    <div className="faq-group__list">
      {items.map((item) => (
        <FaqEntry
          key={item.q}
          item={item}
          heading={heading}
          open={current === item.q}
          onToggle={() => setOpen(current === item.q ? null : item.q)}
        />
      ))}
    </div>
  );
}

export function HomeFaq() {
  const [openQ, setOpenQ] = useState<string | null>(null);
  return (
    <section className="home-faq container-wide" aria-labelledby="home-faq-title">
      <header className="home-faq__head">
        <h2 id="home-faq-title">Здесь мы собрали всю информацию, которая Вам может пригодиться.</h2>
        <p className="page-lead">
          Как устроена работа студии Loomixx, сколько стоит и сколько длится разработка сайтов, веб-приложений,
          мини-приложений для Telegram и MAX и приложений для Android, что происходит после запуска.
          Не нашли ответ — спросите <LumikInline /> умного помощника Люмика внизу экрана.
        </p>
        <TBankOffers />
      </header>
      <div className="home-faq__groups">
        {FAQ_GROUPS.map((group) => (
          <section className="faq-group" key={group.title}>
            <h3 className="faq-group__title">{group.title}</h3>
            <FaqList items={group.items} openQ={openQ} onOpenChange={setOpenQ} />
          </section>
        ))}
      </div>
    </section>
  );
}
