/** Каталог картинок: ИИ указывает только ключ, URL резолвит фронт. */
const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export const AI_ASSET_CATALOG: Record<string, string> = {
  'projects/tennis/preview': `${ASSET_BASE}assets/projects/tennis/preview.webp`,
  'projects/tennis/modal_1': `${ASSET_BASE}assets/projects/tennis/modal_1.webp`,
  'projects/tennis/modal_2': `${ASSET_BASE}assets/projects/tennis/modal_2.webp`,
  'projects/tennis/modal_3': `${ASSET_BASE}assets/projects/tennis/modal_3.webp`,
  'projects/estetic-smile/preview': `${ASSET_BASE}assets/projects/estetic-smile/preview.jpg`,
  'projects/notes/preview': `${ASSET_BASE}assets/projects/notes/preview.jpg`,
  'projects/notes/gallery-1': `${ASSET_BASE}assets/projects/notes/gallery-1.jpg`,
  'projects/notes/gallery-2': `${ASSET_BASE}assets/projects/notes/gallery-2.jpg`,
  'projects/notes/gallery-3': `${ASSET_BASE}assets/projects/notes/gallery-3.jpg`,
  'projects/notes/gallery-4': `${ASSET_BASE}assets/projects/notes/gallery-4.jpg`,
  'projects/loomixx/preview': `${ASSET_BASE}assets/projects/loomixx/preview.webp`,
  'tbank/installment': `${ASSET_BASE}assets/tbank/installment.webp`,
  'tbank/cashback': `${ASSET_BASE}assets/tbank/cashback.webp`,
  'brand/telegram': `${ASSET_BASE}assets/telegram_logo.webp`,
  'brand/max': `${ASSET_BASE}assets/max_logo.webp`,
  'stickers/smile': `${ASSET_BASE}stickers/smile.webp`,
};

export const AI_ASSET_KEYS = Object.keys(AI_ASSET_CATALOG);

export type AiFormFieldKind = 'text' | 'tel' | 'email' | 'textarea' | 'select' | 'checkboxes';

export type AiFormField = {
  id: string;
  label: string;
  hint?: string;
  kind: AiFormFieldKind;
  placeholder?: string;
  required?: boolean;
  options?: string[];
};

export type AiWidgetTable = {
  type: 'table';
  headers: string[];
  rows: string[][];
};

export type AiWidgetImage = {
  type: 'image';
  asset: string;
  alt: string;
};

export type AiWidgetCard = {
  type: 'card';
  href: string;
  title: string;
  description: string;
  asset?: string;
};

export type AiWidgetForm = {
  type: 'form';
  intent: 'callback' | 'contact' | 'brief';
  title?: string;
  fields: AiFormField[];
  submitLabel?: string;
};

export type AiWidget = AiWidgetTable | AiWidgetImage | AiWidgetCard | AiWidgetForm;

export type ParsedAiAnswer = {
  text: string;
  widgets: AiWidget[];
};

const FENCE_RE = /```loomixx-ui\s*([\s\S]*?)```/gi;

const FIELD_KINDS = new Set<AiFormFieldKind>(['text', 'tel', 'email', 'textarea', 'select', 'checkboxes']);

function asString(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Внутренний путь SPA: начинается с `/`, без `//`, схемы и обратных слэшей. */
export function isInternalAiHref(href: string): boolean {
  return (
    href.startsWith('/') &&
    !href.startsWith('//') &&
    !href.includes('\\') &&
    !href.includes('://')
  );
}

function sanitizeHref(raw: string): string | null {
  const href = raw.trim();
  if (!href) return null;
  if (isInternalAiHref(href)) return href.slice(0, 300);
  try {
    const url = new URL(href);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

function sanitizeField(raw: unknown): AiFormField | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const id = asString(row.id, 40).replace(/[^a-zA-Z0-9_-]/g, '');
  const label = asString(row.label, 80);
  const kindRaw = asString(row.kind, 20) as AiFormFieldKind;
  if (!id || !label || !FIELD_KINDS.has(kindRaw)) return null;
  const field: AiFormField = {
    id,
    label,
    kind: kindRaw,
    required: row.required !== false,
  };
  const placeholder = asString(row.placeholder, 120);
  if (placeholder) field.placeholder = placeholder;
  const hint = asString(row.hint, 140);
  if (hint) field.hint = hint;
  if ((kindRaw === 'select' || kindRaw === 'checkboxes') && Array.isArray(row.options)) {
    field.options = row.options
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 12);
    if (!field.options.length) return null;
  } else if (kindRaw === 'select' || kindRaw === 'checkboxes') {
    return null;
  }
  return field;
}

function sanitizeWidget(raw: unknown): AiWidget | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const type = asString(row.type, 20);

  if (type === 'table') {
    const headers = Array.isArray(row.headers)
      ? row.headers.filter((h): h is string => typeof h === 'string').map((h) => h.trim().slice(0, 80)).filter(Boolean).slice(0, 8)
      : [];
    if (headers.length < 1) return null;
    const rows = Array.isArray(row.rows)
      ? row.rows
          .filter((r): r is unknown[] => Array.isArray(r))
          .slice(0, 12)
          .map((r) =>
            headers.map((_, i) => {
              const cell = r[i];
              return typeof cell === 'string' || typeof cell === 'number' ? String(cell).slice(0, 120) : '';
            }),
          )
      : [];
    if (!rows.length) return null;
    return { type: 'table', headers, rows };
  }

  if (type === 'image') {
    const asset = asString(row.asset, 80);
    if (!AI_ASSET_CATALOG[asset]) return null;
    return {
      type: 'image',
      asset,
      alt: asString(row.alt, 160) || asset,
    };
  }

  if (type === 'card') {
    const href = sanitizeHref(asString(row.href, 500));
    const title = asString(row.title, 100);
    const description = asString(row.description, 240);
    if (!href || !title) return null;
    const asset = asString(row.asset, 80);
    const widget: AiWidgetCard = { type: 'card', href, title, description };
    if (asset && AI_ASSET_CATALOG[asset]) widget.asset = asset;
    return widget;
  }

  if (type === 'form') {
    const intentRaw = asString(row.intent, 20);
    const intent = intentRaw === 'contact' || intentRaw === 'brief' ? intentRaw : 'callback';
    const fields = Array.isArray(row.fields)
      ? row.fields.map(sanitizeField).filter((f): f is AiFormField => Boolean(f)).slice(0, 8)
      : [];
    if (fields.length < 1) return null;
    const widget: AiWidgetForm = { type: 'form', intent, fields };
    const title = asString(row.title, 100);
    if (title) widget.title = title;
    const submitLabel = asString(row.submitLabel, 60);
    if (submitLabel) widget.submitLabel = submitLabel;
    return widget;
  }

  return null;
}

/** Достаёт текст и виджеты из ответа модели (блок ```loomixx-ui). */
export function parseAiAnswer(raw: string): ParsedAiAnswer {
  const widgets: AiWidget[] = [];
  const text = raw
    .replace(FENCE_RE, (_full, json: string) => {
      try {
        const parsed = JSON.parse(String(json).trim()) as unknown;
        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of list) {
          const widget = sanitizeWidget(item);
          if (widget) widgets.push(widget);
        }
      } catch {
        /* битый JSON — пропускаем блок */
      }
      return '\n';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text, widgets };
}

export function resolveAiAsset(asset: string): string | null {
  return AI_ASSET_CATALOG[asset] ?? null;
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}
