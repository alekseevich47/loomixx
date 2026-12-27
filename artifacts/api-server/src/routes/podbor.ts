import { Router, type IRouter, type Request } from "express";
import { AiPodborBody, AiPodborResponse } from "@workspace/api-zod";
import { consumeRateLimit } from "../lib/rate-limit";
import { rankPodborWithAi } from "../podbor/ai-rank";
import { type PodborMatchInput } from "../podbor/match";

const router: IRouter = Router();

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const SUGGESTED_GOAL_MAX = 80;
const SUGGESTED_GOALS_MAX = 6;
const WISHES_MAX = 500;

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

function clipSuggestedGoals(values: string[] | undefined): string[] {
  if (!values?.length) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const label = clip(value, SUGGESTED_GOAL_MAX);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(label);
    if (result.length >= SUGGESTED_GOALS_MAX) break;
  }
  return result;
}

router.post("/ai/podbor", async (req, res) => {
  const limited = consumeRateLimit(`podbor:${clientKey(req)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limited.ok) {
    res.status(429).json({
      message: "Слишком много запросов. Подождите немного и попробуйте снова.",
      code: "rate_limited",
    });
    return;
  }

  const parsed = AiPodborBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: "Некорректные ответы анкеты.",
      code: "invalid_body",
    });
    return;
  }

  const answers: PodborMatchInput = {
    businessName: clip(parsed.data.businessName, 120),
    categoryId: parsed.data.categoryId ? clip(parsed.data.categoryId, 40) : null,
    categoryTitle: parsed.data.categoryTitle ? clip(parsed.data.categoryTitle, 80) : "",
    customBusiness: parsed.data.customBusiness,
    goals: parsed.data.goals,
    customGoal: parsed.data.customGoal ? clip(parsed.data.customGoal, 200) : "",
    suggestedGoals: clipSuggestedGoals(parsed.data.suggestedGoals),
    wishes: parsed.data.wishes ? clip(parsed.data.wishes, WISHES_MAX) : "",
    scale: parsed.data.scale,
    budget: parsed.data.budget,
  };

  if (!answers.businessName || (!answers.goals.length && !answers.suggestedGoals?.length)) {
    res.status(400).json({
      message: "Некорректные ответы анкеты.",
      code: "invalid_body",
    });
    return;
  }

  const ranked = await rankPodborWithAi(answers);

  const data = AiPodborResponse.parse({
    items: ranked.items.map((item) => ({
      productId: item.productId,
      why: item.why,
      details: item.details,
      score: item.score,
    })),
    source: ranked.source,
  });
  res.json(data);
});

export default router;
