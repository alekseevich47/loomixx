const METRIKA_ID = 115002716;

declare global {
  interface Window {
    ym?: (id: number, method: string, ...args: unknown[]) => void;
  }
}

let lastUrl: string | null = null;

/** Первый просмотр шлёт сам `init`; дальше — `hit` на каждую SPA-навигацию. */
export function trackPageView() {
  const url = window.location.href;
  if (lastUrl === null) {
    lastUrl = url;
    return;
  }
  if (url === lastUrl) return;
  const referer = lastUrl;
  lastUrl = url;
  window.ym?.(METRIKA_ID, 'hit', url, { title: document.title, referer });
}

export function reachGoal(goal: string) {
  window.ym?.(METRIKA_ID, 'reachGoal', goal);
}
