import { startTransition, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import { isMobileLayout } from '../lib/viewport';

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

function readActiveSection(mainRef: RefObject<HTMLElement | null>, items: BubbleNavItem[]) {
  const mobile = isMobileLayout();
  const root = mainRef.current;
  const y = mobile ? window.scrollY + Math.min(120, window.innerHeight * 0.28) : (root?.scrollTop ?? 0) + 70;

  let current = items[0]?.id ?? '';
  for (const item of items) {
    const el = document.getElementById(item.id);
    if (!el) continue;
    const absTop = mobile
      ? el.getBoundingClientRect().top + window.scrollY
      : el.offsetTop;
    if (absTop <= y) current = item.id;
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
  const [visualActive, setVisualActive] = useState(activeId);
  const visualRef = useRef(activeId);
  const frame = useRef(0);
  const [mounted, setMounted] = useState(false);
  const navigating = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    visualRef.current = activeId;
    setVisualActive(activeId);
  }, [activeId]);

  useEffect(() => {
    const apply = (next: string) => {
      if (!next || next === visualRef.current) return;
      if (navigating.current) return;
      visualRef.current = next;
      setVisualActive(next);
      startTransition(() => onActiveChange(next));
    };

    const sync = () => {
      frame.current = 0;
      apply(readActiveSection(mainRef, items));
    };

    const schedule = () => {
      if (frame.current) return;
      frame.current = requestAnimationFrame(sync);
    };

    sync();
    const root = mainRef.current;
    root?.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('touchmove', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      root?.removeEventListener('scroll', schedule);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('touchmove', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [mainRef, items, onActiveChange]);

  const go = (id: string) => {
    navigating.current = true;
    visualRef.current = id;
    setVisualActive(id);
    onNavigate(id);
    window.setTimeout(() => {
      navigating.current = false;
    }, 900);
  };

  if (!mounted) return null;

  return createPortal(
    <nav className="bubble-nav" aria-label="Навигация по разделам">
      <ul className="bubble-nav-list">
        {items.map((item) => {
          const isActive = item.id === visualActive;
          return (
            <li key={item.id} className="bubble-nav-slot">
              <button
                type="button"
                className={`bubble-nav-pill${isActive ? ' is-active' : ''}`}
                aria-label={item.label}
                aria-current={isActive ? 'true' : undefined}
                onPointerUp={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  go(item.id);
                }}
              />
            </li>
          );
        })}
      </ul>
    </nav>,
    document.body,
  );
}
