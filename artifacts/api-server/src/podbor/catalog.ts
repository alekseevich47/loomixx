export const PODBOR_PRODUCT_IDS = [
  "landing",
  "corporate",
  "shop",
  "mini-app",
  "android",
  "web-crm",
  "ai-bot",
  "support",
] as const;

export type PodborProductId = (typeof PODBOR_PRODUCT_IDS)[number];

export type PodborProduct = {
  id: PodborProductId;
  title: string;
  minPrice: number;
};

export const PODBOR_PRODUCTS: Record<PodborProductId, PodborProduct> = {
  landing: { id: "landing", title: "Лендинг", minPrice: 15_000 },
  corporate: { id: "corporate", title: "Корпоративный сайт", minPrice: 35_000 },
  shop: { id: "shop", title: "Интернет-магазин", minPrice: 30_000 },
  "mini-app": { id: "mini-app", title: "Мини-приложение", minPrice: 40_000 },
  android: { id: "android", title: "Android-приложение", minPrice: 50_000 },
  "web-crm": { id: "web-crm", title: "Веб-приложение и CRM", minPrice: 50_000 },
  "ai-bot": { id: "ai-bot", title: "AI-ассистент и чат-бот", minPrice: 25_000 },
  support: { id: "support", title: "Сопровождение", minPrice: 5_000 },
};

export function isPodborProductId(value: string): value is PodborProductId {
  return (PODBOR_PRODUCT_IDS as readonly string[]).includes(value);
}

export const PODBOR_GOAL_LABELS: Record<string, string> = {
  launch: "Запустить IT-решение с нуля",
  update: "Обновить текущее IT-решение",
  clients: "Привлекать больше клиентов",
  automate: "Автоматизировать рутину и процессы",
  service: "Улучшить сервис для клиентов",
  other: "Другое",
};

export const PODBOR_SCALE_LABELS: Record<string, string> = {
  solo: "Одиночка (работаю один)",
  small: "Малый бизнес (до 10 сотрудников)",
  medium: "Средний бизнес (10–100 сотрудников)",
  large: "Крупный бизнес (от 100 сотрудников)",
};

export const PODBOR_BUDGET_LABELS: Record<string, string> = {
  under30: "До 30 000 ₽",
  "30to50": "30 000 – 50 000 ₽",
  "50to100": "50 000 – 100 000 ₽",
  over100: "От 100 000 ₽",
};

export const PODBOR_BUDGET_CEILING: Record<string, number> = {
  under30: 30_000,
  "30to50": 50_000,
  "50to100": 100_000,
  over100: Number.POSITIVE_INFINITY,
};
