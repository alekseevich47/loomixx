import { PODBOR_PRODUCTS, PODBOR_PRODUCT_IDS, type PodborProductId } from './podbor-catalog';
import { normalizePodborQuery } from './podbor-businesses';
import {
  PODBOR_BUDGETS,
  type PodborAnswers,
  type PodborBudgetId,
  type PodborGoalId,
  type PodborRecommendation,
  type PodborScaleId,
} from './podbor-types';

type ScoreMap = Record<PodborProductId, number>;

const CATEGORY_WEIGHTS: Record<string, Partial<ScoreMap>> = {
  trade: { shop: 10, landing: 5, 'mini-app': 6, corporate: 4, 'ai-bot': 3 },
  horeca: { 'mini-app': 10, landing: 6, shop: 4, 'ai-bot': 4, corporate: 3 },
  services: { landing: 8, 'mini-app': 7, corporate: 5, 'ai-bot': 4, 'web-crm': 3 },
  health: { 'mini-app': 8, landing: 7, corporate: 6, 'ai-bot': 4, 'web-crm': 3 },
  education: { 'mini-app': 8, landing: 7, 'web-crm': 5, corporate: 4, 'ai-bot': 3 },
  production: { shop: 8, 'web-crm': 7, corporate: 6, landing: 3 },
  construction: { landing: 7, corporate: 7, 'web-crm': 4, shop: 3 },
  logistics: { android: 8, 'web-crm': 7, landing: 4, 'ai-bot': 3 },
  events: { landing: 8, 'mini-app': 6, corporate: 4, 'ai-bot': 3 },
  b2b: { corporate: 8, 'web-crm': 8, landing: 5, 'ai-bot': 4 },
  beauty: { 'mini-app': 10, landing: 7, 'ai-bot': 4, corporate: 3 },
};

const GOAL_WEIGHTS: Record<PodborGoalId, Partial<ScoreMap>> = {
  launch: { landing: 5, corporate: 3, 'mini-app': 3, shop: 2, support: -10 },
  update: { support: 7, corporate: 2, landing: 1, 'web-crm': 2 },
  clients: { landing: 5, shop: 4, 'mini-app': 4, support: 2, corporate: 2 },
  automate: { 'web-crm': 7, 'ai-bot': 5, android: 3, 'mini-app': 2 },
  service: { 'mini-app': 6, 'ai-bot': 4, 'web-crm': 3, android: 2 },
  other: { landing: 1, 'mini-app': 1, corporate: 1 },
};

const SCALE_WEIGHTS: Record<PodborScaleId, Partial<ScoreMap>> = {
  solo: { landing: 4, 'ai-bot': 2, 'mini-app': 2, 'web-crm': -3, android: -3, corporate: -1 },
  small: { 'mini-app': 3, shop: 2, landing: 1, corporate: 1 },
  medium: { corporate: 3, 'web-crm': 3, shop: 2, android: 2 },
  large: { 'web-crm': 5, android: 3, corporate: 3, 'ai-bot': 2 },
};

const KEYWORD_RULES: Array<{ re: RegExp; boost: Partial<ScoreMap> }> = [
  { re: /магазин|бутик|витрин|каталог|опт|селлер|маркетплейс/, boost: { shop: 6, landing: 1 } },
  { re: /кафе|ресторан|кофе|пекар|доставк еды|суши|пицц|общепит|столов/, boost: { 'mini-app': 6, landing: 2 } },
  { re: /салон|барбер|маникюр|spa|спа|косметолог|брови/, boost: { 'mini-app': 6, landing: 2 } },
  { re: /клиник|стомат|медцентр|врач|запись к/, boost: { 'mini-app': 5, landing: 3, corporate: 2 } },
  { re: /школ|курс|репетитор|обучен|секци|детск сад/, boost: { 'mini-app': 5, landing: 3 } },
  { re: /логист|курьер|такси|перевоз|водител|склад/, boost: { android: 5, 'web-crm': 4 } },
  { re: /crm|учет|учёт|кабинет|заявк сотрудник/, boost: { 'web-crm': 6 } },
  { re: /бот|ассистент|чат|нейросет|автоответ/, boost: { 'ai-bot': 6 } },
  { re: /приложен|android|рустор|rustore/, boost: { android: 6, 'mini-app': 2 } },
  { re: /сайт|лендинг|визитк/, boost: { landing: 4, corporate: 2 } },
  { re: /seo|продвижен|сопровожд|поддержк сервер/, boost: { support: 5 } },
];

function emptyScores(): ScoreMap {
  return {
    landing: 0,
    corporate: 0,
    shop: 0,
    'mini-app': 0,
    android: 0,
    'web-crm': 0,
    'ai-bot': 0,
    support: 0,
  };
}

function addWeights(scores: ScoreMap, weights: Partial<ScoreMap> | undefined) {
  if (!weights) return;
  for (const id of PODBOR_PRODUCT_IDS) {
    scores[id] += weights[id] ?? 0;
  }
}

function budgetCeiling(id: PodborBudgetId | null): number {
  return PODBOR_BUDGETS.find((item) => item.id === id)?.ceiling ?? Number.POSITIVE_INFINITY;
}

function allowedByBudget(productId: PodborProductId, ceiling: number): boolean {
  return PODBOR_PRODUCTS[productId].minPrice <= ceiling;
}

function buildWhy(productId: PodborProductId, answers: PodborAnswers): string {
  const business = answers.businessName.trim() || 'вашего бизнеса';
  const goals = answers.goals;
  const product = PODBOR_PRODUCTS[productId];

  if (productId === 'mini-app') {
    return `Для «${business}» мини-приложение в Telegram и MAX закрывает запись, заказы и повторные визиты без установки отдельного приложения.`;
  }
  if (productId === 'shop') {
    return `«${business}» продаёт товары или позиции из каталога — интернет-магазин собирает витрину, поиск и оформление заказа в одном месте.`;
  }
  if (productId === 'landing') {
    return `Лендинг быстро запускает понятное предложение для «${business}» и собирает заявки, пока бюджет и объём работ остаются компактными.`;
  }
  if (productId === 'corporate') {
    return `Корпоративный сайт показывает услуги, цены и доверие к «${business}» — это устойчивее одной посадочной страницы.`;
  }
  if (productId === 'web-crm') {
    return `При выбранных задачах «${business}» выигрывает от кабинета или CRM: меньше ручной сверки, статусы и процессы внутри команды.`;
  }
  if (productId === 'android') {
    return `Android-приложение уместно, если сотрудникам или клиентам «${business}» нужен постоянный мобильный инструмент в RuStore или отдельным APK.`;
  }
  if (productId === 'ai-bot') {
    return `AI-ассистент или чат-бот снимает типовые вопросы и первичную запись для «${business}», менеджеры остаются на сложных диалогах.`;
  }
  if (goals.includes('update') || goals.includes('clients')) {
    return `Если продукт уже запущен, сопровождение держит сайт или сервис «${business}» доступным и помогает расти в поиске.`;
  }
  return `${product.title} подходит под текущие ответы анкеты и бюджет.`;
}

function buildDetails(productId: PodborProductId, answers: PodborAnswers): string {
  const business = answers.businessName.trim() || 'вашего бизнеса';
  if (productId === 'landing') {
    return `Лендинг для «${business}» собирает одно понятное предложение: сильный первый экран, блоки выгод, ответы на частые вопросы и форма заявки. Посетитель сразу понимает, что вы предлагаете, и оставляет контакт без блуждания по разделам. Страница адаптируется под телефон, быстро открывается и готова к рекламе и поиску. Это рабочий инструмент заявок, а не визитка ради визитки.`;
  }
  if (productId === 'corporate') {
    return `Корпоративный сайт «${business}» закрывает несколько сценариев сразу: услуги и цены, кейсы, команда, отзывы и контакты. Клиент может сравнить направления, проверить доверие и связаться удобным способом. Разделы собираются так, чтобы менеджеру было проще обновлять тексты и акции. Сайт выглядит устойчиво для партнёров и новых заказчиков, а не как одна рекламная страница.`;
  }
  if (productId === 'shop') {
    return `Интернет-магазин для «${business}» показывает каталог с карточками, фильтрами и поиском, чтобы позицию находили без переписки. Корзина и оформление заказа собирают состав, контакты и способ получения в одном сценарии. При необходимости добавляются статусы заказа и уведомления. Витрина снимает хаос в чатах и помогает продавать без постоянного ручного уточнения наличия.`;
  }
  if (productId === 'mini-app') {
    return `Мини-приложение для «${business}» работает внутри Telegram и MAX: клиент записывается, выбирает услугу или товар и получает напоминание, не устанавливая отдельное приложение. Внутри — каталог, слоты записи или заказ, кабинет и уведомления. Администратор видит заявки и статусы без таблиц в мессенджере. Канал остаётся привычным, а повторный визит занимает пару касаний.`;
  }
  if (productId === 'android') {
    return `Android-приложение для «${business}» даёт постоянный мобильный инструмент сотрудникам или клиентам: вход, рабочие экраны, уведомления и сценарии, которые неудобно держать только в браузере. Сборка готовится для RuStore или отдельным APK. Интерфейс заточен под телефон: крупные действия, офлайн-устойчивые шаги там, где это нужно, и понятная навигация. Это имеет смысл, когда приложением пользуются регулярно, а не раз в месяц.`;
  }
  if (productId === 'web-crm') {
    return `Веб-приложение или CRM для «${business}» собирает клиентов, статусы, документы и задачи команды в одном кабинете. Роли разделяют доступ: менеджер видит свои сделки, руководитель — воронку и нагрузку. Уведомления и оплаты убирают ручную сверку таблиц. Система повторяет ваши процессы, а не заставляет подстраиваться под чужой шаблон.`;
  }
  if (productId === 'ai-bot') {
    return `AI-ассистент для «${business}» отвечает на типовые вопросы, помогает выбрать услугу и квалифицирует заявку до передачи человеку. Бот работает на сайте или в мессенджере, держит единый тон и не выдумывает цены вне каталога. Сложные случаи уходят менеджеру вместе с контекстом диалога. Команда тратит время на живые переговоры, а не на повторяющиеся уточнения.`;
  }
  return `Сопровождение для «${business}» держит уже запущенный сайт или сервис доступным: мониторинг, обновления, резервные копии и рабочие правки. Отдельно можно вести SEO — чтобы продукт находили в поиске, а не только по прямой ссылке. Изменения делаются аккуратно, без остановки текущих заявок. Это режим развития готового решения, а не сборка с нуля.`;
}

export function matchPodbor(answers: PodborAnswers): PodborRecommendation[] {
  const scores = emptyScores();
  const ceiling = budgetCeiling(answers.budget);
  const text = normalizePodborQuery(
    [answers.businessName, answers.categoryTitle, answers.customGoal, ...(answers.suggestedGoals ?? []), answers.wishes ?? ''].join(' '),
  );

  addWeights(scores, CATEGORY_WEIGHTS[answers.categoryId ?? ''] ?? { landing: 5, 'mini-app': 5, corporate: 4 });
  for (const goal of answers.goals) addWeights(scores, GOAL_WEIGHTS[goal]);
  if (answers.scale) addWeights(scores, SCALE_WEIGHTS[answers.scale]);

  for (const rule of KEYWORD_RULES) {
    if (rule.re.test(text)) addWeights(scores, rule.boost);
  }

  if (answers.goals.includes('launch') && (answers.scale === 'solo' || answers.budget === 'under30')) {
    scores.landing += 3;
    scores.support -= 4;
  }
  if (answers.goals.includes('update') && !answers.goals.includes('launch')) {
    scores.support += 3;
  }
  if (answers.goals.includes('launch')) {
    scores.support = Math.min(scores.support, 2);
  }

  const ranked = PODBOR_PRODUCT_IDS
    .filter((id) => allowedByBudget(id, ceiling))
    .map((id) => ({
      productId: id,
      score: scores[id],
      why: buildWhy(id, answers),
      details: buildDetails(id, answers),
    }))
    .sort((a, b) => b.score - a.score || PODBOR_PRODUCTS[a.productId].minPrice - PODBOR_PRODUCTS[b.productId].minPrice);

  const positive = ranked.filter((item) => item.score > 0);
  const picked = (positive.length >= 3 ? positive : ranked).slice(0, 4);

  if (answers.goals.includes('launch') && picked[0]?.productId === 'support') {
    const swap = picked.findIndex((item) => item.productId !== 'support');
    if (swap > 0) {
      const [support] = picked.splice(0, 1);
      picked.splice(swap, 0, support);
    }
  }

  return picked;
}

export function fallbackWhy(productId: string, answers: PodborAnswers): string {
  if (productId in PODBOR_PRODUCTS) {
    return buildWhy(productId as PodborProductId, answers);
  }
  return 'Это решение ближе всего к ответам анкеты.';
}

export function fallbackDetails(productId: string, answers: PodborAnswers): string {
  if (productId in PODBOR_PRODUCTS) {
    return buildDetails(productId as PodborProductId, answers);
  }
  return 'В решении будут экраны и сценарии под вашу задачу: понятный путь клиента и рабочие инструменты для команды.';
}
