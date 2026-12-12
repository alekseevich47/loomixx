const CONSENT_KEY = 'loomixx-cookie-consent';

export type CookieConsent = 'accepted' | 'declined';

export function getCookieConsent(): CookieConsent | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    if (value === 'accepted' || value === 'declined') return value;
  } catch {
    /* private mode */
  }
  return null;
}

export function setCookieConsent(value: CookieConsent) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* ignore */
  }
}

function isLocalHost() {
  return /^(localhost|127\.|192\.168\.|10\.|172\.)/.test(location.hostname);
}

/** Подключает Яндекс.Метрику один раз после согласия на cookie. */
export function loadMetrika() {
  if (typeof window === 'undefined' || isLocalHost()) return;
  if (window.__loomixxMetrikaLoaded) return;
  window.__loomixxMetrikaLoaded = true;

  const id = 115002716;
  window.ym =
    window.ym ||
    function (...args: unknown[]) {
      (window.ym!.a = window.ym!.a || []).push(args);
    };
  window.ym.l = Date.now();

  const src = `https://mc.yandex.ru/metrika/tag.js?id=${id}`;
  if (![...document.scripts].some((script) => script.src === src)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    document.head.appendChild(script);
  }

  window.ym(id, 'init', {
    ssr: true,
    webvisor: true,
    clickmap: true,
    ecommerce: 'dataLayer',
    referrer: document.referrer,
    url: location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });
}

declare global {
  interface Window {
    __loomixxMetrikaLoaded?: boolean;
    ym?: ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
  }
}
