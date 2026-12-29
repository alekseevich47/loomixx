import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

type ScrollThumb = { top: number; height: number; visible: boolean };

/** Кастомный скролл: нативный скрыт, proximity-зона + drag без выделения. */
export function useAiScrollRail(syncKey: unknown) {
  const viewportRef = useRef<HTMLElement | null>(null);
  const [viewportNode, setViewportNode] = useState<HTMLElement | null>(null);
  const [thumb, setThumb] = useState<ScrollThumb>({ top: 0, height: 0, visible: false });

  const setViewportRef = useCallback((node: HTMLElement | null) => {
    viewportRef.current = node;
    setViewportNode(node);
  }, []);

  const sync = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const overflow = scrollHeight > clientHeight + 1;
    if (!overflow) {
      setThumb((prev) => (prev.visible ? { top: 0, height: 0, visible: false } : prev));
      return;
    }
    const ratio = clientHeight / scrollHeight;
    const height = Math.max(18, clientHeight * ratio);
    const maxTop = clientHeight - height;
    const top = maxTop <= 0 ? 0 : (scrollTop / (scrollHeight - clientHeight)) * maxTop;
    setThumb({ top, height, visible: true });
  }, []);

  useLayoutEffect(() => {
    sync();
  }, [sync, syncKey, viewportNode]);

  useEffect(() => {
    const el = viewportNode;
    if (!el) return;
    const onScroll = () => sync();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro?.disconnect();
    };
  }, [sync, syncKey, viewportNode]);

  return { viewportRef, setViewportRef, thumb, sync };
}

function clearDomSelection() {
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed) selection.removeAllRanges();
}

export function AiScrollBox({
  children,
  className = '',
  viewportClassName = '',
  syncKey,
  hidden,
}: {
  children: ReactNode;
  className?: string;
  viewportClassName?: string;
  syncKey?: unknown;
  hidden?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startScroll: number } | null>(null);
  const { viewportRef, setViewportRef, thumb, sync } = useAiScrollRail(syncKey);
  const [near, setNear] = useState(false);
  const [dragging, setDragging] = useState(false);

  const scrollFromRailY = useCallback((clientY: number) => {
    const viewport = viewportRef.current;
    const rail = railRef.current;
    if (!viewport || !rail) return;
    const { scrollHeight, clientHeight } = viewport;
    const maxScroll = scrollHeight - clientHeight;
    if (maxScroll <= 0) return;
    const railRect = rail.getBoundingClientRect();
    const thumbH = Math.max(18, (clientHeight / scrollHeight) * railRect.height);
    const y = clientY - railRect.top - thumbH / 2;
    const maxTop = Math.max(1, railRect.height - thumbH);
    viewport.scrollTop = (Math.min(Math.max(y, 0), maxTop) / maxTop) * maxScroll;
  }, [viewportRef]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      const viewport = viewportRef.current;
      const rail = railRef.current;
      if (!drag || !viewport || !rail || event.pointerId !== drag.pointerId) return;
      event.preventDefault();
      clearDomSelection();
      const { scrollHeight, clientHeight } = viewport;
      const maxScroll = scrollHeight - clientHeight;
      if (maxScroll <= 0) return;
      const railH = rail.getBoundingClientRect().height;
      const thumbH = Math.max(18, (clientHeight / scrollHeight) * railH);
      const track = Math.max(1, railH - thumbH);
      const delta = ((event.clientY - drag.startY) / track) * maxScroll;
      viewport.scrollTop = Math.min(Math.max(drag.startScroll + delta, 0), maxScroll);
    };
    const onUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      setDragging(false);
      document.body.classList.remove('ai-scroll-dragging');
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.classList.remove('ai-scroll-dragging');
    };
  }, [dragging, viewportRef]);

  const onRailPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    clearDomSelection();
    const viewport = viewportRef.current;
    if (!viewport) return;
    const target = event.target as HTMLElement;
    const onThumb = target.classList.contains('ai-scroll-thumb');
    if (!onThumb) scrollFromRailY(event.clientY);
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startScroll: viewport.scrollTop,
    };
    setDragging(true);
    document.body.classList.add('ai-scroll-dragging');
    railRef.current?.setPointerCapture?.(event.pointerId);
  };

  const onHostPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const host = hostRef.current;
    if (!host || !thumb.visible) {
      if (near) setNear(false);
      return;
    }
    const rect = host.getBoundingClientRect();
    const distFromRight = rect.right - event.clientX;
    setNear(distFromRight >= 0 && distFromRight <= 18);
  };

  return (
    <div
      ref={hostRef}
      hidden={hidden}
      className={`ai-scroll-host${near || dragging ? ' is-scroll-near' : ''}${dragging ? ' is-scroll-dragging' : ''} ${className}`.trim()}
      onPointerMove={onHostPointerMove}
      onPointerLeave={() => {
        if (!dragging) setNear(false);
      }}
    >
      <div
        ref={setViewportRef}
        className={`ai-scroll-viewport ${viewportClassName}`.trim()}
        onScroll={sync}
      >
        {children}
      </div>
      {thumb.visible ? (
        <div
          ref={railRef}
          className="ai-scroll-rail"
          aria-hidden="true"
          onPointerDown={onRailPointerDown}
        >
          <div
            className="ai-scroll-thumb"
            style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
          />
        </div>
      ) : null}
    </div>
  );
}
