import { PRICES } from '@/landings';

export const PODBOR_PRODUCT_IDS = [
  'landing',
  'corporate',
  'shop',
  'mini-app',
  'android',
  'web-crm',
  'ai-bot',
  'support',
] as const;

export type PodborProductId = (typeof PODBOR_PRODUCT_IDS)[number];

export type PodborProduct = {
  id: PodborProductId;
  title: string;
  short: string;
  description: string;
  price: string;
  term: string;
  href: string;
  image: string;
  imageAlt: string;
  minPrice: number;
};

export const PODBOR_PRODUCTS: Record<PodborProductId, PodborProduct> = {
  landing: {
    id: 'landing',
    title: 'Лендинг',
    short: 'Одна страница под заявки и понятное предложение.',
    description:
      'Одностраничный сайт под услугу, продукт или акцию: сильный первый экран, ясная структура и форма заявки. Подходит, когда нужно быстро выйти в интернет и начать получать обращения.',
    price: PRICES.landing,
    term: '1–2 недели',
    href: '/services/sajt',
    image: 'assets/sajt/landing.webp',
    imageAlt: 'Макет лендинга на ноутбуке',
    minPrice: 15_000,
  },
  corporate: {
    id: 'corporate',
    title: 'Корпоративный сайт',
    short: 'Сайт компании: услуги, цены, команда и контакты.',
    description:
      'Многостраничный сайт для компании или специалиста: услуги, кейсы, отзывы, цены и контакты. Нужен, когда важно выглядеть надёжно и закрывать несколько сценариев клиента, а не одну акцию.',
    price: PRICES.corporate,
    term: '2–3 недели',
    href: '/services/sajt',
    image: 'assets/sajt/corporate.webp',
    imageAlt: 'Макет корпоративного сайта',
    minPrice: 35_000,
  },
  shop: {
    id: 'shop',
    title: 'Интернет-магазин',
    short: 'Каталог, корзина и оформление заказа.',
    description:
      'Каталог товаров или услуг с фильтрами, поиском по прайсу и оформлением заказа. Удобен рознице, опту и производству, которым нужны витрина и заявки без хаоса в переписке.',
    price: PRICES.shop,
    term: '2–4 недели',
    href: '/services/sajt',
    image: 'assets/sajt/shop.webp',
    imageAlt: 'Макет интернет-магазина',
    minPrice: 30_000,
  },
  'mini-app': {
    id: 'mini-app',
    title: 'Мини-приложение',
    short: 'Запись, заказы и кабинет прямо в Telegram и MAX.',
    description:
      'Мини-приложение для Telegram и MAX: запись, заказы, абонементы, каталог и уведомления без установки из магазина приложений. Клиент остаётся в привычном мессенджере.',
    price: PRICES.miniApp,
    term: '2–4 недели',
    href: '/services/mini-app',
    image: 'assets/services/mini-app.webp',
    imageAlt: 'Смартфон с мини-приложением в мессенджере',
    minPrice: 40_000,
  },
  android: {
    id: 'android',
    title: 'Android-приложение',
    short: 'Нативное приложение для RuStore или отдельный APK.',
    description:
      'Нативное Android-приложение на Kotlin: публикация в RuStore или отдельный APK. Имеет смысл, когда сотрудникам или клиентам нужен постоянный мобильный инструмент, а не только сайт.',
    price: PRICES.android,
    term: '2–4 недели',
    href: '/services/android',
    image: 'assets/services/android.webp',
    imageAlt: 'Смартфон с Android-приложением',
    minPrice: 50_000,
  },
  'web-crm': {
    id: 'web-crm',
    title: 'Веб-приложение и CRM',
    short: 'Кабинеты, учёт клиентов и процессы внутри команды.',
    description:
      'Личный кабинет, CRM или внутренний сервис под ваши процессы: роли, статусы, документы, оплаты и уведомления. Убирает таблицы и ручную сверку, когда бизнес уже не помещается в мессенджер.',
    price: PRICES.crm,
    term: '2–4 недели',
    href: '/services/veb-prilozheniya',
    image: 'assets/services/crm.webp',
    imageAlt: 'Ноутбук с интерфейсом CRM',
    minPrice: 50_000,
  },
  'ai-bot': {
    id: 'ai-bot',
    title: 'AI-ассистент и чат-бот',
    short: 'Ответы клиентам и разгрузка входящих обращений.',
    description:
      'Чат-бот или AI-ассистент для сайта и мессенджеров: типовые вопросы, запись, квалификация заявок и передача сложных случаев человеку. Быстрый способ снять рутину с менеджеров.',
    price: PRICES.bot,
    term: 'от 1 недели',
    href: '/services/ai-assistant',
    image: 'assets/services/ai.webp',
    imageAlt: 'Иллюстрация AI-ассистента',
    minPrice: 25_000,
  },
  support: {
    id: 'support',
    title: 'Сопровождение',
    short: 'Поддержка серверов и SEO уже работающего продукта.',
    description:
      'Поддержка после запуска: доступность, обновления, резервные копии, рабочие правки и SEO-продвижение. Подходит, если продукт уже есть и его нужно стабильно развивать, а не собирать с нуля.',
    price: PRICES.seo,
    term: 'по договорённости',
    href: '/services/soprovozhdenie',
    image: 'assets/services/support.webp',
    imageAlt: 'Иллюстрация сопровождения и серверов',
    minPrice: 5_000,
  },
};

export function isPodborProductId(value: string): value is PodborProductId {
  return (PODBOR_PRODUCT_IDS as readonly string[]).includes(value);
}

export function getPodborProduct(id: string): PodborProduct | null {
  return isPodborProductId(id) ? PODBOR_PRODUCTS[id] : null;
}
