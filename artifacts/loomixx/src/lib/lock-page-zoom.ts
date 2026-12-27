/**
 * Блокирует pinch/double-tap zoom. iOS Safari игнорирует user-scalable=no,
 * поэтому дополнительно гасим gesture* и мультитач. Одиночный скролл не трогаем.
 */
export function lockPageZoom() {
  if (typeof document === 'undefined') return;

  const prevent = (event: Event) => {
    event.preventDefault();
  };

  document.addEventListener('gesturestart', prevent, { passive: false });
  document.addEventListener('gesturechange', prevent, { passive: false });
  document.addEventListener('gestureend', prevent, { passive: false });
  document.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length > 1) event.preventDefault();
    },
    { passive: false },
  );
  window.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey) event.preventDefault();
    },
    { passive: false },
  );
}
