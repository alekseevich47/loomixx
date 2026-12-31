import { formatChatHtml, formatChatPlain } from "./lead-chat-format";

const PAGE_TITLES: Record<string, string> = {
  "/": "Главная",
  "/services": "Услуги",
  "/services/sajt": "Сайты и лендинги",
  "/services/mini-app": "Мини-приложения для Telegram и MAX",
  "/services/android": "Приложения для Android",
  "/services/veb-prilozheniya": "Веб-приложения и CRM",
  "/services/ai-assistant": "AI-ассистенты и чат-боты",
  "/services/soprovozhdenie": "Сопровождение",
  "/kemerovo": "Разработка в Кемерово",
  "/projects": "Проекты",
  "/projects/tennis": "Теннисная секция — ритм школы",
  "/projects/estetic-smile": "Estetic Smile — сайт стоматологии",
  "/projects/notes": "Заметки — нужное рядом",
  "/projects/loomixx": "Loomixx — сайт студии",
  "/about": "Студия",
  "/contact": "Обсудить проект",
  "/podbor": "Подбор IT-решения",
  "/privacy": "Политика персональных данных",
  "/consent": "Согласие на обработку персональных данных",
  "/offer": "Публичная оферта",
  "/rassrochka": "Рассрочка от Т-Банка",
  "/404": "Страница не найдена",
};

const MAX_PAGES = 40;
const MAX_LINKS = 40;
const MAX_CHAT = 40;
const MAX_CHAT_TEXT = 4000;
const MAX_DWELL_MS = 30 * 60_000;

export type JourneyPage = { path: string; title: string; dwellMs: number };
export type JourneyLink = { href: string; title: string };
export type JourneyChat = { role: "user" | "assistant"; text: string };

export type LeadJourney = {
  pages: JourneyPage[];
  links: JourneyLink[];
  chat: JourneyChat[];
};

function clipText(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}

function clipChat(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, max);
}

function safePath(value: unknown): string {
  const raw = clipText(value, 200).split("?")[0]?.split("#")[0] ?? "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) return "";
  return raw.replace(/\/+$/, "") || "/";
}

function pageTitle(path: string): string {
  return PAGE_TITLES[path] ?? path;
}

function safeHref(value: unknown): string {
  const raw = clipText(value, 300);
  if (!raw) return "";
  const path = safePath(raw);
  if (path) return path;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    return `${url.origin}${url.pathname}`.slice(0, 300);
  } catch {
    return "";
  }
}

function formatDwell(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  if (min <= 0) return `${sec} с`;
  return `${min} мин ${sec} с`;
}

export function parseLeadJourney(body: unknown): LeadJourney {
  const raw = (body as Record<string, unknown> | undefined)?.journey;
  const empty: LeadJourney = { pages: [], links: [], chat: [] };
  if (!raw || typeof raw !== "object") return empty;
  const source = raw as Record<string, unknown>;

  const pages: JourneyPage[] = [];
  if (Array.isArray(source.pages)) {
    for (const item of source.pages) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const path = safePath(row.path);
      if (!path) continue;
      const dwellMs = typeof row.dwellMs === "number" && Number.isFinite(row.dwellMs)
        ? Math.max(0, Math.min(MAX_DWELL_MS, Math.round(row.dwellMs)))
        : 0;
      pages.push({ path, title: pageTitle(path), dwellMs });
      if (pages.length >= MAX_PAGES) break;
    }
  }

  const links: JourneyLink[] = [];
  if (Array.isArray(source.links)) {
    for (const item of source.links) {
      const href = typeof item === "string" ? safeHref(item) : safeHref((item as { href?: unknown } | null)?.href);
      if (!href) continue;
      const title = href.startsWith("/") ? pageTitle(href) : href;
      links.push({ href, title });
      if (links.length >= MAX_LINKS) break;
    }
  }

  const chat: JourneyChat[] = [];
  if (Array.isArray(source.chat)) {
    for (const item of source.chat) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      if (row.role !== "user" && row.role !== "assistant") continue;
      const text = clipChat(row.text, MAX_CHAT_TEXT);
      if (!text) continue;
      chat.push({ role: row.role, text });
      if (chat.length >= MAX_CHAT) break;
    }
  }

  return { pages, links, chat };
}

export function formatJourneyText(journey: LeadJourney): string {
  const lines: string[] = ["", "—— История визита ——"];
  if (!journey.pages.length && !journey.links.length && !journey.chat.length) {
    lines.push("Нет данных о переходах в этой сессии.");
    return lines.join("\n");
  }
  if (journey.pages.length) {
    lines.push("Страницы:");
    for (const page of journey.pages) {
      lines.push(`• ${page.title} (${page.path}) — ${formatDwell(page.dwellMs)}`);
    }
  }
  if (journey.links.length) {
    lines.push("Открытые ссылки:");
    for (const link of journey.links) {
      lines.push(link.title === link.href ? `• ${link.href}` : `• ${link.title} — ${link.href}`);
    }
  }
  if (journey.chat.length) {
    lines.push("Переписка с Люмиком:");
    for (const item of journey.chat) {
      lines.push("");
      lines.push(`${item.role === "user" ? "Клиент" : "Люмик"}:`);
      lines.push(formatChatPlain(item.text) || "—");
    }
  }
  return lines.join("\n");
}

export function formatJourneyHtml(journey: LeadJourney, escapeHtml: (value: string) => string): string {
  const blocks: string[] = [
    `<h3 style="font:16px Arial,sans-serif;margin:22px 0 8px">История визита</h3>`,
  ];
  if (!journey.pages.length && !journey.links.length && !journey.chat.length) {
    blocks.push(`<p style="font:14px/1.6 Arial,sans-serif">Нет данных о переходах в этой сессии.</p>`);
    return blocks.join("");
  }
  if (journey.pages.length) {
    blocks.push(`<p style="font:14px Arial,sans-serif;margin:10px 0 4px"><b>Страницы</b></p><ul style="font:14px/1.55 Arial,sans-serif">`);
    for (const page of journey.pages) {
      blocks.push(
        `<li>${escapeHtml(page.title)} <span style="color:#667">${escapeHtml(page.path)}</span> — ${escapeHtml(formatDwell(page.dwellMs))}</li>`,
      );
    }
    blocks.push(`</ul>`);
  }
  if (journey.links.length) {
    blocks.push(`<p style="font:14px Arial,sans-serif;margin:10px 0 4px"><b>Открытые ссылки</b></p><ul style="font:14px/1.55 Arial,sans-serif">`);
    for (const link of journey.links) {
      blocks.push(`<li>${escapeHtml(link.title)}${link.title === link.href ? "" : ` — ${escapeHtml(link.href)}`}</li>`);
    }
    blocks.push(`</ul>`);
  }
  if (journey.chat.length) {
    blocks.push(`<p style="font:14px Arial,sans-serif;margin:10px 0 4px"><b>Переписка с Люмиком</b></p>`);
    for (const item of journey.chat) {
      const who = item.role === "user" ? "Клиент" : "Люмик";
      const mine = item.role === "user";
      blocks.push(
        `<div style="margin:0 0 10px;padding:10px 12px;border-radius:12px;background:${mine ? "#eef4ff" : "#f4f1e9"}"><div style="font:12px Arial,sans-serif;color:#667;margin:0 0 4px"><b>${who}</b></div><div style="font:14px/1.55 Arial,sans-serif;color:#202633">${formatChatHtml(item.text, escapeHtml) || "—"}</div></div>`,
      );
    }
  }
  return blocks.join("");
}
