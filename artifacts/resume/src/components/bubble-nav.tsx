import {
  useCallback,
  useEffect,
  useRef,
  type RefObject,
} from 'react';
import type { LucideIcon } from 'lucide-react';

export type BubbleNavItem = {
  id: string;
  label: string;
  Icon: LucideIcon;
};

type BubbleNavProps = {
  items: BubbleNavItem[];
  activeId: string;
  mainRef: RefObject<HTMLElement | null>;
  onActiveChange: (id: string) => void;
  onNavigate: (id: string) => void;
};

function isMobileLayout() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 920px)').matches;
}

function readActiveSection(
  mainRef: RefObject<HTMLElement | null>,
  items: BubbleNavItem[],
) {
  const mobile = isMobileLayout();
  const root = mainRef.current;
  const y = mobile ? window.scrollY + 80 : (root?.scrollTop ?? 0) + 70;

  let current = items[0]?.id ?? '';
  for (const item of items) {
    const el = document.getElementById(item.id);
    if (!el) continue;
    const top = mobile ? el.getBoundingClientRect().top + window.scrollY : el.offsetTop;
    if (top <= y) current = item.id;
  }
  return current;
}

export function BubbleNav({
  items,
  activeId,
  mainRef,
  onActiveChange,
  onNavigate,
}: BubbleNavProps) {
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const sync = useCallback(() => {
    const next = readActiveSection(mainRef, items);
    if (next && next !== activeIdRef.current) {
      onActiveChange(next);
    }
  }, [items, mainRef, onActiveChange]);

  useEffect(() => {
    sync();
    const root = mainRef.current;

    const onScroll = () => sync();

    root?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    return () => {
      root?.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', sync);
    };
  }, [mainRef, sync]);

  return (
    <nav className="bubble-nav" aria-label="Навигация по разделам">
      <ul className="bubble-nav-list">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <li key={item.id} className="bubble-nav-slot">
              <button
                type="button"
                className={`bubble-nav-pill${isActive ? ' is-active' : ''}`}
                aria-label={item.label}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onNavigate(item.id)}
              />
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
