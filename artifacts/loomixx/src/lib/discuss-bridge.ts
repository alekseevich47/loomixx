export const DISCUSS_OPEN_EVENT = 'loomixx:discuss-open';

export type DiscussOrigin = {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  fill: string;
  color: string;
  label: string;
};

const PAINT_OK = /^(?:#(?:[0-9a-f]{3,8})|rgba?\([^)]{0,80}\)|hsla?\([^)]{0,80}\)|(?:linear|radial)-gradient\([^)]{0,160}\)|[a-z]{1,24})$/i;

function finite(n: unknown, fallback: number) {
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

function safePaint(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback;
  const paint = value.trim();
  if (!paint || paint.length > 180 || /url\s*\(|expression|javascript:|@import/i.test(paint)) return fallback;
  return PAINT_OK.test(paint) || paint.includes('gradient(') ? paint : fallback;
}

export function isDiscussOrigin(value: unknown): value is DiscussOrigin {
  if (!value || typeof value !== 'object') return false;
  const point = value as Record<string, unknown>;
  return typeof point.x === 'number' && typeof point.y === 'number' && !('addEventListener' in point);
}

export function normalizeDiscussOrigin(value: DiscussOrigin | { x: number; y: number }): DiscussOrigin {
  const extra = value as Partial<DiscussOrigin>;
  const w = Math.max(8, finite(extra.w, 148));
  const h = Math.max(8, finite(extra.h, 40));
  const r = Math.min(w / 2, h / 2, Math.max(0, finite(extra.r, h / 2)));
  return {
    x: finite(value.x, window.innerWidth - 72),
    y: finite(value.y, 36),
    w,
    h,
    r,
    fill: safePaint(extra.fill, 'hsl(224 27% 13%)'),
    color: safePaint(extra.color, 'hsl(40 33% 96%)'),
    label: typeof extra.label === 'string' ? extra.label.slice(0, 48) : 'Обсудить проект',
  };
}

export function originFromElement(el: EventTarget | null): DiscussOrigin | undefined {
  if (!(el instanceof Element)) return undefined;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return undefined;
  const cs = getComputedStyle(el);
  const radius = Number.parseFloat(cs.borderTopLeftRadius) || Math.min(rect.width, rect.height) / 2;
  const image = cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage : '';
  const fill =
    image ||
    (cs.backgroundColor && cs.backgroundColor !== 'transparent' && cs.backgroundColor !== 'rgba(0, 0, 0, 0)'
      ? cs.backgroundColor
      : '#b8e35e');
  return normalizeDiscussOrigin({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    w: rect.width,
    h: rect.height,
    r: Math.min(radius, rect.width / 2, rect.height / 2),
    fill,
    color: cs.color,
    label: (el.textContent ?? 'Обсудить проект').replace(/\s+/g, ' ').trim(),
  });
}

let originNode: HTMLElement | null = null;

export function peekDiscussOriginNode() {
  return originNode?.isConnected ? originNode : null;
}

export function clearDiscussOriginNode() {
  originNode = null;
}

export function openDiscussModal(origin?: DiscussOrigin | EventTarget | null) {
  originNode = origin instanceof HTMLElement ? origin : null;
  const point = isDiscussOrigin(origin) ? normalizeDiscussOrigin(origin) : originFromElement(origin ?? null);
  window.dispatchEvent(new CustomEvent(DISCUSS_OPEN_EVENT, { detail: point }));
}
