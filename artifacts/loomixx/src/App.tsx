import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ErrorBoundary } from '@/components/error-boundary';
import { HeroOrbitScene } from '@/components/hero-orbit-scene';
import { HeroRotatingPhrase } from '@/components/hero-rotating-phrase';
import { DemoWaveButton } from '@/components/demo-wave-button';
import { ProjectMediaGallery } from '@/components/project-media-gallery';
import { SplashScreen } from '@/components/splash-screen';
import { HomePager } from '@/components/home-pager';
import { FaqList, HomeFaq } from '@/components/home-faq';
import { TBankOffers, TBankPaymentBlock } from '@/components/tbank-offers';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { CookieBanner } from '@/components/cookie-banner';
import { AboutSlime } from '@/components/about-slime';
import { DiscussModal } from '@/components/discuss-modal';
import { BrandSelect } from '@/components/brand-select';
import { LeadConsentNote } from '@/components/lead-consent-note';
import {
  LeadChannelTabs,
  LeadContactField,
  LeadNameField,
  emptyLeadDraft,
  leadDraftError,
  type LeadDraft,
} from '@/components/lead-fields';
import { LegalDocPage } from '@/components/legal-doc-page';
import { PodborPage } from '@/pages/podbor';
import NotFoundPage from '@/pages/not-found';
import InstallmentPage from '@/pages/installment';
import { LANDINGS, PRICES, findLanding, type Landing } from '@/landings';
import { SajtLanding } from '@/components/sajt-landing';
import { LEGAL, LEGAL_DOCS } from '@/legal';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Clock, Moon, Sun,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { useViewTransitionLocation } from '@/hooks/use-view-transition-location';
import { applyRouteMeta, getRouteMeta } from '@/seo';
import { openLumik } from '@/lib/ai-bridge';
import { openDiscussModal } from '@/lib/discuss-bridge';
import { countryById, detectCisCountry, formatE164, normalizeTelegram } from '@/lib/lead-channels';
import { leadErrorMessage, postLead } from '@/lib/lead-submit';
import { noteVisit, startVisitTrail } from '@/lib/visit-trail';
import { readPodborReturn, rememberPodborReturn } from '@/lib/podbor-store';
import { reachGoal, trackPageView } from '@/lib/metrika';
import { markHeroMediaReady } from '@/lib/hero-media-ready';

const AiDock = lazy(() => import('@/components/ai-assistant').then((m) => ({ default: m.AiDock })));

type Project = {
  slug: string;
  title: string;
  /** Подпись под заголовком карточки + левый тег на обложке */
  type: string;
  /** Правый тег на обложке (концепт / мессенджер и т.п.) */
  year: string;
  color: string;
  category: string;
  headline: string;
  /** Plain-text описание (a11y / fallback) */
  desc: string;
  /** Rich-описание в хедере кейса (логотипы, градиенты) */
  descContent?: ReactNode;
  /** Обложка списка `/projects` */
  coverImage?: string;
  /** Alt обложки для SEO и a11y */
  coverAlt?: string;
  /** Слайды кейса; автосмена + lightbox */
  gallery?: { src: string; alt: string }[];
  /** wide — широкие скрины (теннис), banner — 16:9 промо */
  galleryVariant?: 'wide' | 'banner';
  format?: string;
  status?: string;
  focus?: string;
  about?: string[];
  approach?: string;
  /** Внешняя ссылка на живой продукт */
  link?: { href: string; label: string };
  /** Посадочная услуги «хочу так же» */
  servicePath?: string;
};

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

function BrandInline({
  name,
  logoSrc,
  brand,
}: {
  name: string;
  logoSrc: string;
  brand: 'max' | 'telegram';
}) {
  return (
    <span className={`brand-inline brand-inline--${brand}`}>
      <img className="brand-inline__logo" src={logoSrc} alt="" width={15} height={15} decoding="async" />
      <strong className={`brand-inline__name brand-inline__name--${brand}`}>{name}</strong>
    </span>
  );
}

const tennisDescContent = (
  <>
    Мини-приложение в мессенджерах{' '}
    <BrandInline
      name="MAX"
      brand="max"
      logoSrc={`${ASSET_BASE}assets/max_logo.webp`}
    />
    {' '}и{' '}
    <BrandInline
      name="Telegram"
      brand="telegram"
      logoSrc={`${ASSET_BASE}assets/telegram_logo.webp`}
    />
    {' '}
    для секции настольного тенниса: запись на тренировки, абонемент, лента, турнир и рейтинг — без чатов, таблиц и разрозненных ссылок.
  </>
);

const DEFAULT_PROJECT_STATUS = 'Самостоятельная концепция';
const DEFAULT_PROJECT_ABOUT_MORE =
  'В этом концепте мы исследуем, как ясная структура, выразительная визуальная система и внимание к повседневному сценарию могут сделать цифровой продукт живым и понятным.';
const DEFAULT_PROJECT_APPROACH =
  'Сначала формулируем главное действие пользователя, затем выстраиваем вокруг него интерфейс. Всё остальное — типографика, детали, переходы — поддерживает этот сценарий, а не спорит с ним.';

export const projects: Project[] = [
  {
    slug: 'tennis',
    title: 'Теннисная секция — ритм школы',
    type: 'Веб-приложение',
    year: 'Мессенджер',
    color: '#c8d6b4',
    category: 'Веб-приложения',
    headline: 'Запись, рейтинг и жизнь секции — в одном окне',
    desc: 'Мини-приложение в мессенджерах MAX и Telegram для секции настольного тенниса: запись на тренировки, абонемент, лента, турнир и рейтинг — без чатов, таблиц и разрозненных ссылок.',
    descContent: tennisDescContent,
    format: 'Веб-приложение · MAX / Telegram',
    status: 'Рабочий продукт',
    focus: 'Веб-приложения',
    about: [
      'Цифровая «домашняя база» секции: всё, что раньше жило в переписках и таблицах, собрано вокруг одного сценария прямо в мессенджере — прийти на тренировку и оставаться в курсе жизни клуба.',
      'Структура, спокойный ритм интерфейса и внимание к повседневным действиям игрока делают продукт понятным с первого открытия.',
    ],
    approach:
      'Сначала зафиксировали главное действие — запись на тренировку и работу с абонементом. Вокруг него выстроили ленту, турнир, рейтинг и магазин так, чтобы они поддерживали сценарий, а не конкурировали с ним.',
    coverImage: `${ASSET_BASE}assets/projects/tennis/preview.webp`,
    coverAlt: 'Мини-приложение теннисной секции в Telegram и MAX: запись на тренировки, рейтинг и лента в одном окне',
    gallery: [
      {
        src: `${ASSET_BASE}assets/projects/tennis/modal_1.webp`,
        alt: 'Мини-приложение теннисной секции: экран ленты новостей и расписания тренировок в мессенджере',
      },
      {
        src: `${ASSET_BASE}assets/projects/tennis/modal_2.webp`,
        alt: 'Мини-приложение теннисной секции: запись на тренировку и управление абонементом',
      },
      {
        src: `${ASSET_BASE}assets/projects/tennis/modal_3.webp`,
        alt: 'Мини-приложение теннисной секции: турнирная сетка и рейтинг игроков',
      },
    ],
    servicePath: '/services/mini-app',
  },
  {
    slug: 'estetic-smile',
    title: 'Estetic Smile — сайт стоматологии',
    type: 'Сайт',
    year: 'Клиент',
    color: '#d9e4ec',
    category: 'Сайты',
    headline: 'Услуги, врачи и прайс — понятно с первого экрана',
    desc: 'Многостраничный сайт стоматологической клиники: услуги, врачи, прайс с поиском, отзывы и запись на приём. Быстро работает на любом устройстве.',
    format: 'Многостраничный сайт',
    status: 'Работает',
    focus: 'Сайты',
    about: [
      'Сайт клиники из 20+ страниц: услуги и цены, специалисты, отзывы, юридическая информация и контакты с маршрутом в Яндекс Картах и 2ГИС.',
      'Прайс собирается автоматически из Excel и доступен с поиском и фильтром, а формы записи с маской телефона и проверкой данных помогают пациенту записаться за минуту.',
    ],
    approach:
      'Сделали упор на скорость и доверие: лёгкая вёрстка без фреймворков, адаптив под пять размеров экранов, микроразметка Schema.org для поисковиков и спокойная визуальная система, в которой легко найти нужную услугу и врача.',
    coverImage: `${ASSET_BASE}assets/projects/estetic-smile/preview.jpg`,
    coverAlt: 'Сайт стоматологической клиники Estetic Smile: услуги, врачи, прайс и запись на приём',
    gallery: [
      {
        src: `${ASSET_BASE}assets/projects/estetic-smile/preview.jpg`,
        alt: 'Главный экран сайта стоматологии Estetic Smile — услуги клиники, специалисты и онлайн-запись',
      },
    ],
    link: { href: 'https://эстетиксмайл.рф', label: 'Открыть сайт клиники' },
    servicePath: '/services/sajt',
  },
  {
    slug: 'notes',
    title: 'Заметки — нужное рядом',
    type: 'Приложение для Android',
    year: 'RuStore',
    color: '#ecdcc8',
    category: 'Приложения',
    headline: 'Голосовые заметки с распознаванием речи',
    desc: 'Нативное Android-приложение для заметок: запись голоса, распознавание речи прямо на телефоне без интернета и редактор текста с форматированием и таблицами.',
    format: 'Android-приложение · RuStore',
    status: 'Опубликовано, поддержка',
    focus: 'Мобильные приложения',
    about: [
      'Голосовые заметки превращаются в текст прямо на устройстве: распознавание русской речи работает офлайн и уточняет текст после остановки записи.',
      'Собственный редактор с форматированием, списками и таблицами, фоновое воспроизведение записей, скрытый текст под PIN-кодом, светлая и тёмная темы.',
    ],
    approach:
      'Нативная разработка на Kotlin и Jetpack Compose: приложение работает быстро, бережно расходует батарею и сохраняет данные локально. Логика покрыта сотнями юнит-тестов, а сборка оптимизирована для публикации в RuStore.',
    coverImage: `${ASSET_BASE}assets/projects/notes/preview.jpg`,
    coverAlt: 'Android-приложение Заметки: список заметок с поиском и голосовым вводом, доступно в RuStore',
    gallery: [
      {
        src: `${ASSET_BASE}assets/projects/notes/gallery-1.jpg`,
        alt: 'Приложение Заметки для Android: запись голосом и офлайн-распознавание речи в текст',
      },
      {
        src: `${ASSET_BASE}assets/projects/notes/gallery-2.jpg`,
        alt: 'Приложение Заметки: виджет быстрой голосовой записи на главном экране Android',
      },
      {
        src: `${ASSET_BASE}assets/projects/notes/gallery-3.jpg`,
        alt: 'Приложение Заметки: удобный просмотр заметки со списком дел и форматированием текста',
      },
      {
        src: `${ASSET_BASE}assets/projects/notes/gallery-4.jpg`,
        alt: 'Приложение Заметки: список заметок с поиском — планы, задачи и покупки в одном месте',
      },
    ],
    link: { href: 'https://www.rustore.ru/catalog/app/com.alekseevich47.notes', label: 'Открыть в RuStore' },
    servicePath: '/services/android',
  },
  {
    slug: 'loomixx',
    title: 'Loomixx — сайт студии',
    type: 'Сайт',
    year: 'Студия',
    color: '#e4e9cf',
    category: 'Сайты',
    headline: 'Сайт студии с AI-ассистентом',
    desc: 'Сайт продуктовой студии: портфолио, услуги, тёмная и светлая тема, анимации и встроенный AI-ассистент Люмик, который отвечает посетителям 24/7.',
    format: 'Сайт + AI-ассистент',
    status: 'Работает, развивается',
    focus: 'Сайты и AI',
    about: [
      'Сайт, на котором вы сейчас находитесь: React 19 и TypeScript, плавные переходы между страницами, собственные анимации и пререндер страниц для поисковых систем.',
      'Встроенный AI-ассистент Люмик отвечает на вопросы об услугах, сроках и проектах по базе знаний студии, а API защищён ограничением частоты запросов.',
    ],
    approach:
      'Хотели, чтобы сайт студии сам был кейсом: быстрым, аккуратным в деталях и полезным. Поэтому здесь есть всё, что мы делаем для клиентов, — от дизайна и анимаций до SEO-основы и AI-ассистента.',
    coverImage: `${ASSET_BASE}assets/projects/loomixx/preview.webp`,
    coverAlt: 'Сайт продуктовой студии Loomixx с AI-ассистентом Люмик на главной странице',
    gallery: [
      {
        src: `${ASSET_BASE}assets/projects/loomixx/preview.webp`,
        alt: 'Сайт студии Loomixx: главная страница с портфолио услуг и чатом AI-ассистента Люмик',
      },
    ],
    servicePath: '/services/ai-assistant',
  },
];

const RESUME_URL = 'https://resume.loomixx.ru';
const TELEGRAM = { handle: '@alekseevich47', url: 'https://t.me/alekseevich47' } as const;
const CONTACT_HREF = '/contact#form';
const CONTACT_FORM_ID = 'contact-form';

function shouldFocusContactForm() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  return path.endsWith('/contact') && window.location.hash === '#form';
}

function scrollContactFormIntoView() {
  const form = document.getElementById(CONTACT_FORM_ID);
  if (!(form instanceof HTMLElement)) return false;
  form.scrollIntoView({ block: 'start', behavior: 'auto' });
  form.focus({ preventScroll: true });
  return true;
}

const navItems = [
  { href: '/', text: 'Главная' },
  { href: '/services', text: 'Услуги' },
  { href: '/projects', text: 'Проекты' },
  { href: '/about', text: 'Студия' },
  { href: RESUME_URL, text: 'Резюме', external: true },
] as const;

function ThemeToggle() {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('loomixx-theme') === 'dark'; } catch { return false; }
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('loomixx-theme', dark ? 'dark' : 'light'); } catch { /* local storage unavailable */ }
    window.dispatchEvent(new CustomEvent('loomixx-theme', { detail: dark }));
  }, [dark]);
  useEffect(() => {
    const onTheme = (event: Event) => {
      const next = (event as CustomEvent<boolean>).detail;
      setDark((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('loomixx-theme', onTheme);
    return () => window.removeEventListener('loomixx-theme', onTheme);
  }, []);
  return (
    <button
      className="theme-toggle"
      aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      data-testid="button-theme-toggle"
      onClick={() => setDark((value) => !value)}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

function isNavActive(location: string, href: string) {
  return location === href || (href !== '/' && location.startsWith(`${href}/`));
}

function MenuToggleIcon({ open }: { open: boolean }) {
  return (
    <span className={`menu-toggle__icon${open ? ' is-open' : ''}`} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

function Header() {
  const [location, setLocation] = useLocation();
  const isPodbor = location === '/podbor';
  const [menuOpen, setMenuOpen] = useState(false);
  const [podborCross, setPodborCross] = useState(isPodbor);
  const toggleOpen = menuOpen || podborCross;
  useEffect(() => setMenuOpen(false), [location]);
  useLayoutEffect(() => {
    if (!isPodbor) {
      setPodborCross(false);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPodborCross(true);
      return;
    }
    const timer = window.setTimeout(() => setPodborCross(true), 32);
    return () => window.clearTimeout(timer);
  }, [isPodbor]);
  useEffect(() => {
    if (!isPodbor) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      setLocation(readPodborReturn());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isPodbor, setLocation]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('[data-testid="dialog-discuss"], [data-testid="status-discuss-success"], [data-testid="status-discuss-error"]')) return;
      setMenuOpen(false);
    };
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    const prevBodyPad = document.body.style.paddingRight;
    const gutter = Math.max(0, window.innerWidth - root.clientWidth);
    root.style.overflow = 'hidden';
    root.style.setProperty('--menu-gutter', gutter ? `${gutter}px` : '0px');
    if (gutter) document.body.style.paddingRight = `${gutter}px`;
    root.classList.add('mobile-menu-open');
    document.addEventListener('keydown', onKey);
    return () => {
      root.style.overflow = prevOverflow;
      root.style.removeProperty('--menu-gutter');
      document.body.style.paddingRight = prevBodyPad;
      root.classList.remove('mobile-menu-open');
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const renderNavLink = (item: (typeof navItems)[number], className: string, testIdPrefix: string) => {
    const active = !('external' in item && item.external) && isNavActive(location, item.href);
    const classes = active ? `${className} active` : className;
    if ('external' in item && item.external) {
      return (
        <a
          key={item.href}
          href={item.href}
          className={classes}
          target="_blank"
          rel="noreferrer"
          data-testid={`${testIdPrefix}-resume`}
          onClick={(event) => {
            setMenuOpen(false);
            event.currentTarget.blur();
          }}
        >
          {item.text}
        </a>
      );
    }
    return (
      <Link
        key={item.href}
        href={item.href}
        className={classes}
        data-testid={`${testIdPrefix}-${item.href === '/' ? 'home' : item.href.slice(1)}`}
      >
        {item.text}
      </Link>
    );
  };

  return (
    <header className="topbar">
      <div className="container-wide topbar-inner">
        <Link href="/" className="brand" data-testid="link-brand">
          <span className="brand-mark">l</span>
          <span className="brand-copy">
            <strong>loomixx</strong>
            <span>студия разработки</span>
          </span>
        </Link>
        <nav className="nav-links" aria-label="Основная навигация">
          {navItems.map((item) => renderNavLink(item, 'nav-link', 'link-nav'))}
        </nav>
        <div className="top-actions">
          <a className="top-phone" href={`tel:${LEGAL.phoneTel}`} data-testid="link-header-phone">
            <strong>{LEGAL.phone}</strong>
            <span>круглосуточно</span>
          </a>
          <ThemeToggle />
          {isPodbor ? (
            <button
              type="button"
              className="lumik-toggle"
              aria-label="Открыть Люмика"
              data-testid="button-podbor-lumik"
              onClick={() => openLumik()}
            >
              <span className="ai-brand-mark" aria-hidden="true">l</span>
            </button>
          ) : null}
          <button type="button" className="nav-cta" data-testid="link-contact-header" onClick={(event) => openDiscussModal(event.currentTarget)}>Обсудить проект <ArrowUpRight size={15} /></button>
          <button
            type="button"
            className={`menu-toggle${isPodbor ? ' menu-toggle--podbor' : ''}`}
            aria-label={isPodbor ? 'Закрыть подбор' : menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={isPodbor ? undefined : menuOpen}
            aria-controls={isPodbor ? undefined : 'mobile-menu'}
            data-testid={isPodbor ? 'button-podbor-close' : 'button-mobile-menu'}
            onClick={() => {
              if (isPodbor) {
                setLocation(readPodborReturn());
                return;
              }
              setMenuOpen((open) => !open);
            }}
          >
            <MenuToggleIcon open={toggleOpen} />
          </button>
        </div>
      </div>
      {menuOpen && !isPodbor
        ? createPortal(
            <div
              id="mobile-menu"
              className="mobile-menu"
              role="dialog"
              aria-modal="true"
              aria-label="Меню"
              data-testid="mobile-menu"
            >
              <div className="mobile-menu__glow" aria-hidden="true" />
              <div className="mobile-menu__inner">
                <nav className="mobile-menu__nav" aria-label="Мобильная навигация">
                  {navItems.map((item, index) => {
                    const link = renderNavLink(item, 'mobile-menu__link', 'link-mobile-nav');
                    return (
                      <div
                        key={item.href}
                        className="mobile-menu__item"
                        style={{ '--i': index } as CSSProperties}
                      >
                        {link}
                      </div>
                    );
                  })}
                </nav>
                <div className="mobile-menu__actions">
                  <button
                    type="button"
                    className="mobile-menu__cta"
                    data-testid="link-mobile-contact"
                    onClick={(event) => {
                      openDiscussModal(event.currentTarget);
                    }}
                  >
                    Обсудить проект
                  </button>
                  <a
                    href={TELEGRAM.url}
                    className="mobile-menu__tg"
                    target="_blank"
                    rel="noreferrer"
                    data-testid="link-mobile-telegram"
                    onClick={(event) => {
                      setMenuOpen(false);
                      event.currentTarget.blur();
                    }}
                  >
                    Telegram {TELEGRAM.handle}
                  </a>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </header>
  );
}

function Footer() {
  return <footer className="container-wide footer">
    <div className="footer-top">
      <div>
        <Link href="/" className="brand" data-testid="link-footer-brand">
          <span className="brand-mark">l</span>
          <span className="brand-copy"><strong>loomixx</strong></span>
        </Link>
        <p className="footer-blurb">Небольшая студия разработки. Превращаем хорошие идеи в понятные цифровые продукты.</p>
      </div>
      <div className="footer-links">
        <div className="footer-col"><strong>Услуги</strong>{LANDINGS.map((landing) => <Link key={landing.path} href={landing.path}>{landing.name}</Link>)}</div>
        <div className="footer-col"><strong>Навигация</strong><Link href="/services">Услуги</Link><Link href="/projects">Проекты</Link><Link href="/about">Студия</Link><a href={RESUME_URL} target="_blank" rel="noreferrer">Резюме</a></div>
        <div className="footer-col"><strong>Документы</strong><Link href="/privacy">Политика ПД</Link><Link href="/consent">Согласие</Link><Link href="/offer">Оферта</Link><Link href="/rassrochka">Рассрочка</Link><Link href={CONTACT_HREF}>Обсудить задачу</Link></div>
      </div>
    </div>
    <div className="footer-bottom"><span>© Loomixx · {LEGAL.shortName}</span><span>Сделано с вниманием к деталям</span></div>
  </footer>;
}

function Shell({ children, home = false, podbor = false }: { children: ReactNode; home?: boolean; podbor?: boolean }) {
  const shellClass = [
    'site-shell',
    home ? 'site-shell--home' : '',
    podbor ? 'site-shell--podbor' : '',
  ].filter(Boolean).join(' ');
  return (
    <div className={shellClass}>
      <Header />
      <div className="site-shell__page" inert={podbor || undefined} aria-hidden={podbor || undefined}>
        {children}
        {home ? null : <Footer />}
      </div>
      {podbor ? <PodborPage /> : null}
      <DiscussModal />
      <Suspense fallback={null}><AiDock /></Suspense>
    </div>
  );
}

function Eyebrow({ children }: { children: ReactNode }) { return <div className="eyebrow"><span className="status-dot" />{children}</div>; }

function ProjectArtwork({ project, detail = false }: { project: Project; detail?: boolean }) {
  if (!detail && project.coverImage) {
    return (
      <div
        className="project-cover project-cover--photo"
        style={{ '--project-bg': project.color } as CSSProperties}
        data-testid={`artwork-${project.slug}`}
      >
        <img className="project-cover__photo" src={project.coverImage} alt={project.coverAlt ?? `${project.title} — обложка проекта`} loading="lazy" decoding="async" />
        <div className="project-meta"><span>{project.type}</span><span>{project.year}</span></div>
      </div>
    );
  }

  return (
    <div
      className={`project-cover ${detail ? 'detail-cover' : ''}`}
      style={{ '--project-bg': project.color } as CSSProperties}
      data-testid={`artwork-${project.slug}`}
    >
      <div className="project-meta"><span>{project.type}</span><span>{project.year}</span></div>
      <div className="cover-orbit" />
      <div className="project-device device-wide">
        <div className="device-header" />
        <div className="device-hero">{project.headline}</div>
        <div className="device-blocks"><i /><i /><i /></div>
      </div>
      <div className="project-device device-phone">
        <div className="device-header" />
        <div className="phone-lines"><i /><i /><i /></div>
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  return (
    <Link
      href={`/projects/${project.slug}`}
      className={`project-card${project.slug === 'tennis' ? ' project-card--tennis' : ''}`}
      data-testid={`card-project-${project.slug}`}
    >
      <ProjectArtwork project={project} />
      <div className="project-info">
        <div><h3>{project.title}</h3><p>{project.type}</p></div>
        <span className="round-arrow"><ArrowUpRight size={17} /></span>
      </div>
    </Link>
  );
}

const serviceItems = [
  {
    title: 'Сайты и лендинги',
    href: '/services/sajt',
    text: 'Продуманный сайт, который помогает рассказать о продукте и принять решение.',
    image: 'assets/services/sites.webp',
    imageAlt: 'Ноутбук с макетом сайта',
    imageW: 567,
    imageH: 377,
    price: PRICES.landing,
    term: '1–2 недели',
  },
  {
    title: 'Мини-приложения для Telegram и MAX',
    href: '/services/mini-app',
    text: 'Заказы, запись, каталоги и личные кабинеты прямо в мессенджере.',
    image: 'assets/services/mini-app.webp',
    imageAlt: 'Смартфон с иконками MAX, Telegram и VK',
    imageW: 320,
    imageH: 492,
    price: PRICES.miniApp,
    term: '2–4 недели',
  },
  {
    title: 'Приложения для Android',
    href: '/services/android',
    text: 'Нативные приложения на Kotlin: RuStore или отдельный APK.',
    image: 'assets/services/android.webp',
    imageAlt: 'Смартфон с приложением Android',
    imageW: 331,
    imageH: 502,
    price: PRICES.android,
    term: '2–4 недели',
  },
  {
    title: 'Веб-приложения и CRM',
    href: '/services/veb-prilozheniya',
    text: 'CRM, личные кабинеты, сервисы под ваши процессы.',
    image: 'assets/services/crm.webp',
    imageAlt: 'Ноутбук с интерфейсом CRM',
    imageW: 563,
    imageH: 381,
    price: PRICES.crm,
    term: '2–4 недели',
  },
  {
    title: 'AI-ассистенты и чат-боты',
    href: '/services/ai-assistant',
    text: 'Ассистенты на нейросетях для бизнеса и клиентов.',
    image: 'assets/services/ai.webp',
    imageAlt: 'Робот-ассистент с сообщением в чате',
    imageW: 464,
    imageH: 461,
    price: PRICES.bot,
    term: 'от 1 недели',
  },
  {
    title: 'Сопровождение',
    href: '/services/soprovozhdenie',
    text: 'Поддержка серверов после запуска и SEO-продвижение продукта.',
    image: 'assets/services/support.webp',
    imageAlt: 'Серверы, ноутбук, щит и SEO-графики',
    imageW: 521,
    imageH: 310,
    price: PRICES.seo,
  },
].map((item, index, list) => ({ ...item, number: String(index + 1).padStart(2, '0'), total: String(list.length).padStart(2, '0') }));

type ServiceOfferOrbVars = CSSProperties & Record<`--offer-orb-${string}`, string>;

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith<T>(items: T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Стабильная «случайная» раскладка кругов: одинакова на SSR и клиенте, разная у каждой карточки. */
function serviceOfferOrbStyle(number: string): ServiceOfferOrbVars {
  const rand = mulberry32(0x9e3779b9 ^ (Number(number) * 0x85ebca6b));
  const lerp = (min: number, max: number) => min + rand() * (max - min);
  const zones = shuffleWith([
    { left: () => lerp(-22, 6), top: () => lerp(-28, 8) },
    { left: () => lerp(58, 84), top: () => lerp(-28, 10) },
    { left: () => lerp(-22, 8), top: () => lerp(54, 80) },
    { left: () => lerp(56, 82), top: () => lerp(50, 78) },
    { left: () => lerp(26, 50), top: () => lerp(-24, 6) },
    { left: () => lerp(20, 52), top: () => lerp(56, 82) },
  ], rand);
  const [a, b] = zones;
  return {
    '--offer-orb-a-left': `${a.left().toFixed(1)}%`,
    '--offer-orb-a-top': `${a.top().toFixed(1)}%`,
    '--offer-orb-a-size': `${Math.round(lerp(176, 236))}px`,
    '--offer-orb-a-blur': `${Math.round(lerp(26, 38))}px`,
    '--offer-orb-b-left': `${b.left().toFixed(1)}%`,
    '--offer-orb-b-top': `${b.top().toFixed(1)}%`,
    '--offer-orb-b-size': `${Math.round(lerp(148, 208))}px`,
    '--offer-orb-b-blur': `${Math.round(lerp(24, 36))}px`,
  };
}

function ServiceOfferCard({ service }: { service: (typeof serviceItems)[number] }) {
  return (
    <Link href={service.href} className="service-offer-card" style={serviceOfferOrbStyle(service.number)} data-testid={`service-detail-${service.number}`}>
      <div className="service-offer-card__art">
        <img
          src={`${ASSET_BASE}${service.image}`}
          alt={service.imageAlt}
          width={service.imageW}
          height={service.imageH}
          loading={Number(service.number) <= 2 ? 'eager' : 'lazy'}
          decoding="async"
        />
      </div>
      <div className="service-offer-card__body">
        <h2>{service.title}</h2>
        <p>{service.text}</p>
        <div className="service-offer-card__meta">
          <span className="service-offer-card__price"><Clock size={13} aria-hidden="true" /> {service.price}</span>
          {'term' in service && service.term ? <span className="service-offer-card__term">{service.term}</span> : null}
        </div>
      </div>
      <span className="service-offer-card__go" aria-hidden="true"><ArrowRight size={16} /></span>
    </Link>
  );
}

/** Совпадает с CSS `@media (max-width:850px)`: видео на главной не показываем. */
const HERO_ART_MQ = '(min-width: 851px)';

function isHeroArtViewport() {
  if (typeof window === 'undefined') return true;
  return window.matchMedia(HERO_ART_MQ).matches;
}

function Home() {
  const [showHeroArt, setShowHeroArt] = useState(isHeroArtViewport);

  useLayoutEffect(() => {
    const mq = window.matchMedia(HERO_ART_MQ);
    const sync = () => {
      const show = mq.matches;
      setShowHeroArt(show);
      if (!show) markHeroMediaReady();
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return (
    <main className="home-main">
      <HomePager
        hero={
          <section className="container-wide hero hero-screen">
            <div className="hero-top">
              {/* Слот бывшего eyebrow — сохраняет отступ до «Цифровые вещи» */}
              <div className="hero-eyebrow-slot" aria-hidden="true" />
              <div className="hero-lead reveal">
                <h1>Цифровые<br />вещи <HeroRotatingPhrase /></h1>
                <p className="hero-copy">От идеи до готового продукта<br />— проектируем и создаём цифровые продукты, которыми действительно удобно пользоваться.</p>
                <p className="hero-path">Выбрать решение под свои задачи вы можете с помощью умного подбора либо вручную в IT-решениях.</p>
                <div className="hero-ctas">
                  <Link href="/podbor" className="hero-cta" data-testid="link-hero-contact">Начать подбор <ArrowUpRight size={17} /></Link>
                  <Link href="/services" className="hero-cta hero-cta--ghost" data-testid="link-hero-services">IT-решения <ArrowUpRight size={17} /></Link>
                </div>
              </div>
            </div>
            {showHeroArt ? <div className="hero-art"><HeroOrbitScene /></div> : null}
          </section>
        }
        more={
          <>
            <HomeFaq />
            <div className="container-wide home-faq__cta"><CallToAction /></div>
            <Footer />
          </>
        }
      />
    </main>
  );
}

function CallToAction() {
  return <div className="cta-band"><div><h2>Есть мысль, которой пора стать продуктом?</h2><p>Расскажите, что хотите изменить. Начнём с короткого разговора о вашей задаче.</p></div><Link href={CONTACT_HREF} className="hero-cta" data-testid="link-cta-contact">Начать разговор <ArrowUpRight size={16} /></Link></div>;
}

function Services() {
  return <main className="container-wide">
    <section className="page-hero page-hero--split">
      <h1>Хорошая идея.<br /><em>Цельный продукт.</em></h1>
      <span className="page-hero__rule" aria-hidden="true" />
      <p className="page-lead">Помогаем пройти путь от неясного «а что если?» до работающего цифрового продукта. Выбираем нужный объём, а не продаём лишнее.</p>
    </section>
    <div className="service-offer-grid">{serviceItems.map((service) => <ServiceOfferCard key={service.number} service={service} />)}</div>
    <TBankPaymentBlock />
    <div className="value-strip"><div><strong>Начинаем с контекста</strong><span>Не предлагаем готовый шаблон до того, как поняли, для кого и зачем продукт.</span></div><div><strong>Один диалог — вся команда</strong><span>Дизайн и разработка рядом с вами на протяжении всей работы.</span></div><div><strong>Только нужный объём</strong><span>Собираем решение под реальную задачу, а не под красивую смету.</span></div></div><CallToAction />
  </main>;
}

function Projects() {
  const [filter, setFilter] = useState('Все');
  const categories = ['Все', 'Сайты', 'Веб-приложения', 'Приложения'];
  const shown = filter === 'Все' ? projects : projects.filter((project) => project.category === filter);
  return <main className="container-wide"><section className="page-hero"><h1>Идеи обретают<br /><em>форму.</em></h1><p className="page-lead">Здесь — рабочие продукты студии: мини-приложения, сайты и Android-приложения, которые уже помогают людям и бизнесу.</p></section>
    <div className="filters" aria-label="Фильтр проектов">{categories.map((category) => <button key={category} className={`filter-button ${filter === category ? 'active' : ''}`} aria-pressed={filter === category} data-testid={`filter-projects-${category.toLowerCase().replaceAll(' ', '-')}`} onClick={() => setFilter(category)}>{category}</button>)}</div>
    <div className="projects-layout" data-testid="project-grid">{shown.map((project) => <ProjectCard key={project.slug} project={project} />)}</div><CallToAction />
  </main>;
}

function ProjectDetail({ slug }: { slug?: string }) {
  const project = projects.find((item) => item.slug === slug);
  if (!project) return <NotFound />;
  const format = project.format ?? project.type;
  const status = project.status ?? DEFAULT_PROJECT_STATUS;
  const focus = project.focus ?? project.category;
  const aboutParas = project.about ?? [project.desc, DEFAULT_PROJECT_ABOUT_MORE];
  const approach = project.approach ?? DEFAULT_PROJECT_APPROACH;
  return (
    <main className="container-wide">
      <section className="project-detail-hero">
        <Link href="/projects" className="back-link" data-testid="link-back-projects"><ArrowLeft size={15} />Все проекты</Link>
        <div className="project-detail-title"><h1>{project.title}</h1><p>{project.descContent ?? project.desc}</p></div>
        {project.gallery?.length
          ? <ProjectMediaGallery images={project.gallery} title={project.title} variant={project.galleryVariant} />
          : <ProjectArtwork project={project} detail />}
      </section>
      <section className="detail-grid">
        <aside className="detail-aside">
          <div><strong>Формат</strong><span>{format}</span></div>
          <div><strong>Статус</strong><span>{status}</span></div>
          <div><strong>Фокус</strong><span>{focus}</span></div>
          {project.slug === 'tennis' ? <DemoWaveButton /> : null}
          {project.link ? (
            <a className="detail-link" href={project.link.href} target="_blank" rel="noreferrer">{project.link.label} <ArrowUpRight size={15} /></a>
          ) : null}
          {project.servicePath ? (
            <Link className="detail-link detail-link--service" href={project.servicePath}>Хочу похожий проект <ArrowRight size={15} /></Link>
          ) : null}
        </aside>
        <div className="detail-copy">
          <h2>О замысле</h2>
          {aboutParas.map((paragraph) => <p key={paragraph.slice(0, 48)}>{paragraph}</p>)}
          <h2 style={{ marginTop: 33 }}>Подход</h2>
          <p>{approach}</p>
        </div>
      </section>
      <div style={{ padding: '48px 0 20px' }}><CallToAction /></div>
    </main>
  );
}

function About() {
  return <main><div className="container-wide"><section className="page-hero"><h1>Небольшая команда.<br /><em>Большое внимание.</em></h1><p className="page-lead">Loomixx — независимая продуктовая студия для людей, которым важно не просто выпустить сайт или приложение, а сделать нужную вещь.</p></section>
    <section className="about-top"><div><div className="about-quote">«Хороший продукт не требует инструкции. Он <em>чувствует</em> человека».</div><p className="about-quote-note">Поэтому мы начинаем с вопросов, остаёмся рядом на каждом этапе и не усложняем там, где можно проще.</p></div><div className="about-art"><AboutSlime /></div></section>
    </div><section className="manifesto"><div className="container-wide manifesto-inner"><div><h2>Технологии — это средство.<br /><em>Человек — причина.</em></h2><p>Мы верим в цифровые продукты, которые уважают время, внимание и интеллект людей. В ясные решения, честные ожидания и работу, за которую не стыдно после запуска.</p></div></div></section>
    <div className="container-wide"><div className="section-head"><div><h2 className="section-title">Меньше шума.<br />Больше сути.</h2></div><p className="section-intro">Это не обещание идеального процесса. Это ориентиры, к которым мы возвращаемся в каждом проекте.</p></div><div className="value-strip" style={{ marginTop: 0 }}><div><strong>Ясность — это забота</strong><span>Сложное объясняем простым языком. Показываем промежуточный результат и обозначаем следующий шаг.</span></div><div><strong>Качество в деталях</strong><span>Продумываем состояния, тексты и маленькие переходы — потому что именно из них складывается опыт.</span></div><div><strong>Работаем вместе</strong><span>Вы знаете контекст лучше нас. Мы приносим опыт и задаём вопросы, а не прячемся за процессом.</span></div></div><CallToAction /></div></main>;
}

const LEAD_EMAIL = 'loomixx.dev@yandex.ru';

const CONTACT_KIND_OPTIONS = [
  { value: 'Сайт или лендинг', label: 'Сайт или лендинг' },
  { value: 'Мини-приложение (Telegram / MAX)', label: 'Мини-приложение (Telegram / MAX)' },
  { value: 'Приложение для Android', label: 'Приложение для Android' },
  { value: 'Веб-приложение или CRM', label: 'Веб-приложение или CRM' },
  { value: 'AI-ассистент или чат-бот', label: 'AI-ассистент или чат-бот' },
  { value: 'Пока не уверен(а)', label: 'Пока не уверен(а)' },
] as const;

type LeadStatus = { state: 'idle' | 'sending' | 'sent' } | { state: 'error'; message: string };

function contactValue(draft: LeadDraft): string {
  if (draft.channel === 'telegram') return `@${normalizeTelegram(draft.telegram)}`;
  if (draft.channel === 'email') return draft.email.trim();
  return formatE164(draft.phone, countryById(draft.country));
}

function Contact() {
  const [status, setStatus] = useState<LeadStatus>({ state: 'idle' });
  const [draft, setDraft] = useState<LeadDraft>(emptyLeadDraft);
  const [kind, setKind] = useState('');
  const [message, setMessage] = useState('');
  const [trap, setTrap] = useState('');
  useEffect(() => {
    setDraft((current) => (current.phone || current.country !== 'RU' ? current : { ...current, country: detectCisCountry() }));
  }, []);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draftError = leadDraftError(draft);
    if (draftError) {
      setStatus({ state: 'error', message: draftError });
      return;
    }
    if (!kind) {
      setStatus({ state: 'error', message: 'Выберите направление.' });
      return;
    }
    if (!message.trim()) {
      setStatus({ state: 'error', message: 'Коротко опишите задачу.' });
      return;
    }
    setStatus({ state: 'sending' });
    try {
      await postLead({
        name: draft.name.trim(),
        channel: draft.channel,
        country: draft.country,
        contact: contactValue(draft),
        kind,
        message: message.trim(),
        page: window.location.pathname,
        consent: 'yes',
        website: trap,
        source: 'contact',
      });
      setDraft(emptyLeadDraft());
      setKind('');
      setMessage('');
      setTrap('');
      setStatus({ state: 'sent' });
      reachGoal('lead');
    } catch (error) {
      setStatus({ state: 'error', message: leadErrorMessage(error) });
    }
  }
  return <main className="container-wide contact-page"><section className="page-hero contact-page__hero"><h1>С чего начнём<br /><em>вместе?</em></h1></section>
    <section className="contact-layout"><div className="contact-info"><h2>Можно начать просто.</h2><p>Не обязательно приходить с готовым техническим заданием. Достаточно рассказать, что хочется изменить или создать.</p><div className="contact-meta"><span>Что происходит дальше</span><strong>Ответим в течение рабочего дня и предложим короткий созвон.</strong></div><div className="contact-meta"><span>Можно написать или позвонить напрямую</span><p><a href={`mailto:${LEAD_EMAIL}`}>{LEAD_EMAIL}</a><a className="contact-meta__phone" href={`tel:${LEGAL.phoneTel}`}>{LEGAL.phone}</a></p></div><div className="contact-meta"><span>Исполнитель</span><p>{LEGAL.fullName}<br />ИНН {LEGAL.inn}<br />ОГРНИП {LEGAL.ogrnip}</p></div><div className="contact-meta"><span>Оплата для клиентов Т-Банка</span><p>Мы сотрудничаем с банком «Т-Банк»: рассрочка и кэшбэк 20%. Нажмите на стикер, чтобы узнать условия, или откройте <Link href="/rassrochka">условия рассрочки</Link>. Не является публичной офертой — условия услуг в <Link href="/offer">оферте</Link>.</p><TBankOffers /></div></div>
      <form id={CONTACT_FORM_ID} className="contact-form contact-form--lead" tabIndex={-1} onSubmit={handleSubmit} data-testid="form-contact">
        <h2 className="contact-form__title">Мы с Вами свяжемся, чтобы обсудить задачу</h2>
        <LeadNameField value={draft.name} onChange={(name) => setDraft({ ...draft, name })} testId="input-contact-name" />
        <LeadChannelTabs value={draft.channel} onChange={(channel) => setDraft({ ...draft, channel })} />
        <LeadContactField draft={draft} onChange={setDraft} testId="input-contact-email" />
        <div className="field"><label htmlFor="kind">Что хотите создать</label><BrandSelect id="kind" name="kind" value={kind} required placeholder="Выберите направление" options={CONTACT_KIND_OPTIONS} testId="select-contact-project" onChange={setKind} /></div>
        <div className="field"><label htmlFor="message">Коротко о задаче</label><textarea id="message" name="message" required maxLength={4000} placeholder="Идея, контекст или вопрос — как удобно." data-testid="input-contact-message" value={message} onChange={(event) => setMessage(event.target.value)} /></div>
        <input className="form-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(event) => setTrap(event.target.value)} />
        <button className="lead-submit" type="submit" disabled={status.state === 'sending'} data-testid="button-contact-submit">{status.state === 'sending' ? 'Отправляем…' : 'Связаться со мной'}</button>
        <LeadConsentNote />
      </form></section>
      <Dialog
        open={status.state === 'sent' || status.state === 'error'}
        onOpenChange={(open) => { if (!open) setStatus({ state: 'idle' }); }}
      >
        <DialogContent
          className={status.state === 'error' ? 'lead-success-dialog lead-success-dialog--error' : 'lead-success-dialog'}
          overlayClassName="lead-success-overlay"
          data-testid={status.state === 'error' ? 'status-contact-error' : 'status-contact-success'}
        >
          {status.state === 'error' ? (
            <>
              <DialogTitle className="lead-success-dialog__title">Не получилось отправить</DialogTitle>
              <DialogDescription className="lead-success-dialog__text">
                {status.message}
              </DialogDescription>
            </>
          ) : (
            <>
              <DialogTitle className="lead-success-dialog__title">Заявка отправлена</DialogTitle>
              <DialogDescription className="lead-success-dialog__text">
                Скоро с вами свяжутся.
              </DialogDescription>
            </>
          )}
          <DialogClose asChild>
            <button type="button" className="hero-cta lead-success-dialog__cta">Понятно</button>
          </DialogClose>
        </DialogContent>
      </Dialog>
  </main>;
}

function LandingPage({ landing }: { landing: Landing }) {
  const cases = landing.caseSlugs
    .map((slug) => projects.find((project) => project.slug === slug))
    .filter((project): project is Project => Boolean(project));
  const related = landing.related
    .map((path) => findLanding(path))
    .filter((item): item is Landing => Boolean(item));
  if (landing.path === '/services/sajt') {
    return (
      <SajtLanding
        landing={landing}
        casesSlot={cases.length ? (
          <section className="landing-section">
            <h2 className="section-title">{cases.length > 1 ? 'Примеры работ' : 'Пример работы'}</h2>
            <div className="projects-layout landing-cases">{cases.map((project) => <ProjectCard key={project.slug} project={project} />)}</div>
          </section>
        ) : null}
        relatedSlot={related.length ? (
          <section className="landing-section">
            <h2 className="section-title">Другие услуги</h2>
            <div className="landing-related">
              {related.map((item) => <Link key={item.path} href={item.path} className="landing-related__link">{item.name} <ArrowUpRight size={15} /></Link>)}
            </div>
          </section>
        ) : null}
      />
    );
  }
  return (
    <main className="container-wide landing">
      <section className="page-hero">
        <Link href="/services" className="back-link"><ArrowLeft size={15} />Все услуги</Link>
        <Eyebrow>{landing.eyebrow}</Eyebrow>
        <h1>{landing.title}<br /><em>{landing.titleAccent}</em></h1>
        <p className="page-lead">{landing.lead}</p>
        <button type="button" className="hero-cta landing__cta" onClick={(event) => openDiscussModal(event.currentTarget)}>Обсудить проект <ArrowUpRight size={16} /></button>
      </section>

      <dl className="landing-facts">
        {landing.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
      </dl>

      <section className="landing-section">
        <h2 className="section-title">{landing.offerTitle}</h2>
        <div className="landing-cards">
          {landing.offers.map((offer) => <article className="landing-card" key={offer.title}><h3>{offer.title}</h3><p>{offer.text}</p></article>)}
        </div>
      </section>

      <section className="landing-section">
        <h2 className="section-title">{landing.whyTitle}</h2>
        <div className="value-strip landing-why">
          {landing.why.map((item) => <div key={item.title}><strong>{item.title}</strong><span>{item.text}</span></div>)}
        </div>
      </section>

      {cases.length ? (
        <section className="landing-section">
          <h2 className="section-title">{cases.length > 1 ? 'Примеры работ' : 'Пример работы'}</h2>
          <div className="projects-layout landing-cases">{cases.map((project) => <ProjectCard key={project.slug} project={project} />)}</div>
        </section>
      ) : null}

      <section className="landing-section">
        <h2 className="section-title">Как проходит работа</h2>
        <ol className="landing-steps">
          {landing.steps.map((step, index) => <li key={step.title}><span className="service-number">{String(index + 1).padStart(2, '0')}</span><h3>{step.title}</h3><p>{step.text}</p></li>)}
        </ol>
      </section>

      <TBankPaymentBlock title="Стоимость и оплата" />

      <section className="landing-section">
        <h2 className="section-title">Частые вопросы</h2>
        <FaqList items={landing.faq} heading="h3" />
      </section>

      {related.length ? (
        <section className="landing-section">
          <h2 className="section-title">Другие услуги</h2>
          <div className="landing-related">
            {related.map((item) => <Link key={item.path} href={item.path} className="landing-related__link">{item.name} <ArrowUpRight size={15} /></Link>)}
          </div>
        </section>
      ) : null}

      <div className="landing-section"><CallToAction /></div>
    </main>
  );
}

function NotFound() {
  return <NotFoundPage />;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

type SelectionRect = { left: number; top: number; right: number; bottom: number };
type BrushPoint = { x: number; y: number };
type BrushPath = { d: string; kind: 'body' | 'wisp' };

function selectionNodeElement(node: Node | null): Element | null {
  if (!node) return null;
  return node instanceof Element ? node : node.parentElement;
}

/** На главной выделяется только контент с вычисленным user-select ≠ none. */
function isHomeSelectionBlocked(selection: Selection): boolean {
  const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  const nodes = [selection.anchorNode, selection.focusNode, range?.startContainer ?? null, range?.endContainer ?? null];
  return nodes.every((node) => {
    const el = selectionNodeElement(node);
    if (!el) return true;
    if (!el.closest('.site-shell--home')) return false;
    const style = getComputedStyle(el);
    const userSelect = style.userSelect || style.getPropertyValue('-webkit-user-select');
    return userSelect === 'none';
  });
}

function clipRect(rect: SelectionRect, clip: SelectionRect): SelectionRect | null {
  const next = {
    left: Math.max(rect.left, clip.left),
    top: Math.max(rect.top, clip.top),
    right: Math.min(rect.right, clip.right),
    bottom: Math.min(rect.bottom, clip.bottom),
  };
  if (next.right - next.left < 2 || next.bottom - next.top < 2) return null;
  return next;
}

function isClippingOverflow(el: Element) {
  const style = getComputedStyle(el);
  return [style.overflow, style.overflowX, style.overflowY].some(
    (value) => value === 'hidden' || value === 'clip' || value === 'auto' || value === 'scroll',
  );
}

function viewportMetrics() {
  const view = window.visualViewport;
  return {
    left: view?.offsetLeft ?? 0,
    top: view?.offsetTop ?? 0,
    width: view?.width ?? window.innerWidth,
    height: view?.height ?? window.innerHeight,
  };
}

/** Обрезаем мазок по шапке и overflow-предкам, чтобы выделение не «висело» поверх UI. */
function selectionClipBox(range: Range): SelectionRect {
  const header = document.querySelector('.topbar');
  const headerBottom = header instanceof HTMLElement ? header.getBoundingClientRect().bottom : 0;
  const view = viewportMetrics();
  let clip: SelectionRect = {
    left: view.left,
    top: Math.max(view.top, headerBottom),
    right: view.left + view.width,
    bottom: view.top + view.height,
  };

  const starts = [selectionNodeElement(range.startContainer), selectionNodeElement(range.endContainer)];
  const seen = new Set<Element>();
  for (const start of starts) {
    let el: Element | null = start;
    while (el) {
      if (!seen.has(el) && (isClippingOverflow(el) || el.classList.contains('faq-item__clip'))) {
        seen.add(el);
        const box = el.getBoundingClientRect();
        const next = clipRect(clip, { left: box.left, top: box.top, right: box.right, bottom: box.bottom });
        if (!next) return { left: 0, top: 0, right: 0, bottom: 0 };
        clip = next;
      }
      el = el.parentElement;
    }
  }
  return clip;
}

function brushNoise(index: number, n: number) {
  const x = Math.sin((index + 1) * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Catmull–Rom → cubic Bézier polyline (open). */
function smoothOpenPath(pts: BrushPoint[]) {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)}`;
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/** Soft tapered brush hair at a stroke end. */
function makeBrushWisp(
  side: 'left' | 'right',
  anchorX: number,
  y: number,
  length: number,
  rootHalf: number,
  tilt: number,
) {
  const tipX = side === 'left' ? anchorX - length : anchorX + length;
  const pull = length * 0.42;
  const midX = side === 'left' ? anchorX - pull : anchorX + pull;
  return [
    `M ${anchorX.toFixed(2)} ${(y - rootHalf).toFixed(2)}`,
    `Q ${midX.toFixed(2)} ${(y - rootHalf * 0.35 + tilt).toFixed(2)} ${tipX.toFixed(2)} ${(y + tilt).toFixed(2)}`,
    `Q ${midX.toFixed(2)} ${(y + rootHalf * 0.35 + tilt).toFixed(2)} ${anchorX.toFixed(2)} ${(y + rootHalf).toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Organic highlighter stroke: smooth uneven body + soft brush tips.
 * Deterministic per line index so the shape stays stable while selecting.
 */
function makeBrushPaths(rect: SelectionRect, index: number): BrushPath[] {
  const lineH = rect.bottom - rect.top;
  const rawW = rect.right - rect.left;
  if (rawW < 2 || lineH < 2) return [];

  const top = rect.top + lineH * 0.2;
  const bottom = rect.bottom - lineH * 0.1;
  const strokeH = Math.max(4, bottom - top);
  const padX = Math.min(5, strokeH * 0.32);
  const left = rect.left - padX;
  const right = rect.right + padX;
  const width = right - left;
  const amp = Math.min(1.6, strokeH * 0.05);
  const samples = Math.max(6, Math.min(32, Math.ceil(width / 20)));

  const edgeY = (t: number, edge: 0 | 1) => {
    const n1 = brushNoise(index, t * 11 + edge * 37);
    const n2 = brushNoise(index, t * 23 + edge * 61);
    const wave =
      Math.sin(t * Math.PI * 2.05 + index * 1.55 + edge) * amp * 0.5 +
      Math.sin(t * Math.PI * 4.6 + index * 0.8 + edge * 1.7) * amp * 0.32 +
      (n1 - 0.5) * amp * 0.45 +
      (n2 - 0.5) * amp * 0.22;
    // Softer mid-body undulation; keep ends calmer for clean tip blending.
    const envelope = 0.25 + 0.75 * Math.sin(Math.PI * t);
    const base = edge === 0 ? top : bottom;
    return base + wave * envelope;
  };

  const topPts: BrushPoint[] = [];
  const botPts: BrushPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    topPts.push({ x: left + width * t, y: edgeY(t, 0) });
    botPts.push({ x: left + width * (1 - t), y: edgeY(1 - t, 1) });
  }

  const tipLen = Math.min(12, Math.max(5.5, Math.min(width * 0.07, strokeH * 0.85)));
  const leftMidY = (topPts[0].y + botPts[botPts.length - 1].y) / 2;
  const rightMidY = (topPts[topPts.length - 1].y + botPts[0].y) / 2;
  const leftTip: BrushPoint = { x: left - tipLen * 0.62, y: leftMidY + (brushNoise(index, 3) - 0.5) * amp };
  const rightTip: BrushPoint = { x: right + tipLen * 0.62, y: rightMidY + (brushNoise(index, 5) - 0.5) * amp };

  // Closed silhouette: left tip → top edge → right tip → bottom edge → close.
  const outline: BrushPoint[] = [
    leftTip,
    { x: left + tipLen * 0.15, y: topPts[0].y - amp * 0.15 },
    ...topPts,
    { x: right - tipLen * 0.15, y: topPts[topPts.length - 1].y - amp * 0.1 },
    rightTip,
    { x: right - tipLen * 0.15, y: botPts[0].y + amp * 0.1 },
    ...botPts,
    { x: left + tipLen * 0.15, y: botPts[botPts.length - 1].y + amp * 0.15 },
    leftTip,
  ];

  const body: BrushPath = { d: `${smoothOpenPath(outline)} Z`, kind: 'body' };

  // 3 soft hairs per side — thick at the root, tapering into a brush tip.
  const wispSpecs = [
    { t: 0.22, len: 0.72, root: 0.38 },
    { t: 0.5, len: 1, root: 0.5 },
    { t: 0.78, len: 0.78, root: 0.4 },
  ] as const;
  const maxWisp = Math.min(10, tipLen * 0.95, strokeH * 0.7);
  const rootBase = Math.max(1.1, strokeH * 0.11);

  const wisps: BrushPath[] = wispSpecs.flatMap((spec, i) => {
    const yL = top + strokeH * spec.t + (brushNoise(index, 10 + i) - 0.5) * amp * 0.8;
    const yR = top + strokeH * spec.t + (brushNoise(index, 20 + i) - 0.5) * amp * 0.8;
    const tiltL = (brushNoise(index, 30 + i) - 0.5) * 1.2;
    const tiltR = (brushNoise(index, 40 + i) - 0.5) * 1.2;
    const len = maxWisp * spec.len;
    const root = rootBase * spec.root;
    return [
      { d: makeBrushWisp('left', left + 1.5, yL, len, root, tiltL), kind: 'wisp' as const },
      { d: makeBrushWisp('right', right - 1.5, yR, len, root, tiltR), kind: 'wisp' as const },
    ];
  });

  return [body, ...wisps];
}

function writeBrushPaths(group: SVGGElement, paths: BrushPath[]) {
  const ns = 'http://www.w3.org/2000/svg';
  group.replaceChildren();
  for (const path of paths) {
    const node = document.createElementNS(ns, 'path');
    node.setAttribute(
      'class',
      path.kind === 'wisp' ? 'selection-brush-path selection-brush-path--wisp' : 'selection-brush-path',
    );
    node.setAttribute('d', path.d);
    group.appendChild(node);
  }
}

function toLayerRect(rect: SelectionRect, layer: { left: number; top: number }): SelectionRect {
  return {
    left: rect.left - layer.left,
    top: rect.top - layer.top,
    right: rect.right - layer.left,
    bottom: rect.bottom - layer.top,
  };
}

function SelectionBrush() {
  const svgRef = useRef<SVGSVGElement>(null);
  const groupRef = useRef<SVGGElement>(null);

  useEffect(() => {
    let frame = 0;
    let follow = 0;
    let scheduled = false;

    const clearBrush = () => {
      document.documentElement.classList.remove('selection-brush-active');
      groupRef.current?.replaceChildren();
    };

    const syncLayer = () => {
      const svg = svgRef.current;
      if (!svg) return null;
      // 100% от fixed containing block; viewBox = фактический бокс слоя, без 100vh-растяжения
      svg.style.left = '0px';
      svg.style.top = '0px';
      svg.style.width = '100%';
      svg.style.height = '100%';
      const box = svg.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      return { left: box.left, top: box.top, width: box.width, height: box.height };
    };

    const paint = () => {
      scheduled = false;
      const group = groupRef.current;
      const layer = syncLayer();
      if (!group || !layer) return;

      const selection = document.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        clearBrush();
        return;
      }

      // Главная: обычный текст и AI можно выделять; заголовки, кнопки, видео — нет
      if (document.querySelector('.site-shell--home') && isHomeSelectionBlocked(selection)) {
        selection.removeAllRanges();
        clearBrush();
        return;
      }

      const range = selection.getRangeAt(0);
      const clip = selectionClipBox(range);
      const rects = Array.from(range.getClientRects())
        .filter((rect) => rect.width > 1 && rect.height > 1)
        .map((rect) =>
          clipRect(
            {
              left: rect.left,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
            },
            clip,
          ),
        )
        .filter((rect): rect is SelectionRect => rect !== null)
        .map((rect) => toLayerRect(rect, layer))
        .sort((a, b) => a.top - b.top || a.left - b.left);

      const lines: SelectionRect[] = [];
      for (const rect of rects) {
        const previous = lines.at(-1);
        if (
          previous &&
          Math.abs(previous.top - rect.top) < 3 &&
          rect.left <= previous.right + 8
        ) {
          previous.right = Math.max(previous.right, rect.right);
          previous.bottom = Math.max(previous.bottom, rect.bottom);
        } else {
          lines.push({ ...rect });
        }
      }

      document.documentElement.classList.add('selection-brush-active');
      if (lines.length === 0) {
        // Выделение живо, но целиком ушло под шапку / в закрытый аккордион — мазок прячем, native ::selection не возвращаем
        group.replaceChildren();
        return;
      }

      writeBrushPaths(group, lines.flatMap(makeBrushPaths));
    };

    const schedulePaint = () => {
      if (scheduled) return;
      scheduled = true;
      frame = requestAnimationFrame(paint);
    };

    const followSelection = () => {
      follow = 0;
      const selection = document.getSelection();
      paint();
      if (selection && !selection.isCollapsed) {
        follow = requestAnimationFrame(followSelection);
      }
    };

    const startFollow = () => {
      if (follow) return;
      follow = requestAnimationFrame(followSelection);
    };

    const onSelectionChange = () => {
      schedulePaint();
      startFollow();
    };

    const onViewportChange = () => {
      // Сразу после scroll: иначе мазок отстаёт на кадр и «висит», пока жест не закончится
      paint();
      startFollow();
    };

    document.addEventListener('selectionchange', onSelectionChange);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    window.visualViewport?.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('scroll', onViewportChange);

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(follow);
      document.removeEventListener('selectionchange', onSelectionChange);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
      window.visualViewport?.removeEventListener('scroll', onViewportChange);
      document.documentElement.classList.remove('selection-brush-active');
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      className="selection-brush-layer"
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      <defs>
        <filter
          id="selection-brush-soft"
          x="-8%"
          y="-35%"
          width="116%"
          height="170%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.018 0.06"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2.2"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <g ref={groupRef} filter="url(#selection-brush-soft)" />
    </svg>
  );
}

function Router() {
  const [location] = useLocation();
  const isPodbor = location === '/podbor';
  const pageRef = useRef(location === '/podbor' ? '/' : location);
  if (!isPodbor) pageRef.current = location;
  const pageLocation = isPodbor ? pageRef.current : location;
  const isHome = pageLocation === '/';
  const prevLocation = useRef(location);

  useEffect(() => {
    if (location !== '/podbor') rememberPodborReturn(location);
    applyRouteMeta(getRouteMeta(location, projects));
    trackPageView();
    startVisitTrail();
    noteVisit(location);

    const previous = prevLocation.current;
    prevLocation.current = location;
    const overlayToggle = location === '/podbor' || previous === '/podbor';

    let raf = 0;
    if (shouldFocusContactForm()) {
      raf = requestAnimationFrame(() => {
        if (!scrollContactFormIntoView()) {
          raf = requestAnimationFrame(() => {
            scrollContactFormIntoView();
          });
        }
      });
    } else if (!overlayToggle) {
      window.scrollTo(0, 0);
    }

    const onHashChange = () => {
      if (shouldFocusContactForm()) scrollContactFormIntoView();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [location]);

  return (
    <RoutedErrorBoundary>
      <Shell home={isHome} podbor={isPodbor}>
        <Switch location={pageLocation}>
          <Route path="/" component={Home} />
          <Route path="/services" component={Services} />
          <Route path="/projects" component={Projects} />
          <Route path="/projects/:slug">{(params) => <ProjectDetail slug={params.slug} />}</Route>
          <Route path="/about" component={About} />
          <Route path="/contact" component={Contact} />
          {LEGAL_DOCS.map((doc) => (
            <Route key={doc.path} path={doc.path}>{() => <LegalDocPage doc={doc} />}</Route>
          ))}
          <Route path="/rassrochka" component={InstallmentPage} />
          {LANDINGS.map((landing) => (
            <Route key={landing.path} path={landing.path}>{() => <LandingPage landing={landing} />}</Route>
          ))}
          <Route path="/404" component={NotFound} />
          <Route component={NotFound} />
        </Switch>
      </Shell>
    </RoutedErrorBoundary>
  );
}

function App({ ssrPath }: { ssrPath?: string }) {
  return (
    <>
      {ssrPath ? null : <SplashScreen />}
      <WouterRouter
        hook={useViewTransitionLocation}
        base={import.meta.env.BASE_URL.replace(/\/$/, '')}
        ssrPath={ssrPath}
      >
        <Router />
      </WouterRouter>
      {ssrPath ? null : <CookieBanner />}
      {ssrPath ? null : <SelectionBrush />}
    </>
  );
}

export default App;
