export const SITE_URL = 'https://loomixx.ru';
export const SITE_NAME = 'Loomixx';
export const OG_IMAGE = `${SITE_URL}/og-image.png`;

import { LANDINGS } from './landings';
import { LEGAL, LEGAL_DOCS } from './legal';

export type RouteMeta = {
  path: string;
  title: string;
  description: string;
  /** Дополнительная микроразметка страницы (пишется в prerender) */
  jsonLd?: object[];
};

export type ProjectMetaSource = { slug: string; title: string; desc: string };

const DEFAULT_DESCRIPTION =
  'Loomixx — продуктовая студия из Кемерово: разработка сайтов и лендингов, мини-приложений для Telegram и MAX, Android-приложений, CRM и AI-ассистентов под задачи бизнеса.';

export const STATIC_ROUTES: RouteMeta[] = [
  {
    path: '/',
    title: 'Loomixx — разработка сайтов, веб-приложений и мини-приложений',
    description: DEFAULT_DESCRIPTION,
  },
  {
    path: '/services',
    title: 'Услуги — дизайн сайтов, веб-приложения, мини-приложения | Loomixx',
    description:
      'Дизайн и разработка сайтов, веб-приложений, мини-приложений, Android и AI-ассистентов. Сопровождение: поддержка серверов и SEO-продвижение. Только нужный объём работ.',
  },
  {
    path: '/projects',
    title: 'Проекты и кейсы | Loomixx',
    description:
      'Рабочие продукты и концепции студии Loomixx: мини-приложение для теннисной секции в Telegram и MAX, веб-сервисы, мобильные приложения и интернет-магазины.',
  },
  {
    path: '/about',
    title: 'О студии | Loomixx',
    description:
      'Loomixx — независимая продуктовая студия из Кемерово. Делаем цифровые продукты, которые уважают время и внимание людей: ясно, честно, с вниманием к деталям.',
  },
  {
    path: '/contact',
    title: 'Обсудить проект | Loomixx',
    description:
      'Расскажите о задаче: сайт, веб-приложение или мини-приложение для бизнеса. Начнём с короткого разговора — без обязательств и готового ТЗ.',
  },
  {
    path: '/podbor',
    title: 'Подбор IT-решения | Loomixx',
    description:
      'Ответьте на несколько вопросов — подберём сайт, мини-приложение, CRM или другой формат под ваш бизнес, задачи и бюджет.',
  },
  ...LEGAL_DOCS.map((doc) => ({
    path: doc.path,
    title: doc.metaTitle,
    description: doc.metaDescription,
  })),
  {
    path: '/rassrochka',
    title: 'Рассрочка от Т-Банка | Loomixx',
    description:
      'Условия рассрочки Т-Банка для оплаты услуг Loomixx: обязательная информация по 353-ФЗ, документы банка и порядок оформления.',
  },
];

export const NOT_FOUND_META: RouteMeta = {
  path: '/404',
  title: 'Страница не найдена | Loomixx',
  description: 'Ууупс.. Такая страница не найдена. Вернитесь на главную или напишите Люмику в чате.',
};

function trimDescription(text: string, max = 160) {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

export function projectRoutes(projects: ProjectMetaSource[]): RouteMeta[] {
  return projects.map((project) => ({
    path: `/projects/${project.slug}`,
    title: `${project.title} — кейс | Loomixx`,
    description: trimDescription(project.desc),
  }));
}

export function landingRoutes(): RouteMeta[] {
  return LANDINGS.map((landing) => ({
    path: landing.path,
    title: landing.metaTitle,
    description: landing.metaDescription,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: landing.name,
        serviceType: landing.serviceType,
        description: landing.metaDescription,
        url: canonicalUrl(landing.path),
        provider: { '@id': `${SITE_URL}/#organization` },
        areaServed: [
          { '@type': 'City', name: 'Кемерово' },
          { '@type': 'Country', name: 'Россия' },
        ],
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: landing.offerTitle,
          itemListElement: landing.offers.map((offer) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Service', name: offer.title, description: offer.text },
          })),
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: landing.faq.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a.join('\n') },
        })),
      },
    ],
  }));
}

export function getRouteMeta(path: string, projects: ProjectMetaSource[]): RouteMeta {
  const normalized = path.replace(/\/+$/, '') || '/';
  return (
    [...STATIC_ROUTES, ...landingRoutes(), ...projectRoutes(projects)].find((route) => route.path === normalized) ??
    NOT_FOUND_META
  );
}

export function canonicalUrl(path: string) {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

export const ORGANIZATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/favicon.svg`,
      description: DEFAULT_DESCRIPTION,
      address: { '@type': 'PostalAddress', addressLocality: LEGAL.city, addressCountry: 'RU' },
      areaServed: 'RU',
      taxID: LEGAL.inn,
      identifier: { '@type': 'PropertyValue', name: 'ОГРНИП', value: LEGAL.ogrnip },
      founder: { '@type': 'Person', name: 'Николай Кабенюк', url: 'https://resume.loomixx.ru/' },
      sameAs: ['https://resume.loomixx.ru/'],
      email: LEGAL.email,
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      inLanguage: 'ru-RU',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

/** Синхронизация <head> при SPA-навигации (на сборке те же теги пишет prerender). */
export function applyRouteMeta(meta: RouteMeta) {
  const isNotFound = meta === NOT_FOUND_META;
  const url = canonicalUrl(meta.path);
  document.title = meta.title;

  const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
    let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.content = content;
  };

  setMeta('name', 'description', meta.description);
  setMeta('name', 'robots', isNotFound ? 'noindex, follow' : 'index, follow');
  setMeta('property', 'og:title', meta.title);
  setMeta('property', 'og:description', meta.description);
  setMeta('property', 'og:url', url);
  setMeta('name', 'twitter:title', meta.title);
  setMeta('name', 'twitter:description', meta.description);

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (isNotFound) {
    canonical?.remove();
    return;
  }
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = url;
}
