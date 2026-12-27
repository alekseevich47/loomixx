import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { aiChat } from '@workspace/api-client-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronUp, X } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { AiWidgets } from '@/components/ai-widgets';
import { isInternalAiHref, parseAiAnswer } from '@/lib/ai-widgets';
import { AI_ASK_EVENT, AI_BRIEF_EVENT, AI_OPEN_EVENT } from '@/lib/ai-bridge';

export const AI_PLACEHOLDERS = [
  'Здравствуйте, я Ваш AI-ассистент - Люмик.',
  'Помогу с вопросами об услугах, сроках и том, как мы работаем.',
  'Сколько стоит сайт под ключ?',
  'Какие сроки на веб-приложение?',
  'Делаете мобильные приложения?',
  'Можно ли стартовать с небольшого MVP?',
] as const;

export const AI_CONTACT = {
  telegram: '@alekseevich47',
  telegramUrl: 'https://t.me/alekseevich47',
  email: 'loomixx.dev@yandex.ru',
  emailUrl: 'mailto:loomixx.dev@yandex.ru',
} as const;

export const AI_LOADING_PHRASES = [
  'Мегамозг заканчивает взлом «Пентагона» и спешит к Вам на помощь...',
  'Собираем пиксели в очередь — почти готово...',
  'Перехват сигнала от дизайнера-ежа… ещё секунда...',
  'Ищем ответ между Figma и продом...',
  'Варим свежий CSS на медленном огне...',
  'Гоняем баги по кругу, пока не выберут мирную профессию...',
  'Спрашиваем у кота-продакта и тихо уточняем у босса...',
  'Разогреваем нейросеть в микроволновке на средней мощности...',
  'Переводим «сделайте красиво» на язык инженеров...',
  'Чиним капчу от космоса — почти прошли...',
  'Склеиваем JSX скотчем и хорошим настроением...',
  'Договариваемся с сервером, чтобы он не был вредным...',
  'Ищем кнопку «сделать хорошо» — она точно где-то была...',
  'Калибруем чувство вкуса по шкале slime...',
] as const;

function shuffleLoadingOrder(): number[] {
  const order = AI_LOADING_PHRASES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  return order;
}

const SUGGESTIONS_HOME = [
  'Не знаю, что выбрать',
  'Сколько стоит сайт?',
  'Какие сроки?',
  'Какие проекты в портфолио?',
  'Хочу, чтобы перезвонили',
  'Нужен MVP — с чего начать?',
] as const;

const SUGGESTIONS_BY_PATH: Record<string, readonly string[]> = {
  '/': SUGGESTIONS_HOME,
  '/services': [
    'Не знаю, что выбрать',
    'Что входит в дизайн сайта?',
    'Чем веб-приложение отличается от сайта?',
    'Делаете мобильные приложения?',
    'Сколько стоят услуги?',
  ],
  '/projects': [
    'Какие проекты уже в портфолио?',
    'Можете сделать похожий проект?',
    'В каких нишах работаете?',
    'Сколько длится типовой проект?',
    'Можно посмотреть другие работы?',
  ],
  '/about': [
    'Кто в команде?',
    'Как вы работаете с заказчиком?',
    'Где вы находитесь?',
    'Берёте проекты из других городов?',
    'С чего начать сотрудничество?',
  ],
  '/contact': [
    'Хочу, чтобы перезвонили',
    'Как быстро отвечаете?',
    'Можно связаться в Telegram?',
    'Нужен бриф перед стартом?',
    'Работаете по договору?',
  ],
};

const TYPE_MS = 42;
const DELETE_MS = 28;
const HOLD_MS = 1600;
const GAP_MS = 420;
/** 2 строки сразу — без скачка при первом переносе: padding 10+10 + 14px * 1.45 * 2 */
const INPUT_MIN_PX = Math.round(20 + 14 * 1.45 * 2);
/** 3 видимые строки: padding 10+10 + 14px * 1.45 * 3 */
const INPUT_MAX_PX = Math.round(20 + 14 * 1.45 * 3);
const LOADING_ROTATE_MS = 2200;
const HINT_DELAY_MS = 3000;
const HINT_VISIBLE_MS = 5000;
const NUDGE_EVERY_MS = 5000;
const EASE = [0.22, 1, 0.36, 1] as const;
/** История диалога до закрытия вкладки */
const AI_HISTORY_KEY = 'loomixx-ai-history';
const AI_HISTORY_MAX = 40;

type AiRole = 'user' | 'assistant';
type AiMessage = { id: string; role: AiRole; text: string };

function newAiMessageId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readAiHistory(): AiMessage[] {
  try {
    const raw = sessionStorage.getItem(AI_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AiMessage => {
        if (!item || typeof item !== 'object') return false;
        const row = item as Record<string, unknown>;
        return (
          typeof row.id === 'string' &&
          (row.role === 'user' || row.role === 'assistant') &&
          typeof row.text === 'string' &&
          row.text.length > 0
        );
      })
      .slice(-AI_HISTORY_MAX);
  } catch {
    return [];
  }
}

function writeAiHistory(messages: AiMessage[]) {
  try {
    sessionStorage.setItem(AI_HISTORY_KEY, JSON.stringify(messages.slice(-AI_HISTORY_MAX)));
  } catch {
    /* sessionStorage unavailable / quota */
  }
}

const PODBOR_CARD_WIDGET = JSON.stringify([
  {
    type: 'card',
    href: '/podbor',
    title: 'Подбор',
    description: 'Несколько вопросов — и рекомендации под ваш бизнес',
  },
]);

const CALLBACK_FORM_WIDGET = JSON.stringify([
  {
    type: 'form',
    intent: 'callback',
    title: 'Оставьте контакты — Николай свяжется с вами',
    fields: [
      { id: 'name', label: 'Имя', kind: 'text', placeholder: 'Как к вам обращаться' },
      { id: 'phone', label: 'Телефон', kind: 'tel', placeholder: '+7 …' },
    ],
    submitLabel: 'Отправить заявку',
  },
]);

/** Локальный fallback, если API недоступен. */
function briefConclusion(question: string): string {
  const text = question.toLowerCase();
  const wantsHuman = /человек|босс|никола|связ|позвон/.test(text);
  let format = 'лендинг';
  let price = 'от 15 000 ₽';
  if (/магазин|каталог|корзин/.test(text)) {
    format = 'интернет-магазин';
    price = 'от 30 000 ₽';
  } else if (/корпоратив|компан|имидж/.test(text)) {
    format = 'корпоративный сайт';
    price = 'от 35 000 ₽';
  } else if (/веб-приложен|кабинет|crm|сервис/.test(text)) {
    format = 'веб-приложение';
    price = 'от 50 000 ₽';
  } else if (/лендинг|заявк|продаж|акци/.test(text)) {
    format = 'лендинг';
    price = 'от 15 000 ₽';
  }
  const handoff = wantsHuman
    ? `\n\nМогу сразу передать задачу Николаю — оставьте контакты.\n\n\`\`\`loomixx-ui\n${CALLBACK_FORM_WIDGET}\n\`\`\``
    : `\n\nЕсли задача нестандартная, напишите моему боссу в Telegram ${AI_CONTACT.telegram} или оставьте контакты.\n\n\`\`\`loomixx-ui\n${CALLBACK_FORM_WIDGET}\n\`\`\``;
  return `По вашим ответам ближе всего **${format}**, ориентир ${price}. Точный объём зависит от страниц и функций.${handoff}`;
}

function isPodborPath(path?: string): boolean {
  return path === '/podbor' || Boolean(path?.startsWith('/podbor?'));
}

export function looksUnsureOfChoice(question: string): boolean {
  const q = question.toLowerCase();
  return /не знаю,?\s*что (выбрать|хочу|нужно)|не знаю,?\s*(какой|какое)|помоги выбрать|что выбрать|не уверен[аы]?,?\s*(что|какой|какое)|не понимаю,?\s*(что|какой)|какой (сайт|формат|вариант|продукт) (мне )?(выбрать|нужен|нужно|подойд|лучше)/.test(
    q,
  );
}

function answerOffersPodbor(answer: string): boolean {
  return /(?:href"\s*:\s*"\/podbor"|]\(\/podbor(?:[?#][^)]*)?\))/.test(answer);
}

function answerHasBriefForm(answer: string): boolean {
  return /"intent"\s*:\s*"brief"/.test(answer);
}

function podborOfferReply(): string {
  return (
    `Если пока неясно, что именно нужно, пройдите **Подбор** — несколько вопросов, и появятся рекомендации под ваш бизнес. Можно и просто описать задачу здесь.\n\n` +
    `\`\`\`loomixx-ui\n${PODBOR_CARD_WIDGET}\n\`\`\``
  );
}

function alreadyInPodborReply(): string {
  return 'Вы уже в **Подборе**. Ответьте на вопросы на экране — так проще подобрать формат. Если удобнее словами, напишите, какой у вас бизнес и какая цель.';
}

/** Если человек не знает, что выбрать — в ответе должна быть ссылка на /podbor. */
export function ensurePodborOffer(question: string, answer: string, path?: string): string {
  if (question.includes('Ответы на вопросы Люмика')) return answer;
  if (!looksUnsureOfChoice(question)) return answer;
  if (isPodborPath(path)) {
    if (answerHasBriefForm(answer) || !answer.trim()) return alreadyInPodborReply();
    return answer;
  }
  if (answerHasBriefForm(answer)) return podborOfferReply();
  if (answerOffersPodbor(answer)) return answer;
  const trimmed = answer.trim();
  if (!trimmed) return podborOfferReply();
  return `${trimmed}\n\nЕсли хотите пройти короткий подбор:\n\n\`\`\`loomixx-ui\n${PODBOR_CARD_WIDGET}\n\`\`\``;
}

export function buildAiFallbackReply(question?: string, path?: string): string {
  const raw = question || '';
  const q = raw.toLowerCase();
  if (raw.includes('Ответы на вопросы Люмика')) {
    return briefConclusion(raw);
  }
  if (looksUnsureOfChoice(raw)) {
    return isPodborPath(path) ? alreadyInPodborReply() : podborOfferReply();
  }
  if (/перезвон|связ|заявк|контакт|позвон|напишите мне|оставьте заявку/.test(q)) {
    return (
      `Конечно! Оставьте имя и телефон — заявка уйдёт моему боссу Николаю на почту.\n\n` +
      `\`\`\`loomixx-ui\n${CALLBACK_FORM_WIDGET}\n\`\`\``
    );
  }
  return (
    `Пока я не могу ответить на этот вопрос подробно. ` +
    `Напишите моему боссу в Telegram ${AI_CONTACT.telegram} или на почту ${AI_CONTACT.email} — подскажем по услугам, срокам и формату.`
  );
}

/** LLM часто рвёт markdown-ссылку переносом: `[текст]\n(url)` → `[текст](url)`. */
function normalizeAiMarkdown(text: string): string {
  return text.replace(/\]\s*\n\s*\(/g, '](');
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const pattern =
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/(?!\/)[^)\s]*)\)|\*\*([^*]+)\*\*|(@alekseevich47|loomixx\.dev@yandex\.ru)/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(<span key={`${keyPrefix}-t${i++}`}>{text.slice(last, match.index)}</span>);
    }

    if (match[1] && match[2]) {
      const href = match[2];
      if (isInternalAiHref(href)) {
        nodes.push(
          <Link key={`${keyPrefix}-a${i++}`} href={href}>
            {match[1]}
          </Link>,
        );
      } else if (/^https?:\/\//i.test(href)) {
        nodes.push(
          <a key={`${keyPrefix}-a${i++}`} href={href} target="_blank" rel="noreferrer">
            {match[1]}
          </a>,
        );
      } else {
        nodes.push(<span key={`${keyPrefix}-t${i++}`}>{match[0]}</span>);
      }
    } else if (match[3]) {
      nodes.push(<strong key={`${keyPrefix}-b${i++}`}>{match[3]}</strong>);
    } else if (match[4] === AI_CONTACT.telegram) {
      nodes.push(
        <a key={`${keyPrefix}-tg${i++}`} href={AI_CONTACT.telegramUrl} target="_blank" rel="noreferrer">
          {AI_CONTACT.telegram}
        </a>,
      );
    } else if (match[4] === AI_CONTACT.email) {
      nodes.push(
        <a key={`${keyPrefix}-em${i++}`} href={AI_CONTACT.emailUrl}>
          {AI_CONTACT.email}
        </a>,
      );
    }

    last = match.index + match[0].length;
  }

  if (last < text.length) {
    nodes.push(<span key={`${keyPrefix}-t${i++}`}>{text.slice(last)}</span>);
  }

  return nodes;
}

function AiReplyText({ text }: { text: string }) {
  const normalized = normalizeAiMarkdown(text);
  return <>{renderInlineMarkdown(normalized, 'ai')}</>;
}

function AiAssistantMessage({ id, text }: { id: string; text: string }) {
  const { text: body, widgets } = parseAiAnswer(text);
  return (
    <>
      {body ? (
        <div className="ai-msg-body">
          <AiReplyText text={body} />
        </div>
      ) : null}
      <AiWidgets widgets={widgets} messageId={id} />
    </>
  );
}

export function suggestionsForPath(path: string): readonly string[] {
  if (path.startsWith('/projects')) return SUGGESTIONS_BY_PATH['/projects'] ?? SUGGESTIONS_HOME;
  return SUGGESTIONS_BY_PATH[path] ?? SUGGESTIONS_HOME;
}

function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`ai-brand-mark ${className}`.trim()} aria-hidden="true">
      l
    </span>
  );
}

function useTypewriterPlaceholder(phrases: readonly string[], enabled: boolean) {
  const reduceMotion = useReducedMotion();
  // Старт пустой: полный текст не должен мелькать до первой печати после открытия панели
  const [text, setText] = useState('');

  useEffect(() => {
    if (!enabled) {
      setText('');
      return;
    }
    if (reduceMotion) {
      setText(phrases[0] ?? '');
      return;
    }

    let cancelled = false;
    let timeoutId = 0;
    let index = 0;
    let current = '';
    let deleting = false;

    setText('');

    const tick = () => {
      if (cancelled) return;
      const full = phrases[index] ?? '';

      if (!deleting) {
        current = full.slice(0, current.length + 1);
        setText(current);
        if (current === full) {
          timeoutId = window.setTimeout(() => {
            deleting = true;
            tick();
          }, HOLD_MS);
          return;
        }
        timeoutId = window.setTimeout(tick, TYPE_MS);
        return;
      }

      current = full.slice(0, Math.max(0, current.length - 1));
      setText(current);
      if (current.length === 0) {
        deleting = false;
        index = (index + 1) % phrases.length;
        timeoutId = window.setTimeout(tick, GAP_MS);
        return;
      }
      timeoutId = window.setTimeout(tick, DELETE_MS);
    };

    // Небольшая пауза после mount/open — затем печать с пустой строки
    timeoutId = window.setTimeout(tick, GAP_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [enabled, phrases, reduceMotion]);

  return text;
}

function useLoadingPhrase(active: boolean) {
  const reduceMotion = useReducedMotion();
  const orderRef = useRef<number[]>([]);
  const cursorRef = useRef(0);
  const [phrase, setPhrase] = useState<string>(() => AI_LOADING_PHRASES[0]!);

  useEffect(() => {
    if (!active) return;

    orderRef.current = shuffleLoadingOrder();
    cursorRef.current = 0;
    const first = orderRef.current[0] ?? 0;
    setPhrase(AI_LOADING_PHRASES[first] ?? AI_LOADING_PHRASES[0]!);

    if (reduceMotion) return;

    const id = window.setInterval(() => {
      cursorRef.current += 1;
      if (cursorRef.current >= orderRef.current.length) {
        const prevLast = orderRef.current.at(-1);
        let next = shuffleLoadingOrder();
        // не повторяем ту же фразу сразу на стыке колод
        if (next[0] === prevLast && next.length > 1) {
          const swapWith = 1 + Math.floor(Math.random() * (next.length - 1));
          const tmp = next[0]!;
          next[0] = next[swapWith]!;
          next[swapWith] = tmp;
        }
        orderRef.current = next;
        cursorRef.current = 0;
      }
      const idx = orderRef.current[cursorRef.current] ?? 0;
      setPhrase(AI_LOADING_PHRASES[idx] ?? AI_LOADING_PHRASES[0]!);
    }, LOADING_ROTATE_MS);

    return () => window.clearInterval(id);
  }, [active, reduceMotion]);

  return phrase;
}

function readEditableText(el: HTMLElement) {
  return (el.innerText || '').replace(/\u00a0/g, ' ').replace(/\n$/, '');
}

function inputMinPx(el: HTMLElement) {
  const cssMin = parseFloat(getComputedStyle(el).minHeight);
  return Number.isFinite(cssMin) && cssMin > 0 ? cssMin : INPUT_MIN_PX;
}

function inputMaxPx(el: HTMLElement) {
  const cssMax = parseFloat(getComputedStyle(el).maxHeight);
  return Number.isFinite(cssMax) && cssMax > 0 ? cssMax : INPUT_MAX_PX;
}

function autosizeEditable(el: HTMLElement | null) {
  if (!el) return;
  const minPx = inputMinPx(el);
  const maxPx = inputMaxPx(el);
  el.style.height = 'auto';
  el.style.height = `${Math.min(Math.max(el.scrollHeight, minPx), maxPx)}px`;
}

function mergeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === 'function') ref(node);
      else (ref as { current: T | null }).current = node;
    }
  };
}

type ScrollThumb = { top: number; height: number; visible: boolean };

/** Кастомный скролл: нативный скрыт, proximity-зона + drag без выделения. */
function useAiScrollRail(syncKey: unknown) {
  const viewportRef = useRef<HTMLElement | null>(null);
  const [thumb, setThumb] = useState<ScrollThumb>({ top: 0, height: 0, visible: false });

  const sync = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const overflow = scrollHeight > clientHeight + 1;
    if (!overflow) {
      setThumb((prev) => (prev.visible ? { top: 0, height: 0, visible: false } : prev));
      return;
    }
    const ratio = clientHeight / scrollHeight;
    const height = Math.max(18, clientHeight * ratio);
    const maxTop = clientHeight - height;
    const top = maxTop <= 0 ? 0 : (scrollTop / (scrollHeight - clientHeight)) * maxTop;
    setThumb({ top, height, visible: true });
  }, []);

  useLayoutEffect(() => {
    sync();
  }, [sync, syncKey]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onScroll = () => sync();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro?.disconnect();
    };
  }, [sync, syncKey]);

  return { viewportRef, thumb, sync };
}

function clearDomSelection() {
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed) selection.removeAllRanges();
}

function AiScrollBox({
  children,
  className = '',
  viewportClassName = '',
  syncKey,
}: {
  children: ReactNode;
  className?: string;
  viewportClassName?: string;
  syncKey?: unknown;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startScroll: number } | null>(null);
  const { viewportRef, thumb, sync } = useAiScrollRail(syncKey);
  const [near, setNear] = useState(false);
  const [dragging, setDragging] = useState(false);

  const scrollFromRailY = useCallback((clientY: number) => {
    const viewport = viewportRef.current;
    const rail = railRef.current;
    if (!viewport || !rail) return;
    const { scrollHeight, clientHeight } = viewport;
    const maxScroll = scrollHeight - clientHeight;
    if (maxScroll <= 0) return;
    const railRect = rail.getBoundingClientRect();
    const thumbH = Math.max(18, (clientHeight / scrollHeight) * railRect.height);
    const y = clientY - railRect.top - thumbH / 2;
    const maxTop = Math.max(1, railRect.height - thumbH);
    viewport.scrollTop = (Math.min(Math.max(y, 0), maxTop) / maxTop) * maxScroll;
  }, [viewportRef]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      const viewport = viewportRef.current;
      const rail = railRef.current;
      if (!drag || !viewport || !rail || event.pointerId !== drag.pointerId) return;
      event.preventDefault();
      clearDomSelection();
      const { scrollHeight, clientHeight } = viewport;
      const maxScroll = scrollHeight - clientHeight;
      if (maxScroll <= 0) return;
      const railH = rail.getBoundingClientRect().height;
      const thumbH = Math.max(18, (clientHeight / scrollHeight) * railH);
      const track = Math.max(1, railH - thumbH);
      const delta = ((event.clientY - drag.startY) / track) * maxScroll;
      viewport.scrollTop = Math.min(Math.max(drag.startScroll + delta, 0), maxScroll);
    };
    const onUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      setDragging(false);
      document.body.classList.remove('ai-scroll-dragging');
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.classList.remove('ai-scroll-dragging');
    };
  }, [dragging, viewportRef]);

  const onRailPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    clearDomSelection();
    const viewport = viewportRef.current;
    if (!viewport) return;
    const target = event.target as HTMLElement;
    const onThumb = target.classList.contains('ai-scroll-thumb');
    if (!onThumb) scrollFromRailY(event.clientY);
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startScroll: viewport.scrollTop,
    };
    setDragging(true);
    document.body.classList.add('ai-scroll-dragging');
    railRef.current?.setPointerCapture?.(event.pointerId);
  };

  const onHostPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const host = hostRef.current;
    if (!host || !thumb.visible) {
      if (near) setNear(false);
      return;
    }
    const rect = host.getBoundingClientRect();
    const distFromRight = rect.right - event.clientX;
    setNear(distFromRight >= 0 && distFromRight <= 18);
  };

  return (
    <div
      ref={hostRef}
      className={`ai-scroll-host${near || dragging ? ' is-scroll-near' : ''}${dragging ? ' is-scroll-dragging' : ''} ${className}`.trim()}
      onPointerMove={onHostPointerMove}
      onPointerLeave={() => {
        if (!dragging) setNear(false);
      }}
    >
      <div
        ref={viewportRef as Ref<HTMLDivElement>}
        className={`ai-scroll-viewport ${viewportClassName}`.trim()}
        onScroll={sync}
      >
        {children}
      </div>
      {thumb.visible ? (
        <div
          ref={railRef}
          className="ai-scroll-rail"
          aria-hidden="true"
          onPointerDown={onRailPointerDown}
        >
          <div
            className="ai-scroll-thumb"
            style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
          />
        </div>
      ) : null}
    </div>
  );
}

type AiPanelProps = {
  suggestions: readonly string[];
  path?: string;
  autoFocus?: boolean;
  seedQuestion?: string | null;
  onSeedConsumed?: () => void;
  onClose?: () => void;
};

function AiPanel({ suggestions, path, autoFocus = false, seedQuestion = null, onSeedConsumed, onClose }: AiPanelProps) {
  const [value, setValue] = useState('');
  const [messages, setMessages] = useState<AiMessage[]>(() => readAiHistory());
  const [busy, setBusy] = useState(false);
  const [bubbling, setBubbling] = useState(false);
  const [picksOpen, setPicksOpen] = useState(false);
  const editableRef = useRef<HTMLDivElement>(null);
  const placeholderRef = useRef<HTMLSpanElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const latestReplyRef = useRef<HTMLDivElement>(null);
  const {
    viewportRef: inputScrollRef,
    thumb: inputThumb,
    sync: syncInputScroll,
  } = useAiScrollRail(value);
  const showPlaceholder = value.trim().length === 0;
  const placeholder = useTypewriterPlaceholder(AI_PLACEHOLDERS, showPlaceholder);
  const loadingPhrase = useLoadingPhrase(busy);
  const showThread = messages.length > 0 || busy;
  const threadSyncKey = `${messages.length}:${busy ? loadingPhrase : messages.at(-1)?.id ?? ''}`;

  useLayoutEffect(() => {
    const el = editableRef.current;
    if (!el) return;
    if (showPlaceholder && placeholderRef.current) {
      const ph = placeholderRef.current.offsetHeight;
      el.style.height = `${Math.min(Math.max(ph, inputMinPx(el)), inputMaxPx(el))}px`;
    } else {
      autosizeEditable(el);
    }
    syncInputScroll();
  }, [value, showPlaceholder, placeholder, syncInputScroll]);

  useEffect(() => {
    if (!autoFocus) return;
    const id = window.setTimeout(() => editableRef.current?.focus(), 220);
    return () => window.clearTimeout(id);
  }, [autoFocus]);

  useLayoutEffect(() => {
    if (busy) {
      threadEndRef.current?.scrollIntoView({ block: 'end' });
      return;
    }
    const last = messages.at(-1);
    const reply = latestReplyRef.current;
    const viewport = reply?.closest('.ai-scroll-viewport') as HTMLElement | null;
    if (last?.role === 'assistant' && reply && viewport && reply.offsetHeight > viewport.clientHeight - 8) {
      const question = reply.previousElementSibling as HTMLElement | null;
      const anchor = question?.classList.contains('ai-msg-user') ? question : reply;
      const gap = question?.classList.contains('ai-msg-user') ? 6 : 0;
      const delta = anchor.getBoundingClientRect().top - viewport.getBoundingClientRect().top - gap;
      viewport.scrollTop = Math.max(0, viewport.scrollTop + delta);
      return;
    }
    threadEndRef.current?.scrollIntoView({ block: 'end' });
  }, [threadSyncKey, busy, messages]);

  const persistMessages = useCallback((next: AiMessage[]) => {
    const trimmed = next.slice(-AI_HISTORY_MAX);
    setMessages(trimmed);
    writeAiHistory(trimmed);
  }, []);

  const blurEditable = () => {
    const el = editableRef.current;
    if (el) {
      el.blur();
      el.textContent = '';
    }
    setValue('');
    requestAnimationFrame(() => {
      autosizeEditable(editableRef.current);
      syncInputScroll();
    });
  };

  const pulseBubble = () => {
    setBubbling(true);
    window.setTimeout(() => setBubbling(false), 480);
  };

  const submitRef = useRef<(raw: string) => void>(() => {});

  const submit = (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    pulseBubble();
    setPicksOpen(false);
    const userMsg: AiMessage = { id: newAiMessageId(), role: 'user', text: question };
    persistMessages([...messages, userMsg]);
    setBusy(true);
    blurEditable();

    void (async () => {
      let answer = buildAiFallbackReply(question, path);
      try {
        const result = await aiChat({ question, path });
        answer = result.source === 'fallback' ? answer : result.answer || answer;
      } catch {
        /* fallback already set */
      }
      answer = ensurePodborOffer(question, answer, path);
      const assistantMsg: AiMessage = { id: newAiMessageId(), role: 'assistant', text: answer };
      persistMessages([...readAiHistory(), assistantMsg]);
      setBusy(false);
    })();
  };
  submitRef.current = submit;

  useEffect(() => {
    if (!seedQuestion || busy) return;
    submitRef.current(seedQuestion);
    onSeedConsumed?.();
  }, [seedQuestion, busy, onSeedConsumed]);

  useEffect(() => {
    const onBrief = (event: Event) => {
      const question = (event as CustomEvent<{ question?: string }>).detail?.question;
      if (typeof question === 'string') submitRef.current(question);
    };
    window.addEventListener(AI_BRIEF_EVENT, onBrief);
    return () => window.removeEventListener(AI_BRIEF_EVENT, onBrief);
  }, []);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit(value);
    }
  };

  return (
    <div className="ai-panel-inner">
      <header className="ai-panel-header" data-testid="ai-panel-header">
        <div className="ai-panel-brand">
          <BrandMark className="ai-brand-mark--slime" />
          <span className="ai-panel-title-wrap">
            <span className="ai-panel-title">Люмик</span>
            <span className="ai-panel-online" title="на связи" aria-label="на связи" />
          </span>
        </div>
        {onClose ? (
          <button
            type="button"
            className="ai-panel-close"
            aria-label="Закрыть чат"
            data-testid="ai-panel-close"
            onClick={onClose}
          >
            <X size={16} strokeWidth={2.25} aria-hidden />
          </button>
        ) : null}
      </header>

      <div className={`ai-panel-stage${picksOpen ? ' is-picks' : ''}`}>
        {picksOpen ? (
          <div className="ai-suggest-sheet" role="dialog" aria-label="Выбор вопроса" data-testid="ai-suggest-sheet">
            <div className="ai-suggest-sheet__bar">
              <button
                type="button"
                className="ai-suggest-sheet__back"
                aria-label="Закрыть список вопросов"
                data-testid="ai-suggest-back"
                onClick={() => setPicksOpen(false)}
              >
                <ChevronLeft size={18} strokeWidth={2.4} aria-hidden />
              </button>
              <span className="ai-suggest-sheet__title">Вопросы</span>
            </div>
            <div className="ai-chips" role="list">
              {suggestions.map((suggestion, index) => (
                <button
                  key={suggestion}
                  type="button"
                  role="listitem"
                  className="ai-chip"
                  data-testid={`ai-chip-sheet-${index}`}
                  onClick={() => submit(suggestion)}
                  disabled={busy}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : showThread ? (
          <AiScrollBox className="ai-thread-scroll" syncKey={threadSyncKey}>
            <div className="ai-thread" data-testid="ai-thread">
              {messages.map((message, index) =>
                message.role === 'user' ? (
                  <div key={message.id} className="ai-msg ai-msg-user" data-testid="ai-user-message">
                    <div className="ai-msg-body">{message.text}</div>
                  </div>
                ) : (
                  <div
                    key={message.id}
                    ref={index === messages.length - 1 ? latestReplyRef : undefined}
                    className="ai-msg ai-msg-assistant"
                    role="status"
                    aria-live="polite"
                    data-testid="ai-reply"
                  >
                    <AiAssistantMessage id={message.id} text={message.text} />
                  </div>
                ),
              )}

              {busy ? (
                <div className="ai-msg ai-msg-loading" role="status" aria-live="polite" data-testid="ai-loading">
                  <BrandMark className="ai-brand-mark--thinking" />
                  <div className="ai-msg-body">{loadingPhrase}</div>
                </div>
              ) : null}
              <div ref={threadEndRef} className="ai-thread-end" aria-hidden="true" />
            </div>
          </AiScrollBox>
        ) : null}
      </div>

      <div className="ai-chips ai-chips--desktop" role="list" aria-label="Примеры вопросов">
        {suggestions.map((suggestion, index) => (
          <button
            key={suggestion}
            type="button"
            role="listitem"
            className="ai-chip"
            data-testid={`ai-chip-${index}`}
            onClick={() => submit(suggestion)}
            disabled={busy}
          >
            {suggestion}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="ai-suggest-toggle"
        data-testid="ai-suggest-toggle"
        aria-expanded={picksOpen}
        onClick={() => setPicksOpen((open) => !open)}
        disabled={busy}
      >
        Выбрать вопрос
        {picksOpen ? (
          <ChevronDown size={15} strokeWidth={2.4} aria-hidden />
        ) : (
          <ChevronUp size={15} strokeWidth={2.4} aria-hidden />
        )}
      </button>

      <form className="ai-composer" onSubmit={onSubmit}>
        <div className="ai-field">
          <div className="ai-input-shell">
            <div className="ai-scroll-host ai-scroll-host--input">
              {showPlaceholder ? (
                <span ref={placeholderRef} className="ai-placeholder" aria-hidden="true">
                  <span className="ai-placeholder-text">{placeholder}</span>
                  <span className="ai-caret" />
                </span>
              ) : null}
              <div
                ref={mergeRefs(editableRef, inputScrollRef as Ref<HTMLDivElement>)}
                className="ai-input ai-scroll-viewport"
                contentEditable
                role="textbox"
                aria-multiline="true"
                aria-label="Вопрос ассистенту Люмик"
                data-testid="ai-input"
                suppressContentEditableWarning
                onInput={(event) => {
                  const next = readEditableText(event.currentTarget);
                  setValue(next);
                  autosizeEditable(event.currentTarget);
                  syncInputScroll();
                }}
                onKeyDown={onKeyDown}
                onScroll={syncInputScroll}
                onPaste={(event) => {
                  event.preventDefault();
                  const text = event.clipboardData.getData('text/plain');
                  document.execCommand('insertText', false, text);
                }}
              />
              {inputThumb.visible ? (
                <div className="ai-scroll-rail" aria-hidden="true">
                  <div
                    className="ai-scroll-thumb"
                    style={{ height: inputThumb.height, transform: `translateY(${inputThumb.top}px)` }}
                  />
                </div>
              ) : null}
            </div>
          </div>
          <button
            type="submit"
            className={`ai-send${bubbling ? ' is-bubbling' : ''}`}
            aria-label="Отправить"
            data-testid="ai-send"
            disabled={busy || !value.trim()}
            onMouseDown={(event) => event.preventDefault()}
          >
            <BrandMark className="ai-brand-mark--slime" />
          </button>
        </div>
      </form>
    </div>
  );
}

/** «Облачко мыслей» над logo: два кружочка и бабл появляются по очереди. */
function AiHint({ onOpen }: { onOpen: () => void }) {
  const reduceMotion = useReducedMotion();
  const step = reduceMotion ? 0 : 0.16;
  const pop = (order: number) => ({
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4, y: 6 },
    animate: { opacity: 1, scale: 1, y: 0, transition: { duration: reduceMotion ? 0.15 : 0.38, ease: EASE, delay: order * step } },
    exit: { opacity: 0, scale: reduceMotion ? 1 : 0.85, transition: { duration: 0.3, ease: EASE, delay: (2 - order) * (step / 2) } },
  });
  return (
    <motion.div className="ai-hint" data-testid="ai-hint">
      <motion.span className="ai-hint__dot ai-hint__dot--1" aria-hidden="true" {...pop(0)} />
      <motion.span className="ai-hint__dot ai-hint__dot--2" aria-hidden="true" {...pop(1)} />
      <motion.button type="button" className="ai-hint__bubble" onClick={onOpen} {...pop(2)}>
        Не нужно искать!<br />Просто спроси меня
      </motion.button>
    </motion.div>
  );
}

/**
 * Logo снизу по центру на всех страницах.
 * На `/` через 3с после splash — облачко-подсказка (5с или до первого действия пользователя).
 * На остальных — каждые 5с «тык-тык» nudge, пока панель закрыта.
 * Клик вне блока — схлапывание в logo.
 */
export function AiDock() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [seedQuestion, setSeedQuestion] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const [hint, setHint] = useState(false);
  const reduceMotion = useReducedMotion();
  const dockRef = useRef<HTMLDivElement>(null);
  const suggestions = suggestionsForPath(location);
  const isHome = location === '/';
  const isPodbor = location === '/podbor';

  useEffect(() => {
    const onAsk = (event: Event) => {
      const question = (event as CustomEvent<{ question?: string }>).detail?.question;
      if (typeof question !== 'string' || !question.trim()) return;
      setHint(false);
      setSeedQuestion(question.trim().slice(0, 2000));
      setOpen(true);
    };
    const onOpen = () => {
      setHint(false);
      setOpen(true);
    };
    window.addEventListener(AI_ASK_EVENT, onAsk);
    window.addEventListener(AI_OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener(AI_ASK_EVENT, onAsk);
      window.removeEventListener(AI_OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    setOpen(false);
    setNudge(false);
    setHint(false);
    if (!isHome) return;

    let cancelled = false;
    let timeoutId = 0;

    const startHint = () => {
      if (cancelled) return;
      timeoutId = window.setTimeout(() => {
        if (!cancelled) setHint(true);
      }, HINT_DELAY_MS);
    };

    if (document.documentElement.dataset.splash === 'pending') {
      const onSplashDone = () => startHint();
      window.addEventListener('loomixx:splash-done', onSplashDone);
      return () => {
        cancelled = true;
        window.clearTimeout(timeoutId);
        window.removeEventListener('loomixx:splash-done', onSplashDone);
      };
    }

    startHint();
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [location, isHome]);

  useEffect(() => {
    if (!hint) return;
    const hide = () => setHint(false);
    const timeoutId = window.setTimeout(hide, HINT_VISIBLE_MS);
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll'] as const;
    events.forEach((name) => window.addEventListener(name, hide, { capture: true, passive: true }));
    return () => {
      window.clearTimeout(timeoutId);
      events.forEach((name) => window.removeEventListener(name, hide, { capture: true }));
    };
  }, [hint]);

  useEffect(() => {
    if (isHome || open || reduceMotion) return;
    const id = window.setInterval(() => {
      setNudge(true);
      window.setTimeout(() => setNudge(false), 560);
    }, NUDGE_EVERY_MS);
    return () => window.clearInterval(id);
  }, [isHome, open, reduceMotion, location]);

  useEffect(() => {
    if (!open) return;
    const root = () => dockRef.current;
    const insideDock = (target: EventTarget | null) =>
      target instanceof Node && !!root()?.contains(target);
    const KEYBOARD_GUARD_MS = 900;
    let keyboardGuardUntil = 0;
    const armKeyboardGuard = () => {
      keyboardGuardUntil = Date.now() + KEYBOARD_GUARD_MS;
    };
    const dockHoldsFocus = () => insideDock(document.activeElement);
    const keyboardBusy = () => dockHoldsFocus() || Date.now() < keyboardGuardUntil;

    const onPointerDown = (event: PointerEvent) => {
      if (!insideDock(event.target)) setOpen(false);
    };

    const onWheel = (event: WheelEvent) => {
      if (insideDock(event.target) || keyboardBusy()) return;
      if (Math.abs(event.deltaY) < 4 && Math.abs(event.deltaX) < 4) return;
      setOpen(false);
    };

    const onScroll = (event: Event) => {
      if (insideDock(event.target) || keyboardBusy()) return;
      setOpen(false);
    };

    const onFocusIn = (event: FocusEvent) => {
      if (insideDock(event.target)) armKeyboardGuard();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (insideDock(event.target)) armKeyboardGuard();
    };
    const onViewportShift = () => {
      if (dockHoldsFocus() || Date.now() < keyboardGuardUntil) armKeyboardGuard();
    };

    let touchStartY = Number.NaN;
    const onTouchStart = (event: TouchEvent) => {
      if (insideDock(event.target) || event.touches.length !== 1) {
        touchStartY = Number.NaN;
        return;
      }
      touchStartY = event.touches[0].clientY;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (keyboardBusy()) return;
      if (Number.isNaN(touchStartY) || event.touches.length !== 1) return;
      if (Math.abs(event.touches[0].clientY - touchStartY) < 14) return;
      setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.addEventListener('wheel', onWheel, { capture: true, passive: true });
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    window.addEventListener('touchmove', onTouchMove, { capture: true, passive: true });
    window.visualViewport?.addEventListener('resize', onViewportShift);
    window.visualViewport?.addEventListener('scroll', onViewportShift);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.visualViewport?.removeEventListener('resize', onViewportShift);
      window.visualViewport?.removeEventListener('scroll', onViewportShift);
    };
  }, [open]);

  return (
    <div
      ref={dockRef}
      className={`ai-dock ai-dock--center${open ? ' is-open' : ''}${isHome ? ' ai-dock--home' : ''}${isPodbor ? ' ai-dock--podbor' : ''}`}
      data-testid="ai-dock"
    >
      <AnimatePresence>
        {hint && !open ? (
          <AiHint
            key="hint"
            onOpen={() => {
              setHint(false);
              setOpen(true);
            }}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {open ? (
          <motion.div
            key="panel"
            className="ai-dock-panel"
            data-testid="ai-dock-panel"
            initial={reduceMotion ? false : { opacity: 0, y: 22, scale: 0.78 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 14, scale: 0.88 }}
            transition={{ duration: reduceMotion ? 0 : 0.4, ease: EASE }}
            style={{ transformOrigin: 'bottom center' }}
          >
            <AiPanel
              suggestions={suggestions}
              path={location}
              autoFocus={false}
              seedQuestion={seedQuestion}
              onSeedConsumed={() => setSeedQuestion(null)}
              onClose={() => setOpen(false)}
            />
          </motion.div>
        ) : (
          <motion.button
            key="fab"
            type="button"
            className={`ai-fab${nudge ? ' is-nudge' : ''}`}
            aria-label="Открыть ассистента"
            aria-expanded={false}
            data-testid="ai-fab"
            onClick={() => setOpen(true)}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.9 }}
            transition={{ duration: reduceMotion ? 0 : 0.28, ease: EASE }}
          >
            <span className="ai-fab-disk">
              <BrandMark className="ai-brand-mark--slime" />
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
