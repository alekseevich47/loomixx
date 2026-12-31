import { useRef, type PointerEvent as ReactPointerEvent } from 'react';

const TAP_SLOP_PX = 10;
const INTERACTIVE_SELECTOR = 'a, button, input, textarea, select, label, [role="link"], [role="listbox"], [data-brand-select-menu]';

type TapSession = {
  id: number;
  x: number;
  y: number;
  moved: boolean;
};

/** Тап по карточке: порог сдвига, без ложного срабатывания после свайпа и без перехвата ссылок/кнопок. */
export function useTapActivate(onActivate: () => void) {
  const session = useRef<TapSession | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target;
    if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) {
      session.current = null;
      return;
    }
    session.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const current = session.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (dx * dx + dy * dy > TAP_SLOP_PX * TAP_SLOP_PX) current.moved = true;
  };

  const finish = (event: ReactPointerEvent<HTMLElement>, activate: boolean) => {
    const current = session.current;
    session.current = null;
    if (!activate || !current || current.id !== event.pointerId || current.moved) return;
    const target = event.target;
    if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) return;
    const selected = window.getSelection()?.toString() ?? '';
    if (selected.length > 0) return;
    onActivate();
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => finish(event, true),
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => finish(event, false),
  };
}
