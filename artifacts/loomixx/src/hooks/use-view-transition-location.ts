import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import {
  useBrowserLocation,
  type BrowserLocationHook,
} from 'wouter/use-browser-location';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function canStartViewTransition(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !prefersReducedMotion()
  );
}

function isPodborPath(value: string): boolean {
  const path = value.split('?')[0]?.split('#')[0]?.replace(/\/$/, '') || '/';
  return path === '/podbor' || path.endsWith('/podbor');
}

/** Browser location hook with View Transitions API (graceful no-op fallback). */
export const useViewTransitionLocation: BrowserLocationHook = (options) => {
  const [path, navigate] = useBrowserLocation(options);

  const navigateWithTransition = useCallback<typeof navigate>(
    (to, navOptions) => {
      // Оверлей /podbor не должен кроссфейдить исходную страницу под окном.
      const nextPath = typeof to === 'string' ? to : to.pathname;
      if (!canStartViewTransition() || isPodborPath(nextPath) || isPodborPath(path)) {
        navigate(to, navOptions);
        return;
      }
      document.startViewTransition(() => {
        flushSync(() => {
          navigate(to, navOptions);
        });
      });
    },
    [navigate, path],
  );

  return [path, navigateWithTransition];
};
