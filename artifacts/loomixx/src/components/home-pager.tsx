import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

const EASE = [0.22, 1, 0.36, 1] as const;
/** Пауза между wheel-событиями, после которой считаем, что начался новый жест (гасит инерцию трекпада). */
const WHEEL_GESTURE_GAP_MS = 220;
/** Сколько после «натяжения» повторный скролл перелистывает экран. */
const ARM_WINDOW_MS = 6000;
const STRETCH_PX = 64;
const SWIPE_MIN_PX = 40;
const PULL_BACK_PX = 70;

function rubber(distance: number, limit: number) {
  return (limit * distance) / (distance + limit);
}

/**
 * Главная как «одноэкранная» с прокруткой: первый скролл вниз натягивает hero с bounce,
 * повторный — перелистывает на второй экран (у него свой нативный скролл).
 * С начала второго экрана новый жест вверх возвращает к hero.
 */
export function HomePager({ hero, more }: { hero: ReactNode; more: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const [page, setPage] = useState<0 | 1>(0);
  const pageRef = useRef<0 | 1>(0);
  const heightRef = useRef(0);
  const armedUntilRef = useRef(0);
  const busyRef = useRef(false);
  /** Плашка «Потяни вниз» гаснет при bounce/stretch и возвращается у покоя */
  const dotsOpacity = useTransform(y, (value) => {
    if (pageRef.current !== 0) return 0;
    return Math.max(0, 1 - Math.abs(value) / 36);
  });

  const goTo = useCallback(
    (next: 0 | 1) => {
      pageRef.current = next;
      armedUntilRef.current = 0;
      setPage(next);
      // Сразу в bounce-переходе двигаем Люмика (CSS transition на bottom)
      document.documentElement.dataset.homePage = String(next);
      busyRef.current = true;
      if (viewportRef.current) viewportRef.current.scrollTop = 0;
      // Всегда стартуем второй экран с FAQ-заголовка, даже после «жёсткого» скролла
      if (moreRef.current) moreRef.current.scrollTop = 0;
      void animate(y, -next * heightRef.current, {
        duration: reduceMotion ? 0.15 : 0.85,
        ease: EASE,
      }).then(() => {
        if (moreRef.current) moreRef.current.scrollTop = 0;
        busyRef.current = false;
        if (next === 1) moreRef.current?.focus({ preventScroll: true });
      });
    },
    [reduceMotion, y],
  );

  useEffect(() => {
    document.documentElement.dataset.homePage = String(page);
    return () => {
      delete document.documentElement.dataset.homePage;
    };
  }, [page]);

  const settleHero = useCallback(
    (armed: boolean) => {
      if (armed) armedUntilRef.current = performance.now() + ARM_WINDOW_MS;
      void animate(y, 0, reduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 260, damping: 11 });
    },
    [reduceMotion, y],
  );

  const stretch = useCallback(() => {
    busyRef.current = true;
    if (reduceMotion) {
      armedUntilRef.current = performance.now() + ARM_WINDOW_MS;
      busyRef.current = false;
      return;
    }
    void animate(y, -STRETCH_PX, { duration: 0.22, ease: 'easeOut' }).then(() => {
      settleHero(true);
      window.setTimeout(() => {
        busyRef.current = false;
      }, 350);
    });
  }, [reduceMotion, settleHero, y]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => {
      heightRef.current = viewport.clientHeight;
      if (!busyRef.current) y.set(-pageRef.current * heightRef.current);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [y]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const moreEl = moreRef.current;
    if (!viewport || !moreEl) return;

    const isIgnoredTarget = (target: EventTarget | null) =>
      document.documentElement.hasAttribute('data-podbor-step') ||
      (target instanceof Element && !!target.closest('.ai-dock, .nav-links, .mobile-menu, .podbor-page, input, textarea, select, [contenteditable="true"], .brand-select, [data-brand-select-menu]'));

    const hasLiveSelection = () => {
      const selection = window.getSelection();
      return Boolean(selection && !selection.isCollapsed);
    };

    let lastWheelAt = 0;
    const onWheel = (event: WheelEvent) => {
      if (document.documentElement.hasAttribute('data-podbor-step')) return;
      if (isIgnoredTarget(event.target) || Math.abs(event.deltaY) < 4) return;
      const now = performance.now();
      const newGesture = now - lastWheelAt > WHEEL_GESTURE_GAP_MS;
      lastWheelAt = now;

      if (pageRef.current === 0) {
        event.preventDefault();
        if (event.deltaY < 0 || !newGesture || busyRef.current) return;
        if (armedUntilRef.current > now) goTo(1);
        else stretch();
        return;
      }

      // Пока идёт анимация перелистывания — не даём колесу угнать FAQ вниз
      if (busyRef.current) {
        event.preventDefault();
        moreEl.scrollTop = 0;
        return;
      }

      if (event.deltaY < 0 && moreEl.scrollTop <= 0) {
        event.preventDefault();
        if (newGesture) goTo(0);
        return;
      }
      // Колесо над шапкой или полями — всё равно листаем второй экран.
      if (!(event.target instanceof Node && moreEl.contains(event.target))) {
        event.preventDefault();
        moreEl.scrollTop += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      }
    };

    let startY = 0;
    let dy = 0;
    let tracking = false;
    let pulling = false;

    const onTouchStart = (event: TouchEvent) => {
      if (busyRef.current || isIgnoredTarget(event.target) || event.touches.length !== 1 || hasLiveSelection()) {
        tracking = false;
        return;
      }
      tracking = pageRef.current === 0 || moreEl.scrollTop <= 0;
      pulling = false;
      startY = event.touches[0].clientY;
      dy = 0;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!tracking) return;
      if (hasLiveSelection()) {
        tracking = false;
        pulling = false;
        return;
      }
      dy = event.touches[0].clientY - startY;
      if (pageRef.current === 0) {
        event.preventDefault();
        const armed = armedUntilRef.current > performance.now();
        y.set(dy < 0 ? -rubber(-dy, armed ? heightRef.current * 0.5 : STRETCH_PX * 1.8) : rubber(dy, 24));
        return;
      }
      if (dy > 0) {
        pulling = true;
        event.preventDefault();
        y.set(-heightRef.current + rubber(dy, heightRef.current * 0.4));
      } else if (!pulling) {
        tracking = false;
      }
    };

    const onTouchEnd = () => {
      if (!tracking) return;
      tracking = false;
      if (pageRef.current === 0) {
        if (dy <= -SWIPE_MIN_PX) {
          if (armedUntilRef.current > performance.now()) goTo(1);
          else settleHero(true);
        } else {
          settleHero(false);
        }
        return;
      }
      if (!pulling) return;
      if (dy >= PULL_BACK_PX) goTo(0);
      else void animate(y, -heightRef.current, { type: 'spring', stiffness: 300, damping: 30 });
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isIgnoredTarget(event.target) || event.altKey || event.ctrlKey || event.metaKey || busyRef.current) return;
      if (pageRef.current === 0 && ['ArrowDown', 'PageDown', ' ', 'End'].includes(event.key)) {
        if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        goTo(1);
      } else if (pageRef.current === 1 && (event.key === 'Home' || (['ArrowUp', 'PageUp'].includes(event.key) && moreEl.scrollTop <= 0))) {
        event.preventDefault();
        goTo(0);
      }
    };

    // Tab в скрытый экран: браузер сам проскроллил бы overflow:hidden-контейнер — перелистываем явно.
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node | null;
      if (!target || busyRef.current) return;
      const inMore = moreEl.contains(target);
      if (inMore && target !== moreEl && pageRef.current === 0) goTo(1);
      else if (!inMore && viewport.contains(target) && pageRef.current === 1) goTo(0);
      viewport.scrollTop = 0;
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    viewport.addEventListener('touchstart', onTouchStart, { passive: true });
    viewport.addEventListener('touchmove', onTouchMove, { passive: false });
    viewport.addEventListener('touchend', onTouchEnd);
    viewport.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('keydown', onKeyDown);
    viewport.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('wheel', onWheel);
      viewport.removeEventListener('touchstart', onTouchStart);
      viewport.removeEventListener('touchmove', onTouchMove);
      viewport.removeEventListener('touchend', onTouchEnd);
      viewport.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      viewport.removeEventListener('focusin', onFocusIn);
    };
  }, [goTo, settleHero, stretch, y]);

  return (
    <div ref={viewportRef} className="home-pager" data-page={page}>
      <motion.div className="home-pager__track" style={{ y }}>
        <div className="home-pager__panel home-pager__panel--hero">
          {hero}
          <motion.button
            type="button"
            className="home-more-dots"
            style={{ opacity: dotsOpacity }}
            aria-label="Потяни вниз — пролистать к ответам на частые вопросы"
            data-testid="button-home-more"
            onClick={() => goTo(1)}
            tabIndex={page === 0 ? 0 : -1}
          >
            <span className="home-more-dots__row" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="home-more-dots__label">Потяни вниз</span>
          </motion.button>
        </div>
        <div ref={moreRef} className="home-pager__panel home-pager__panel--more" tabIndex={-1}>
          {more}
        </div>
      </motion.div>
    </div>
  );
}
