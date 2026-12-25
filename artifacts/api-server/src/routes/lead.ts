import { Router, type IRouter, type Request } from "express";
import { logger } from "../lib/logger";
import { sendMail } from "../lib/mailer";
import { consumeRateLimit } from "../lib/rate-limit";
import {
  PODBOR_BUDGET_LABELS,
  PODBOR_GOAL_LABELS,
  PODBOR_PRODUCTS,
  PODBOR_SCALE_LABELS,
  isPodborProductId,
} from "../podbor/catalog";

const router: IRouter = Router();

const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GOAL_IDS = new Set(["launch", "update", "clients", "automate", "service", "other"]);

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() || req.ip || "unknown";
  }
  return req.ip || "unknown";
}

function field(body: unknown, key: string, max: number): string {
  const value = (body as Record<string, unknown> | undefined)?.[key];
  return typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseGoals(body: unknown): string[] {
  const raw = (body as Record<string, unknown> | undefined)?.goals;
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(",")
      : [];
  const goals: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!GOAL_IDS.has(id) || goals.includes(id)) continue;
    goals.push(id);
  }
  return goals.slice(0, 6);
}

function parseSuggestedGoals(body: unknown): string[] {
  const raw = (body as Record<string, unknown> | undefined)?.suggestedGoals;
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(/\n|;/)
      : [];
  const goals: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item !== "string") continue;
    const label = item.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    goals.push(label);
    if (goals.length >= 6) break;
  }
  return goals;
}

function buildPodborMessage(body: unknown): { kind: string; message: string } | { error: string } {
  const productId = field(body, "productId", 40);
  if (!isPodborProductId(productId)) {
    return { error: "Выберите решение из подбора." };
  }

  const businessName = field(body, "businessName", 120);
  const categoryTitle = field(body, "categoryTitle", 80);
  const customGoal = field(body, "customGoal", 200);
  const scale = field(body, "scale", 20);
  const budget = field(body, "budget", 20);
  const why = field(body, "why", 700);
  const goals = parseGoals(body);
  const suggestedGoals = parseSuggestedGoals(body);
  const wishes = field(body, "wishes", 500);
  const customBusiness = field(body, "customBusiness", 8) === "yes";

  if (!businessName || (!goals.length && !suggestedGoals.length) || !PODBOR_SCALE_LABELS[scale] || !PODBOR_BUDGET_LABELS[budget]) {
    return { error: "Заполните имя, контакт и описание задачи." };
  }

  const goalText = goals
    .map((id) => (id === "other" && customGoal ? customGoal : PODBOR_GOAL_LABELS[id] ?? id))
    .join("; ") || suggestedGoals.join("; ");

  const product = PODBOR_PRODUCTS[productId];
  const lines = [
    "Анкета подбора услуги",
    `Бизнес: ${businessName}${customBusiness ? " (свой вариант)" : ""}`,
    `Категория: ${categoryTitle || "—"}`,
    `Задачи: ${goalText}`,
    suggestedGoals.length ? `Доп. задачи: ${suggestedGoals.join("; ")}` : "",
    wishes ? `Пожелания: ${wishes}` : "",
    `Масштаб: ${PODBOR_SCALE_LABELS[scale]}`,
    `Бюджет: ${PODBOR_BUDGET_LABELS[budget]}`,
    `Выбранное решение: ${product.title}`,
    why ? `Почему это решение: ${why}` : "",
  ].filter(Boolean);

  return {
    kind: product.title,
    message: lines.join("\n").slice(0, 4000),
  };
}

router.post("/lead", async (req, res) => {
  // Honeypot: real visitors never see this field, bots fill it.
  if (field(req.body, "website", 200)) {
    res.json({ ok: true });
    return;
  }

  const limited = consumeRateLimit(`lead:${clientKey(req)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limited.ok) {
    res.status(429).json({
      message: "Слишком много заявок подряд. Попробуйте через несколько минут или напишите на loomixx.dev@yandex.ru.",
      code: "rate_limited",
    });
    return;
  }

  const name = field(req.body, "name", 100);
  const contact = field(req.body, "contact", 200);
  let kind = field(req.body, "kind", 80);
  let message = field(req.body, "message", 4000);
  const page = field(req.body, "page", 200);
  const consent = field(req.body, "consent", 10);
  const source = field(req.body, "source", 40);

  if (source === "podbor") {
    const built = buildPodborMessage(req.body);
    if ("error" in built) {
      res.status(400).json({ message: built.error, code: "invalid_body" });
      return;
    }
    kind = built.kind;
    message = built.message;
  }

  if (!name || !contact || !message) {
    res.status(400).json({ message: "Заполните имя, контакт и описание задачи.", code: "invalid_body" });
    return;
  }

  if (consent !== "yes") {
    res.status(400).json({
      message: "Нужно согласие на обработку персональных данных.",
      code: "consent_required",
    });
    return;
  }

  const fromLumik = source === "lumik";
  const fromPodbor = source === "podbor";
  const sourceLabel = fromPodbor ? "Подбор услуги" : fromLumik ? "Чат Люмика" : "Форма /contact";
  const rows: [string, string][] = [
    ["Имя", name],
    ["Контакт", contact],
    ["Направление", kind || "—"],
    ["Страница", page || "—"],
    ["Источник", sourceLabel],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${message}`;
  const html = `<table cellpadding="6" style="border-collapse:collapse;font:14px Arial,sans-serif">${rows
    .map(([k, v]) => `<tr><td style="color:#667"><b>${k}</b></td><td>${escapeHtml(v)}</td></tr>`)
    .join("")}</table><p style="font:14px/1.6 Arial,sans-serif;white-space:pre-wrap">${escapeHtml(message)}</p>`;

  const result = await sendMail({
    subject: fromPodbor
      ? `Подбор: ${name}${kind ? ` — ${kind}` : ""}`
      : fromLumik
        ? `Люмик: заявка от ${name}${kind ? ` — ${kind}` : ""}`
        : `Заявка с сайта: ${name}${kind ? ` — ${kind}` : ""}`,
    text,
    html,
    replyTo: EMAIL_RE.test(contact) ? contact : undefined,
  });

  if (!result.ok) {
    logger.warn({ reason: result.reason }, "lead not delivered");
    res.status(503).json({
      message: "Не удалось отправить заявку. Напишите, пожалуйста, на loomixx.dev@yandex.ru.",
      code: result.reason,
    });
    return;
  }

  res.json({ ok: true });
});

export default router;
