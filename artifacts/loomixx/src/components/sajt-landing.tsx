import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'wouter';
import { FaqList } from '@/components/home-faq';
import { TBankPaymentBlock } from '@/components/tbank-offers';
import { useTapActivate } from '@/hooks/use-tap-activate';
import { askLumik, LUMIK_CHOOSE_QUESTION } from '@/lib/ai-bridge';
import { openDiscussModal } from '@/lib/discuss-bridge';
import { PRICES, type Landing } from '@/landings';

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const EASE = [0.22, 1, 0.36, 1] as const;

type SajtOrbVars = CSSProperties & Record<`--sajt-orb-${string}`, string>;

function hashSeed(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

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

/** Стабильная «случайная» раскладка: одинакова на SSR и клиенте, разная у каждой карточки. */
function sajtProductOrbStyle(id: string): SajtOrbVars {
  const rand = mulberry32(0x9e3779b9 ^ hashSeed(id));
  const lerp = (min: number, max: number) => min + rand() * (max - min);
  const zones = shuffleWith([
    { left: () => lerp(-26, 4), top: () => lerp(-30, 6) },
    { left: () => lerp(54, 82), top: () => lerp(-28, 8) },
    { left: () => lerp(-24, 6), top: () => lerp(52, 78) },
    { left: () => lerp(52, 80), top: () => lerp(50, 76) },
    { left: () => lerp(22, 48), top: () => lerp(-26, 4) },
    { left: () => lerp(18, 50), top: () => lerp(54, 80) },
  ], rand);
  const [a, b] = zones;
  return {
    '--sajt-orb-a-left': `${a.left().toFixed(1)}%`,
    '--sajt-orb-a-top': `${a.top().toFixed(1)}%`,
    '--sajt-orb-a-size': `${Math.round(lerp(168, 228))}px`,
    '--sajt-orb-a-blur': `${Math.round(lerp(34, 48))}px`,
    '--sajt-orb-b-left': `${b.left().toFixed(1)}%`,
    '--sajt-orb-b-top': `${b.top().toFixed(1)}%`,
    '--sajt-orb-b-size': `${Math.round(lerp(142, 198))}px`,
    '--sajt-orb-b-blur': `${Math.round(lerp(32, 46))}px`,
  };
}

const PRODUCTS = [
  {
    id: 'landing',
    title: 'Лендинг',
    text: 'Продающая страница для вашего продукта',
    image: 'assets/sajt/landing.webp',
    imageAlt: 'Ноутбук с макетом лендинга',
    price: PRICES.landing,
    term: '1–2 недели',
    details:
      'Одностраничный сайт под продукт, услугу или акцию: сильный первый экран, понятная структура и форма заявки. Подходит, когда нужно быстро проверить спрос и начать получать обращения.',
    includes: ['Структура и тексты', 'Уникальный дизайн', 'Адаптив и форма заявки', 'SEO-основа и запуск'],
  },
  {
    id: 'shop',
    title: 'Интернет-магазин',
    text: 'Продажи онлайн без ограничений',
    image: 'assets/sajt/shop.webp',
    imageAlt: 'Ноутбук с витриной интернет-магазина',
    price: PRICES.shop,
    term: 'по объёму каталога',
    details:
      'Каталог товаров или услуг с фильтрами, поиском и оформлением заказа. Собираем витрину под ваш ассортимент, а не шаблонный магазин.',
    includes: ['Каталог и карточки', 'Корзина и заказ', 'Админ-панель при необходимости', 'Оплата и уведомления'],
  },
  {
    id: 'corporate',
    title: 'Корпоративный сайт',
    text: 'Имидж и доверие для вашего бизнеса',
    image: 'assets/sajt/corporate.webp',
    imageAlt: 'Ноутбук с корпоративным сайтом',
    price: PRICES.corporate,
    term: 'по объёму страниц',
    details:
      'Многостраничный сайт компании: услуги, цены, команда, отзывы и контакты. Как в кейсе стоматологии Estetic Smile — чтобы клиенту было легко выбрать и записаться.',
    includes: ['Карта страниц', 'Дизайн разделов', 'Адаптив и скорость', 'Заявки и аналитика'],
  },
  {
    id: 'webapp',
    title: 'Веб-приложение',
    text: 'Сложные решения для ваших задач',
    image: 'assets/sajt/webapp.webp',
    imageAlt: 'Ноутбук с интерфейсом веб-приложения',
    price: PRICES.webApp,
    term: 'по сценариям',
    details:
      'Личный кабинет, запись, учёт или внутренний сервис — продукт, в котором пользователь что-то делает, а не только читает. Если задача ближе к CRM, подскажем этот формат отдельно.',
    includes: ['Сценарии и роли', 'Интерфейсы', 'Интеграции', 'Запуск и передача доступов'],
    href: '/services/veb-prilozheniya',
  },
] as const;

const ADVANTAGES = [
  { image: 'assets/sajt/team.webp', title: 'Опытная команда', text: 'Дизайн и разработка в одном диалоге, без менеджеров-посредников.' },
  { image: 'assets/sajt/support.webp', title: 'Поддержка', text: 'После запуска остаёмся на связи: серверы, правки и развитие продукта.' },
  { image: 'assets/sajt/quality.webp', title: 'Гарантия качества', text: 'Продумываем состояния, адаптив и детали, которыми пользуются каждый день.' },
  { image: 'assets/sajt/start.webp', title: 'Быстрый старт', text: 'Простой лендинг — 1–2 недели. Можно начать с нужного объёма, без лишнего.' },
] as const;

function RollingDigits({ value }: { value: number }) {
  const digits = String(value).padStart(3, '0').split('');
  return (
    <span className="sajt-roll" aria-hidden="true">
      {digits.map((digit, index) => (
        <span className="sajt-roll__col" key={`${index}-${digits.length}`}>
          <span className="sajt-roll__strip" style={{ transform: `translateY(-${Number(digit) * 10}%)` }}>
            {Array.from({ length: 10 }, (_, n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

function ConversionBadge() {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(reduceMotion ? 247 : 0);

  useEffect(() => {
    if (reduceMotion) {
      setValue(247);
      return;
    }
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const started = performance.now();
        const duration = 1700;
        const tick = (now: number) => {
          const t = Math.min(1, (now - started) / duration);
          const eased = 1 - (1 - t) ** 3;
          setValue(Math.round(eased * 247));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.45 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [reduceMotion]);

  return (
    <div className="sajt-convert" ref={ref} aria-label="Рост конверсии 247%">
      <span className="sajt-convert__label">Рост конверсии</span>
      <strong className="sajt-convert__value">
        +<RollingDigits value={value} />%
      </strong>
    </div>
  );
}

function ProductCard({
  product,
  open,
  onToggle,
}: {
  product: (typeof PRODUCTS)[number];
  open: boolean;
  onToggle: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const tap = useTapActivate(onToggle);
  return (
    <article
      className={`sajt-product${open ? ' is-open' : ''}`}
      style={sajtProductOrbStyle(product.id)}
      {...tap}
    >
      <div className="sajt-product__art">
        <img src={`${ASSET_BASE}${product.image}`} alt={product.imageAlt} width={493} height={326} loading="lazy" decoding="async" />
      </div>
      <div className="sajt-product__body">
        <div>
          <h3>{product.title}</h3>
          <p>{product.text}</p>
        </div>
        <button
          type="button"
          className="sajt-product__toggle"
          aria-expanded={open}
          aria-controls={`sajt-product-${product.id}`}
          data-testid={`sajt-product-${product.id}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
        >
          <ArrowDown size={16} aria-hidden="true" />
          <span className="sr-only">{open ? 'Свернуть описание' : 'Показать подробности'}</span>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={`sajt-product-${product.id}`}
            className="sajt-product__more"
            initial={reduceMotion ? false : { height: 0, opacity: 0, scale: 0.92 }}
            animate={{ height: 'auto', opacity: 1, scale: 1 }}
            exit={reduceMotion ? undefined : { height: 0, opacity: 0, scale: 0.96 }}
            transition={{ duration: reduceMotion ? 0 : 0.42, ease: EASE }}
            style={{ transformOrigin: 'top center' }}
          >
            <div className="sajt-product__more-inner">
              <p>{product.details}</p>
              <dl>
                <div><dt>Срок</dt><dd>{product.term}</dd></div>
                <div><dt>Стоимость</dt><dd>{product.price}</dd></div>
              </dl>
              <ul>
                {product.includes.map((item) => <li key={item}>{item}</li>)}
              </ul>
              {'href' in product && product.href ? (
                <Link href={product.href} className="sajt-product__link">Подробнее о веб-приложениях <ArrowUpRight size={14} /></Link>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}

function AdvantageCard({
  item,
  open,
  onOpen,
  onClose,
}: {
  item: (typeof ADVANTAGES)[number];
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  return (
    <article
      className={`sajt-advantage${open ? ' is-open' : ''}`}
      onMouseEnter={onOpen}
      onMouseLeave={onClose}
    >
      <button
        type="button"
        className="sajt-advantage__hit"
        aria-label={item.title}
        aria-expanded={open}
        aria-describedby={open ? `sajt-advantage-${item.title}` : undefined}
        onClick={onOpen}
        onFocus={onOpen}
        onBlur={(event) => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) onClose();
        }}
      >
        <img src={`${ASSET_BASE}${item.image}`} alt={item.title} width={312} height={151} loading="lazy" decoding="async" />
      </button>
      <p id={`sajt-advantage-${item.title}`} className="sajt-advantage__text">{item.text}</p>
    </article>
  );
}

export function SajtLanding({
  landing,
  casesSlot,
  relatedSlot,
}: {
  landing: Landing;
  casesSlot: ReactNode;
  relatedSlot: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [advantageId, setAdvantageId] = useState<string | null>(null);
  const advantagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!advantageId) return;
    const close = () => setAdvantageId(null);
    const onPointerDown = (event: PointerEvent) => {
      const root = advantagesRef.current;
      if (root && event.target instanceof Node && root.contains(event.target)) return;
      close();
    };
    window.addEventListener('scroll', close, { capture: true, passive: true });
    window.addEventListener('wheel', close, { capture: true, passive: true });
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', close, { capture: true });
      window.removeEventListener('wheel', close, { capture: true });
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [advantageId]);

  return (
    <main className="container-wide landing landing--sajt">
      <section className="sajt-hero">
        <div className="sajt-hero__copy">
          <Link href="/services" className="back-link"><ArrowLeft size={15} />Все услуги</Link>
          <p className="sajt-hero__eyebrow">Разработка сайтов</p>
          <h1>Сайты и<br /><em>лендинги</em></h1>
          <p className="page-lead">Современные сайты, которые привлекают клиентов, продают и развивают ваш бизнес.</p>
          <div className="sajt-hero__actions">
            <button type="button" className="hero-cta" onClick={(event) => openDiscussModal(event.currentTarget)}>Обсудить проект <ArrowUpRight size={16} /></button>
          </div>
        </div>
        <div className="sajt-hero__art">
          <span className="sajt-blob sajt-blob--a" aria-hidden="true" />
          <span className="sajt-blob sajt-blob--b" aria-hidden="true" />
          <img src={`${ASSET_BASE}assets/sajt/hero.webp`} alt="Ноутбук с сайтом для бизнеса" width={479} height={326} decoding="async" />
          <ConversionBadge />
        </div>
      </section>

      <section className="landing-section" id="sajt-offers">
        <div className="sajt-section-head">
          <h2 className="section-title">Какой сайт подойдет для Вашей задачи?</h2>
        </div>
        <div className="sajt-products">
          {PRODUCTS.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              open={openId === product.id}
              onToggle={() => setOpenId((current) => (current === product.id ? null : product.id))}
            />
          ))}
        </div>
      </section>

      <section className="sajt-lumik">
        <div>
          <h2>Не знаете, что выбрать?</h2>
          <p>Просто спросите у Люмика — вашего личного ИИ-помощника. Он предложит пройти Подбор и поможет понять подходящий формат.</p>
        </div>
        <button
          type="button"
          className="hero-cta"
          data-testid="button-ask-lumik"
          onClick={() => askLumik(LUMIK_CHOOSE_QUESTION)}
        >
          Спросить Люмика <ArrowRight size={16} />
        </button>
      </section>

      <section className="landing-section">
        <h2 className="section-title">Наши преимущества</h2>
        <div className="sajt-advantages" ref={advantagesRef}>
          {ADVANTAGES.map((item) => (
            <AdvantageCard
              key={item.title}
              item={item}
              open={advantageId === item.title}
              onOpen={() => setAdvantageId(item.title)}
              onClose={() => setAdvantageId((current) => (current === item.title ? null : current))}
            />
          ))}
        </div>
      </section>

      {casesSlot}

      <section className="landing-section">
        <h2 className="section-title">Как проходит работа</h2>
        <ol className="landing-steps">
          {landing.steps.map((step, index) => (
            <li key={step.title}><span className="service-number">{String(index + 1).padStart(2, '0')}</span><h3>{step.title}</h3><p>{step.text}</p></li>
          ))}
        </ol>
      </section>

      <TBankPaymentBlock title="Уникальная возможность" />

      <section className="landing-section">
        <h2 className="section-title">Частые вопросы</h2>
        <FaqList items={landing.faq} heading="h3" />
      </section>

      {relatedSlot}

      <div className="landing-section"><div className="cta-band"><div><h2>Есть мысль, которой пора стать продуктом?</h2><p>Расскажите, что хотите изменить. Начнём с короткого разговора о вашей задаче.</p></div><Link href="/contact#form" className="hero-cta" data-testid="link-cta-contact">Начать разговор <ArrowUpRight size={16} /></Link></div></div>
    </main>
  );
}
