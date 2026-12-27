import type { PodborProductId } from '@/lib/podbor-catalog';

export type PodborStoryImage = {
  src: string;
  alt: string;
};

export type PodborStorySection = {
  title: string;
  text: string;
  images: PodborStoryImage[];
};

/** Локальные иллюстрации превью: Unsplash License, без внешних запросов в рантайме. */
export const PODBOR_STORIES: Record<PodborProductId, PodborStorySection[]> = {
  landing: [
    {
      title: 'Интерфейс',
      text: 'Первый экран держит оффер и кнопку заявки. Ниже — коротко о выгоде, доказательства и повторный призыв оставить контакт.',
      images: [
        { src: 'assets/podbor/landing-desk.webp', alt: 'Макет посадочной страницы на экране' },
        { src: 'assets/podbor/landing-ui.webp', alt: 'Работа над структурой лендинга за ноутбуком' },
      ],
    },
    {
      title: 'С телефона',
      text: 'Большая часть заявок приходит с телефона: крупные кнопки, короткая форма и быстрая загрузка без лишних блоков.',
      images: [{ src: 'assets/podbor/landing-mobile.webp', alt: 'Просмотр сайта на смартфоне' }],
    },
  ],
  corporate: [
    {
      title: 'Интерфейс',
      text: 'Несколько разделов вместо одной страницы: услуги, цены, кейсы и контакты. Клиент сам собирает картину компании.',
      images: [
        { src: 'assets/podbor/corporate-ui.webp', alt: 'Корпоративный сайт на ноутбуке' },
      ],
    },
    {
      title: 'Доверие',
      text: 'Команда, отзывы и понятные условия помогают принять решение без долгой переписки с менеджером.',
      images: [{ src: 'assets/podbor/corporate-team.webp', alt: 'Команда обсуждает проект за общим столом' }],
    },
  ],
  shop: [
    {
      title: 'Интерфейс',
      text: 'Каталог, карточка позиции и фильтры — чтобы товар находили сами, без уточнений в чате.',
      images: [
        { src: 'assets/podbor/shop-store.webp', alt: 'Витрина товаров в торговом зале' },
        { src: 'assets/podbor/shop-phone.webp', alt: 'Покупатель выбирает товары на смартфоне' },
      ],
    },
    {
      title: 'Заказ',
      text: 'Корзина и оформление собирают состав, контакты и способ получения. Меньше ручных сверок после заявки.',
      images: [{ src: 'assets/podbor/shop-pay.webp', alt: 'Оплата покупки картой' }],
    },
  ],
  'mini-app': [
    {
      title: 'Интерфейс',
      text: 'Запись, каталог и кабинет открываются внутри Telegram и MAX — клиенту не нужно ставить отдельное приложение.',
      images: [
        { src: 'assets/podbor/mini-chat.webp', alt: 'Смартфон с перепиской в мессенджере' },
        { src: 'assets/podbor/mini-hand.webp', alt: 'Смартфон в руке' },
      ],
    },
    {
      title: 'Для клиента',
      text: 'Повторный визит занимает пару касаний: выбрать услугу, время и получить напоминание.',
      images: [{ src: 'assets/podbor/mini-phone.webp', alt: 'Мобильный сценарий записи на телефоне' }],
    },
  ],
  android: [
    {
      title: 'Интерфейс',
      text: 'Экраны заточены под телефон: вход, рабочие действия и уведомления без лишней навигации.',
      images: [
        { src: 'assets/podbor/android-phone.webp', alt: 'Смартфон Android в руке' },
        { src: 'assets/podbor/android-apps.webp', alt: 'Мобильное приложение на экране телефона' },
      ],
    },
    {
      title: 'В работе',
      text: 'Приложение имеет смысл, когда им пользуются регулярно: смена, выезд, кабинет клиента или внутренний инструмент.',
      images: [{ src: 'assets/podbor/android-apps.webp', alt: 'Рабочий экран мобильного приложения' }],
    },
  ],
  'web-crm': [
    {
      title: 'Интерфейс',
      text: 'Кабинет показывает клиентов, статусы и задачи. Руководитель видит воронку, менеджер — свои сделки.',
      images: [
        { src: 'assets/podbor/crm-dash.webp', alt: 'Дашборд с графиками и показателями' },
        { src: 'assets/podbor/crm-laptop.webp', alt: 'Аналитика на экране ноутбука' },
      ],
    },
    {
      title: 'Процессы',
      text: 'Роли, уведомления и документы убирают сверку таблиц. Система повторяет ваш порядок работы.',
      images: [{ src: 'assets/podbor/crm-laptop.webp', alt: 'Рабочий кабинет на ноутбуке' }],
    },
  ],
  'ai-bot': [
    {
      title: 'Интерфейс',
      text: 'Диалог на сайте или в мессенджере: типовые ответы, уточнение задачи и передача сложного случая человеку.',
      images: [
        { src: 'assets/podbor/ai-work.webp', alt: 'Работа с AI-интерфейсом на экране' },
        { src: 'assets/podbor/ai-chat.webp', alt: 'Цифровой ассистент в диалоге' },
      ],
    },
    {
      title: 'Для команды',
      text: 'Менеджер получает уже собранный контекст, а не поток одинаковых вопросов с нуля.',
      images: [{ src: 'assets/podbor/ai-chat.webp', alt: 'Ассистент помогает разобрать обращение' }],
    },
  ],
  support: [
    {
      title: 'Инфраструктура',
      text: 'Следим за доступностью, обновлениями и копиями, чтобы текущие заявки не останавливались из-за сбоя.',
      images: [{ src: 'assets/podbor/support-servers.webp', alt: 'Серверная инфраструктура' }],
    },
    {
      title: 'Развитие',
      text: 'Рабочие правки и SEO помогают продукту оставаться актуальным и находиться в поиске.',
      images: [{ src: 'assets/podbor/support-monitor.webp', alt: 'Мониторинг и доработка сайта на экране' }],
    },
  ],
};
