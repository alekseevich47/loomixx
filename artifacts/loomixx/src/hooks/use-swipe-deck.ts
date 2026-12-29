import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

const SWIPE_COMMIT = 0.28;
const AXIS_LOCK_PX = 10;
const SETTLE_MS = 280;

function wrapIndex(index: number, count: number) {
  return ((index % count) + count) % count;
}

export function useSwipeDeck({
  count,
  index,
  onIndex,
  reduceMotion,
  enabled = true,
}: {
  count: number;
  index: number;
  onIndex: (next: number) => void;
  reduceMotion: boolean | null;
  enabled?: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef(0);
  const indexRef = useRef(index);
  const countRef = useRef(count);
  const onIndexRef = useRef(onIndex);
  const reduceMotionRef = useRef(reduceMotion);
  const pendingIndex = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const suppressTimer = useRef<number | null>(null);
  const session = useRef<{
    id: number;
    x: number;
    y: number;
    axis: 'h' | 'v' | null;
  } | null>(null);
  const settleTimer = useRef<number | null>(null);
  const endSessionRef = useRef<(pointerId: number) => void>(() => {});
  const [drag, setDrag] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [dragging, setDragging] = useState(false);

  indexRef.current = index;
  countRef.current = count;
  onIndexRef.current = onIndex;
  reduceMotionRef.current = reduceMotion;

  const setDragBoth = (value: number) => {
    dragRef.current = value;
    setDrag(value);
  };

  const clearSettle = () => {
    if (settleTimer.current != null) {
      window.clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }
  };

  const finishSettle = () => {
    clearSettle();
    const next = pendingIndex.current;
    pendingIndex.current = null;
    setAnimate(false);
    setDragBoth(0);
    setDragging(false);
    if (next != null) onIndexRef.current(next);
  };

  const width = () => viewportRef.current?.clientWidth || 1;

  const settleTo = (target: number, nextIndex: number | null) => {
    pendingIndex.current = nextIndex;
    if (reduceMotionRef.current) {
      finishSettle();
      return;
    }
    setAnimate(true);
    setDragBoth(target);
    clearSettle();
    settleTimer.current = window.setTimeout(() => {
      settleTimer.current = null;
      finishSettle();
    }, SETTLE_MS);
  };

  const endSession = (pointerId: number) => {
    const active = session.current;
    if (!active || active.id !== pointerId) return;
    session.current = null;
    setDragging(false);
    const node = viewportRef.current;
    if (node?.hasPointerCapture?.(pointerId)) {
      try {
        node.releasePointerCapture(pointerId);
      } catch {
        /* already released */
      }
    }
    if (active.axis !== 'h') {
      setDragBoth(0);
      return;
    }
    const w = width();
    const dx = dragRef.current;
    suppressClick.current = Math.abs(dx) > AXIS_LOCK_PX;
    if (suppressTimer.current != null) window.clearTimeout(suppressTimer.current);
    if (suppressClick.current) {
      suppressTimer.current = window.setTimeout(() => {
        suppressClick.current = false;
        suppressTimer.current = null;
      }, 400);
    }
    if (Math.abs(dx) / w < SWIPE_COMMIT) {
      settleTo(0, null);
      return;
    }
    const dir = dx < 0 ? 1 : -1;
    settleTo(-dir * w, wrapIndex(indexRef.current + dir, countRef.current));
  };

  endSessionRef.current = endSession;

  useEffect(() => {
    const onWinUp = (event: PointerEvent) => {
      endSessionRef.current(event.pointerId);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (session.current?.axis === 'h') event.preventDefault();
    };
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    const node = viewportRef.current;
    node?.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      node?.removeEventListener('touchmove', onTouchMove);
      if (suppressTimer.current != null) window.clearTimeout(suppressTimer.current);
      clearSettle();
    };
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled || countRef.current < 2) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (session.current) endSession(session.current.id);
    if (settleTimer.current != null || pendingIndex.current != null) finishSettle();
    suppressClick.current = false;
    if (suppressTimer.current != null) {
      window.clearTimeout(suppressTimer.current);
      suppressTimer.current = null;
    }
    session.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = session.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    if (!active.axis) {
      if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) return;
      active.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      if (active.axis === 'h') {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* capture can fail if the pointer is already gone */
        }
        setDragging(true);
      }
    }
    if (active.axis !== 'h') return;
    event.preventDefault();
    setAnimate(false);
    const limit = width();
    setDragBoth(Math.max(-limit, Math.min(limit, dx)));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    endSession(event.pointerId);
  };

  const onLostPointerCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Touch даёт implicit capture цели (кнопка/картинка). Когда viewport
    // забирает capture, lostpointercapture всплывает с потомка и раньше
    // обрывал свайп сразу после порога 10px.
    if (event.target !== event.currentTarget) return;
    const active = session.current;
    if (!active || active.id !== event.pointerId) return;
    if (event.buttons !== 0 && active.axis === 'h') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* pointer already gone */
      }
      return;
    }
    endSession(event.pointerId);
  };

  const consumeClick = () => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  };

  return {
    viewportRef,
    drag,
    animate,
    dragging,
    consumeClick,
    swipeProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onLostPointerCapture,
    },
  };
}
