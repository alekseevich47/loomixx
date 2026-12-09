export const EMAIL = 'loomixx.dev@yandex.ru';
export const PHONE_DISPLAY = '+7-996-333-39-78';
export const PHONE_TEL = '+79963333978';
export const TELEGRAM = 'https://t.me/alekseevich47';
export const GITHUB = 'https://github.com/alekseevich47';
export const SITE = 'https://loomixx.ru';

export const SKILLS: { name: string; tip: string }[] = [
  { name: 'AI-coding', tip: 'Разработка в связке AI-инструментов: Cursor, ChatGPT, DeepSeek' },
  { name: 'Нейросети', tip: 'Генерация изображений, промпт-инжениринг, подключение ассистентов' },
  { name: 'Photoshop', tip: 'Ретушь, макеты, подготовка визуалов для продуктов' },
  { name: 'Продуктовое мышление', tip: 'От идеи и сценария до рабочего MVP' },
  { name: 'Word / Excel', tip: 'Документы, таблицы, быстрые расчёты и отчёты' },
  { name: 'HTML / CSS / JS', tip: 'Адаптивная вёрстка и клиентская логика' },
  { name: 'Деплой', tip: 'Docker, VPS, Nginx, домены, SSL и базовая безопасность' },
  { name: 'UX / интерфейсы', tip: 'Удобные пользовательские сценарии, микродетали, интуитивный интерфейс' },
  { name: 'Быстрое обучение', tip: 'Новый инструмент или стек — не барьер' },
  { name: 'Коммуникация', tip: 'Стрессоустойчив, коммуникабелен, открыт к новым идеям' },
];

export const HERO_PHRASES = [
  'вместе с AI',
  'от идеи до запуска',
  'для реальных задач',
  'на стыке технологий и идей',
  'превращая идеи в продукты',
] as const;

export const PROJECTS = [
  {
    id: 'loomixx',
    title: 'Loomixx',
    desc: 'Сайт студии',
    modalTitle: 'Loomixx — сайт студии',
    image: '/assets/project-loomixx.webp',
    href: SITE,
    body: 'Публичный сайт продуктовой студии: лендинг, портфолио, тёмная/светлая тема и встроенный AI-ассистент.',
    status: 'В продакшене (на доработке)',
  },
  {
    id: 'tennis',
    title: 'Tennis',
    desc: 'Мини-приложение',
    modalTitle: 'Tennis — мини-приложение',
    image: '/assets/project-tennis.webp',
    href: `${SITE}/projects/tennis`,
    body: 'Рабочий продукт для теннисной секции: запись, абонемент, лента, турнир и рейтинг в мессенджерах MAX и Telegram.',
    status: 'В продакшене (поддержка)',
  },
  {
    id: 'notes',
    title: 'Заметки — нужное рядом',
    desc: 'Приложение для заметок',
    modalTitle: 'Заметки — приложение на ОС Android',
    image: '/assets/project-notes.webp',
    href: 'https://www.rustore.ru/catalog/app/com.alekseevich47.notes',
    body: 'Нативное приложение с функцией записи голосовых заметок, транскрибация аудио и создание по ним текстовых записей. Ручное создание текстовых заметок с функционалом форматирования текста. В будущем подключение локального AI-агента для создания напоминаний, автоматического форматирования введенного голосом текста.',
    status: 'В продакшене (поддержка)',
  },
] as const;

export const EXPERIENCE = {
  company: 'Loomixx',
  role: 'Основатель и AI-разработчик (2025 — настоящее время)',
  date: '2025 — н.в.',
  paragraphs: [
    'В рамках студии Loomixx веду продукты от идеи до продакшена: проектирование, разработка интерфейсов и логики на AI-стеке, деплой и дальнейшее развитие.',
    'Ориентируюсь на пользе для бизнеса: не привязываюсь к одному стеку и быстро осваиваю любые инструменты под конкретную задачу.',
  ],
};
