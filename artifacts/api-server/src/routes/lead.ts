import { Router, type IRouter, type Request } from "express";
import { logger } from "../lib/logger";
import { sendMail } from "../lib/mailer";
import { consumeRateLimit } from "../lib/rate-limit";

const router: IRouter = Router();

const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() || req.ip || "unknown";
  }
  return req.ip || "unknown";
}

function field(body: unknown, key: string, max: number): string {
  const value = (body as Record<string, unknown> | undefined)?.[key];
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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
  const kind = field(req.body, "kind", 80);
  const message = field(req.body, "message", 4000);
  const page = field(req.body, "page", 200);
  const consent = field(req.body, "consent", 10);
  const source = field(req.body, "source", 40);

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
  const rows: [string, string][] = [
    ["Имя", name],
    ["Контакт", contact],
    ["Направление", kind || "—"],
    ["Страница", page || "—"],
    ["Источник", fromLumik ? "Чат Люмика" : "Форма /contact"],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${message}`;
  const html = `<table cellpadding="6" style="border-collapse:collapse;font:14px Arial,sans-serif">${rows
    .map(([k, v]) => `<tr><td style="color:#667"><b>${k}</b></td><td>${escapeHtml(v)}</td></tr>`)
    .join("")}</table><p style="font:14px/1.6 Arial,sans-serif;white-space:pre-wrap">${escapeHtml(message)}</p>`;

  const result = await sendMail({
    subject: fromLumik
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
