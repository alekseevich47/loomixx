const TRAIL_KEY = 'loomixx-visit-trail';
const AI_HISTORY_KEY = 'loomixx-ai-history';
const MAX_PAGES = 40;
const MAX_LINKS = 40;
const MAX_CHAT = 40;
const MAX_CHAT_TEXT = 4000;
const MAX_DWELL_MS = 30 * 60_000;

export type VisitPage = { path: string; dwellMs: number };
export type VisitLink = { href: string };
export type VisitChat = { role: 'user' | 'assistant'; text: string };

export type LeadJourney = {
  pages: VisitPage[];
  links: VisitLink[];
  chat: VisitChat[];
};

type TrailState = {
  pages: VisitPage[];
  links: VisitLink[];
  currentPath: string;
  enteredAt: number;
  hiddenAt: number;
  hiddenMs: number;
};

let started = false;
let state: TrailState = emptyState();

function emptyState(): TrailState {
  return {
    pages: [],
    links: [],
    currentPath: '',
    enteredAt: 0,
    hiddenAt: 0,
    hiddenMs: 0,
  };
}

function clipPath(value: string): string {
  const path = value.split('?')[0]?.split('#')[0] ?? '';
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || path.includes('://')) return '';
  return path.slice(0, 200);
}

function clipHref(value: string): string {
  const raw = value.trim().slice(0, 300);
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\') && !raw.includes('://')) {
    return clipPath(raw);
  }
  try {
    const url = new URL(raw, window.location.origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (url.origin === window.location.origin) return clipPath(url.pathname);
    return `${url.origin}${url.pathname}`.slice(0, 300);
  } catch {
    return '';
  }
}

function persist() {
  try {
    sessionStorage.setItem(
      TRAIL_KEY,
      JSON.stringify({
        pages: state.pages.slice(-MAX_PAGES),
        links: state.links.slice(-MAX_LINKS),
      }),
    );
  } catch {
    /* private mode / quota */
  }
}

function restore() {
  try {
    const raw = sessionStorage.getItem(TRAIL_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { pages?: unknown; links?: unknown };
    if (Array.isArray(parsed.pages)) {
      state.pages = parsed.pages
        .filter((item): item is VisitPage => {
          if (!item || typeof item !== 'object') return false;
          const row = item as Record<string, unknown>;
          return typeof row.path === 'string' && typeof row.dwellMs === 'number';
        })
        .map((item) => ({ path: clipPath(item.path), dwellMs: Math.max(0, Math.min(MAX_DWELL_MS, Math.round(item.dwellMs))) }))
        .filter((item) => item.path)
        .slice(-MAX_PAGES);
    }
    if (Array.isArray(parsed.links)) {
      state.links = parsed.links
        .filter((item): item is VisitLink => Boolean(item && typeof item === 'object' && typeof (item as VisitLink).href === 'string'))
        .map((item) => ({ href: clipHref(item.href) }))
        .filter((item) => item.href)
        .slice(-MAX_LINKS);
    }
  } catch {
    /* ignore broken storage */
  }
}

function visibleDwell(now: number): number {
  if (!state.enteredAt) return 0;
  const hiddenExtra = state.hiddenAt ? now - state.hiddenAt : 0;
  return Math.max(0, Math.min(MAX_DWELL_MS, now - state.enteredAt - state.hiddenMs - hiddenExtra));
}

function closeCurrent(now: number) {
  if (!state.currentPath) return;
  const dwellMs = Math.round(visibleDwell(now));
  const last = state.pages.at(-1);
  if (last && last.path === state.currentPath) {
    last.dwellMs = Math.min(MAX_DWELL_MS, last.dwellMs + dwellMs);
  } else {
    state.pages.push({ path: state.currentPath, dwellMs });
    if (state.pages.length > MAX_PAGES) state.pages.shift();
  }
}

export function noteVisit(path: string) {
  const next = clipPath(path) || '/';
  const now = Date.now();
  if (state.currentPath === next) return;
  closeCurrent(now);
  state.currentPath = next;
  state.enteredAt = now;
  state.hiddenAt = document.hidden ? now : 0;
  state.hiddenMs = 0;
  persist();
}

export function noteLink(href: string) {
  const clipped = clipHref(href);
  if (!clipped) return;
  if (state.links.at(-1)?.href === clipped) return;
  state.links.push({ href: clipped });
  if (state.links.length > MAX_LINKS) state.links.shift();
  persist();
}

function readChat(): VisitChat[] {
  try {
    const raw = sessionStorage.getItem(AI_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const chat: VisitChat[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (row.role !== 'user' && row.role !== 'assistant') continue;
      if (typeof row.text !== 'string') continue;
      const text = row.text
        .replace(/\r\n/g, '\n')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
        .trim()
        .slice(0, MAX_CHAT_TEXT);
      if (!text) continue;
      chat.push({ role: row.role, text });
    }
    return chat.slice(-MAX_CHAT);
  } catch {
    return [];
  }
}

export function collectLeadJourney(): LeadJourney {
  closeCurrent(Date.now());
  state.enteredAt = Date.now();
  state.hiddenMs = 0;
  persist();
  return {
    pages: state.pages.slice(-MAX_PAGES),
    links: state.links.slice(-MAX_LINKS),
    chat: readChat(),
  };
}

export function startVisitTrail() {
  if (started || typeof window === 'undefined') return;
  started = true;
  restore();

  const onVisibility = () => {
    const now = Date.now();
    if (document.hidden) {
      if (!state.hiddenAt) state.hiddenAt = now;
      return;
    }
    if (state.hiddenAt) {
      state.hiddenMs += now - state.hiddenAt;
      state.hiddenAt = 0;
    }
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;
    noteLink(link.getAttribute('href') || link.href);
  };

  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('click', onClick, true);
  window.addEventListener('pagehide', () => {
    closeCurrent(Date.now());
    persist();
  });
}
