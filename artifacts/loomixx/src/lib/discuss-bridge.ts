export const DISCUSS_OPEN_EVENT = 'loomixx:discuss-open';

export type DiscussOrigin = { x: number; y: number };

function isDiscussOrigin(value: unknown): value is DiscussOrigin {
  if (!value || typeof value !== 'object') return false;
  const point = value as Record<string, unknown>;
  return typeof point.x === 'number' && typeof point.y === 'number' && !('addEventListener' in point);
}

export function originFromElement(el: EventTarget | null): DiscussOrigin | undefined {
  if (!(el instanceof Element)) return undefined;
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function openDiscussModal(origin?: DiscussOrigin | EventTarget | null) {
  const point = isDiscussOrigin(origin) ? { x: origin.x, y: origin.y } : originFromElement(origin ?? null);
  window.dispatchEvent(new CustomEvent(DISCUSS_OPEN_EVENT, { detail: point }));
}
