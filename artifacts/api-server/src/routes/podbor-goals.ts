import { Router, type IRouter, type Request } from "express";
import { AiPodborGoalsBody, AiPodborGoalsResponse } from "@workspace/api-zod";
import { consumeRateLimit } from "../lib/rate-limit";
import { suggestPodborGoals } from "../podbor/ai-goals";

const router: IRouter = Router();

const RATE_LIMIT = 12;
const RATE_WINDOW_MS = 60_000;

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() || req.ip || "unknown";
  }
  return req.ip || "unknown";
}

function clip(value: string, max: number): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

router.post("/ai/podbor-goals", async (req, res) => {
  const limited = consumeRateLimit(`podbor-goals:${clientKey(req)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limited.ok) {
    res.status(429).json({
      message: "Слишком много запросов. Подождите немного и попробуйте снова.",
      code: "rate_limited",
    });
    return;
  }

  const parsed = AiPodborGoalsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: "Некорректные данные бизнеса.",
      code: "invalid_body",
    });
    return;
  }

  const businessName = clip(parsed.data.businessName, 120);
  if (!businessName) {
    res.status(400).json({
      message: "Некорректные данные бизнеса.",
      code: "invalid_body",
    });
    return;
  }

  const ranked = await suggestPodborGoals({
    businessName,
    categoryId: parsed.data.categoryId ? clip(parsed.data.categoryId, 40) : null,
    categoryTitle: parsed.data.categoryTitle ? clip(parsed.data.categoryTitle, 80) : "",
    customBusiness: Boolean(parsed.data.customBusiness),
  });

  const data = AiPodborGoalsResponse.parse({
    suggestedGoals: ranked.suggestedGoals,
    source: ranked.source,
  });
  res.json(data);
});

export default router;
