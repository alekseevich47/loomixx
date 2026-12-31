const SITE_URL = "https://loomixx.ru";
const FENCE_RE = /```loomixx-ui\s*([\s\S]*?)```/gi;
const MAX_WIDGETS = 6;
const MAX_JSON = 8000;
const FIELD_KINDS = new Set(["text", "tel", "email", "textarea", "select", "checkboxes"]);

type ChatWidget =
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "image"; alt: string }
  | { type: "card"; href: string; title: string; description: string }
  | { type: "form"; title: string; fields: string[] };

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}

function safeHref(raw: string): string {
  const href = clip(raw, 500);
  if (!href) return "";
  if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") && !href.includes("://")) {
    return `${SITE_URL}${href}`.slice(0, 300);
  }
  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    return url.toString().slice(0, 500);
  } catch {
    return "";
  }
}

function sanitizeWidget(raw: unknown): ChatWidget | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const type = clip(row.type, 20);

  if (type === "table") {
    const headers = Array.isArray(row.headers)
      ? row.headers.filter((h): h is string => typeof h === "string").map((h) => clip(h, 80)).filter(Boolean).slice(0, 8)
      : [];
    if (!headers.length) return null;
    const rows = Array.isArray(row.rows)
      ? row.rows
          .filter((r): r is unknown[] => Array.isArray(r))
          .slice(0, 12)
          .map((r) =>
            headers.map((_, i) => {
              const cell = r[i];
              return typeof cell === "string" || typeof cell === "number" ? clip(String(cell), 120) : "";
            }),
          )
      : [];
    if (!rows.length) return null;
    return { type: "table", headers, rows };
  }

  if (type === "image") {
    const alt = clip(row.alt, 160) || clip(row.asset, 80);
    return alt ? { type: "image", alt } : null;
  }

  if (type === "card") {
    const href = safeHref(clip(row.href, 500));
    const title = clip(row.title, 100);
    if (!href || !title) return null;
    return { type: "card", href, title, description: clip(row.description, 240) };
  }

  if (type === "form") {
    const fields = Array.isArray(row.fields)
      ? row.fields
          .map((item) => {
            if (!item || typeof item !== "object") return "";
            const field = item as Record<string, unknown>;
            const kind = clip(field.kind, 20);
            const label = clip(field.label, 80);
            if (!label || !FIELD_KINDS.has(kind)) return "";
            return label;
          })
          .filter(Boolean)
          .slice(0, 8)
      : [];
    if (!fields.length) return null;
    return { type: "form", title: clip(row.title, 100) || "Форма", fields };
  }

  return null;
}

function parseWidgets(json: string): ChatWidget[] {
  if (json.length > MAX_JSON) return [];
  try {
    const parsed = JSON.parse(json.trim()) as unknown;
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const widgets: ChatWidget[] = [];
    for (const item of list) {
      const widget = sanitizeWidget(item);
      if (widget) widgets.push(widget);
      if (widgets.length >= MAX_WIDGETS) break;
    }
    return widgets;
  } catch {
    return [];
  }
}

function widgetPlain(widget: ChatWidget): string {
  if (widget.type === "table") {
    return [widget.headers.join(" | "), ...widget.rows.map((row) => row.join(" | "))].join("\n");
  }
  if (widget.type === "image") return `Изображение: ${widget.alt}`;
  if (widget.type === "card") {
    return [`Карточка: ${widget.title}`, widget.description, widget.href].filter(Boolean).join("\n");
  }
  return [`Форма: ${widget.title}`, ...widget.fields.map((label) => `— ${label}`)].join("\n");
}

function widgetHtml(widget: ChatWidget, escapeHtml: (value: string) => string): string {
  const wrap = (body: string) =>
    `<div style="margin:8px 0 0;padding:8px 10px;border:1px solid #e4e0d6;border-radius:10px;background:#f7f4ee">${body}</div>`;
  if (widget.type === "table") {
    const head = widget.headers.map((h) => `<th style="text-align:left;padding:4px 8px;border-bottom:1px solid #e4e0d6">${escapeHtml(h)}</th>`).join("");
    const body = widget.rows
      .map((row) => `<tr>${row.map((cell) => `<td style="padding:4px 8px;border-bottom:1px solid #eee">${escapeHtml(cell)}</td>`).join("")}</tr>`)
      .join("");
    return wrap(`<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font:13px/1.45 Arial,sans-serif;width:100%"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
  }
  if (widget.type === "image") {
    return wrap(`<span style="font:13px/1.45 Arial,sans-serif;color:#445">Изображение: ${escapeHtml(widget.alt)}</span>`);
  }
  if (widget.type === "card") {
    const desc = widget.description ? `<div style="margin-top:2px;color:#445">${escapeHtml(widget.description)}</div>` : "";
    return wrap(
      `<div style="font:13px/1.45 Arial,sans-serif"><b>${escapeHtml(widget.title)}</b>${desc}<div style="margin-top:4px"><a href="${escapeHtml(widget.href)}" style="color:#1a5">${escapeHtml(widget.href)}</a></div></div>`,
    );
  }
  return wrap(
    `<div style="font:13px/1.45 Arial,sans-serif"><b>${escapeHtml(widget.title)}</b><ul style="margin:6px 0 0;padding-left:18px">${widget.fields
      .map((label) => `<li>${escapeHtml(label)}</li>`)
      .join("")}</ul></div>`,
  );
}

function splitChat(text: string): Array<{ kind: "text"; value: string } | { kind: "widgets"; widgets: ChatWidget[] }> {
  const parts: Array<{ kind: "text"; value: string } | { kind: "widgets"; widgets: ChatWidget[] }> = [];
  const fence = new RegExp(FENCE_RE.source, FENCE_RE.flags);
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(text)) !== null) {
    if (match.index > last) parts.push({ kind: "text", value: text.slice(last, match.index) });
    const widgets = parseWidgets(String(match[1] ?? ""));
    if (widgets.length) parts.push({ kind: "widgets", widgets });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", value: text.slice(last) });
  if (!parts.length) parts.push({ kind: "text", value: text });
  return parts;
}

function normalizeMarkdown(text: string): string {
  return text.replace(/\]\s*\n\s*\(/g, "](").replace(/\n{3,}/g, "\n\n").trim();
}

function formatInlinePlain(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/(?!\/)[^)\s]*)\)/g, (_m, label: string, href: string) => {
      const safe = safeHref(href);
      return safe ? `${label} (${safe})` : label;
    })
    .replace(/\*\*([^*]+)\*\*/g, "$1");
}

function formatInlineHtml(text: string, escapeHtml: (value: string) => string): string {
  const pattern =
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/(?!\/)[^)\s]*)\)|\*\*([^*]+)\*\*|(@alekseevich47)|(loomixx\.dev@yandex\.ru)/g;
  let html = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) html += escapeHtml(text.slice(last, match.index));
    if (match[1] && match[2]) {
      const href = safeHref(match[2]);
      html += href
        ? `<a href="${escapeHtml(href)}" style="color:#1a5">${escapeHtml(match[1])}</a>`
        : escapeHtml(match[1]);
    } else if (match[3]) {
      html += `<b>${escapeHtml(match[3])}</b>`;
    } else if (match[4]) {
      html += `<a href="https://t.me/alekseevich47" style="color:#1a5">${escapeHtml(match[4])}</a>`;
    } else if (match[5]) {
      html += `<a href="mailto:loomixx.dev@yandex.ru" style="color:#1a5">${escapeHtml(match[5])}</a>`;
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) html += escapeHtml(text.slice(last));
  return html;
}

function formatTextPlain(text: string): string {
  const lines = normalizeMarkdown(text).split("\n");
  const out: string[] = [];
  for (const line of lines) {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    out.push(bullet ? `• ${formatInlinePlain(bullet[1] ?? "")}` : formatInlinePlain(line));
  }
  return out.join("\n").trim();
}

function formatTextHtml(text: string, escapeHtml: (value: string) => string): string {
  const lines = normalizeMarkdown(text).split("\n");
  const chunks: string[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (!list.length) return;
    chunks.push(`<ul style="margin:4px 0 8px;padding-left:18px">${list.map((item) => `<li>${item}</li>`).join("")}</ul>`);
    list = [];
  };
  for (const line of lines) {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      list.push(formatInlineHtml(bullet[1] ?? "", escapeHtml));
      continue;
    }
    flushList();
    if (!line.trim()) {
      chunks.push("<br>");
      continue;
    }
    chunks.push(`<div>${formatInlineHtml(line, escapeHtml)}</div>`);
  }
  flushList();
  return chunks.join("");
}

export function formatChatPlain(text: string): string {
  return splitChat(text)
    .map((part) => (part.kind === "text" ? formatTextPlain(part.value) : part.widgets.map(widgetPlain).join("\n\n")))
    .filter(Boolean)
    .join("\n\n");
}

export function formatChatHtml(text: string, escapeHtml: (value: string) => string): string {
  return splitChat(text)
    .map((part) => (part.kind === "text" ? formatTextHtml(part.value, escapeHtml) : part.widgets.map((widget) => widgetHtml(widget, escapeHtml)).join("")))
    .filter(Boolean)
    .join("");
}
