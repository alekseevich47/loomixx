import { Router, type IRouter, type Request } from "express";
import { AiChatBody, AiChatResponse } from "@workspace/api-zod";
import { AI_FALLBACK_ANSWER } from "../ai/knowledge";
import { askDeepseek } from "../lib/deepseek";
import { logger } from "../lib/logger";
import { consumeRateLimit } from "../lib/rate-limit";

const router: IRouter = Router();

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
const HISTORY_MAX = 20;
const HISTORY_TEXT_MAX = 4000;
const HISTORY_TOTAL_MAX = 24_000;

function clipTurn(value: string, max: number): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ").trim().slice(0, max);
}

function sanitizeChatHistory(
  raw: Array<{ role: "user" | "assistant"; text: string }> | undefined,
  question: string,
): Array<{ role: "user" | "assistant"; text: string }> {
  if (!raw?.length) return [];
  const turns: Array<{ role: "user" | "assistant"; text: string }> = [];
  for (const item of raw) {
    if (item.role !== "user" && item.role !== "assistant") continue;
    const text = clipTurn(item.text, HISTORY_TEXT_MAX);
    if (!text) continue;
    turns.push({ role: item.role, text });
  }
  const last = turns.at(-1);
  if (last?.role === "user" && last.text === clipTurn(question, HISTORY_TEXT_MAX)) turns.pop();
  const clipped = turns.slice(-HISTORY_MAX);
  let total = 0;
  const kept: typeof clipped = [];
  for (let i = clipped.length - 1; i >= 0; i -= 1) {
    const turn = clipped[i]!;
    if (total + turn.text.length > HISTORY_TOTAL_MAX) break;
    kept.push(turn);
    total += turn.text.length;
  }
  return kept.reverse();
}

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() || req.ip || "unknown";
  }
  return req.ip || "unknown";
}

router.post("/ai/chat", async (req, res) => {
  const limited = consumeRateLimit(`ai:${clientKey(req)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limited.ok) {
    res.status(429).json({
      message: "Слишком много запросов. Подождите немного и попробуйте снова.",
      code: "rate_limited",
    });
    return;
  }

  const parsed = AiChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: "Некорректный запрос. Проверьте текст вопроса.",
      code: "invalid_body",
    });
    return;
  }

  const { question, path } = parsed.data;
  const history = sanitizeChatHistory(parsed.data.history, question);
  const result = await askDeepseek({ question, path, history });

  if (result.ok) {
    const data = AiChatResponse.parse({
      answer: result.answer,
      source: "deepseek",
    });
    res.json(data);
    return;
  }

  logger.info({ reason: result.reason }, "AI chat using fallback");

  // Missing key: soft fallback so local/demo works without DeepSeek.
  if (result.reason === "missing_key") {
    const data = AiChatResponse.parse({
      answer: AI_FALLBACK_ANSWER,
      source: "fallback",
    });
    res.json(data);
    return;
  }

  res.status(503).json({
    message: AI_FALLBACK_ANSWER,
    code: result.reason,
  });
});

export default router;
