/** Медиа-запросы создаём один раз: в обработчиках скролла новые вызовы лишние. */
const media = (query: string) =>
  typeof window === 'undefined' ? null : window.matchMedia(query);

const mobileQuery = media('(max-width: 920px)');
const coarsePointerQuery = media('(pointer: coarse)');
const reducedMotionQuery = media('(prefers-reduced-motion: reduce)');

export const isMobileLayout = () => mobileQuery?.matches ?? false;

export const prefersReducedMotion = () => reducedMotionQuery?.matches ?? false;

export function isMobileClient() {
  if (typeof window === 'undefined') return false;
  return (
    (coarsePointerQuery?.matches ?? false) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  );
}
