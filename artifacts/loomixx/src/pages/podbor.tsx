import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Clock, RussianRuble, Search, Sparkles, X } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { aiPodbor } from '@workspace/api-client-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { GoalIcon, ScaleIcon } from '@/components/podbor/podbor-icons';
import { PodborRing } from '@/components/podbor/podbor-ring';
import { openLumik } from '@/lib/ai-bridge';
import { getPodborProduct, isPodborProductId } from '@/lib/podbor-catalog';
import { searchPodborBusinesses } from '@/lib/podbor-businesses';
import { fetchPodborSuggestedGoals } from '@/lib/podbor-suggested-goals';
import { fallbackWhy, matchPodbor } from '@/lib/podbor-match';
import {
  clearPodborState,
  EMPTY_PODBOR_STATE,
  readPodborReturn,
  readPodborState,
  writePodborState,
  type PodborState,
} from '@/lib/podbor-store';
import {
  clipPodborWishes,
  PODBOR_BUDGETS,
  PODBOR_GOALS,
  PODBOR_SCALES,
  PODBOR_WISHES_MAX,
  sanitizeSuggestedGoals,
  type PodborAnswers,
  type PodborBudgetId,
  type PodborGoalId,
  type PodborRecommendation,
  type PodborScaleId,
  type PodborStep,
} from '@/lib/podbor-types';
import { reachGoal } from '@/lib/metrika';

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const LEAD_EMAIL = 'loomixx.dev@yandex.ru';
const MATCH_DELAY_MS = 2500;
const MATCH_HEADING_AFTER_MS = 4000;
const MATCH_HEADING_CYCLE_MS = 3200;
const CHOICE_PAUSE_MS = 400;
const MATCH_START_HEADING = 'Осуществляем умный подбор под Ваши цели';
const MATCH_HEADINGS = [
  'Обычно этот процесс занимает менее 30 секунд…',
  'Сверяем задачи с каталогом решений…',
  'Собираем формулировки под ваш бизнес…',
  'Ещё немного — проверяем, что варианты стыкуются с бюджетом…',
] as const;

const STEP_RING: Record<PodborStep, 0 | 1 | 2 | 3 | 4 | 5> = {
  intro: 0,
  business: 1,
  goals: 2,
  scale: 3,
  budget: 4,
  wishes: 5,
  matching: 5,
  results: 5,
  lead: 5,
};

const STEP_CAPTION: Partial<Record<PodborStep, string>> = {
  business: 'Всего 5 вопросов',
  goals: 'Осталось совсем немного',
  scale: 'Ещё 3 вопроса',
  budget: 'Ещё 1 вопрос',
  wishes: 'Пожелания помогут точнее описать решение',
};

type LeadStatus = { state: 'idle' | 'sending' | 'sent' } | { state: 'error'; message: string };

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function assetUrl(path: string) {
  return `${ASSET_BASE}${path.replace(/^\//, '')}`;
}

function pickMatchHeading(previous: string): string {
  const pool = MATCH_HEADINGS.filter((item) => item !== previous);
  return pool[Math.floor(Math.random() * pool.length)] ?? MATCH_HEADINGS[0];
}

const PODBOR_DESKTOP_MQ = '(min-width: 851px)';

function isPodborDesktop() {
  return typeof window !== 'undefined' && window.matchMedia(PODBOR_DESKTOP_MQ).matches;
}

function PodborOffer({ price, term }: { price: string; term: string }) {
  return (
    <div className="podbor-offer">
      <span className="podbor-offer__price">
        <RussianRuble size={16} strokeWidth={1.75} aria-hidden="true" />
        {price}
      </span>
      <span className="podbor-offer__term">
        <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
        {term}
      </span>
    </div>
  );
}

export function PodborPage() {
  const [, setLocation] = useLocation();
  const reduceMotion = useReducedMotion();
  const [state, setState] = useState<PodborState>(EMPTY_PODBOR_STATE);
  const [query, setQuery] = useState('');
  const [otherDraft, setOtherDraft] = useState('');
  const [editingOther, setEditingOther] = useState(false);
  const [extraGoals, setExtraGoals] = useState<string[]>([]);
  const [carousel, setCarousel] = useState(0);
  const [detail, setDetail] = useState<PodborRecommendation | null>(null);
  const [lead, setLead] = useState<LeadStatus>({ state: 'idle' });
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [consent, setConsent] = useState(false);
  const otherRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const pointerX = useRef<number | null>(null);
  const matchLock = useRef(false);
  const hydrated = useRef(false);
  const choiceLock = useRef(false);
  const choiceTimer = useRef<number | null>(null);
  const skipMeasureRef = useRef<HTMLSpanElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [skipWidth, setSkipWidth] = useState(108);
  const [matchHeading, setMatchHeading] = useState(MATCH_START_HEADING);

  const { step, answers, recommendations, selectedId } = state;
  const searching = query.trim().length >= 2;
  const groups = useMemo(() => searchPodborBusinesses(query), [query]);
  const visibleExtraGoals = useMemo(() => {
    const selected = sanitizeSuggestedGoals(answers.suggestedGoals);
    const seen = new Set(selected.map((item) => item.toLowerCase()));
    return [...selected, ...sanitizeSuggestedGoals(extraGoals).filter((item) => !seen.has(item.toLowerCase()))];
  }, [extraGoals, answers.suggestedGoals]);
  const selected = selectedId && isPodborProductId(selectedId) ? getPodborProduct(selectedId) : null;
  const currentRec = recommendations[carousel] ?? recommendations[0] ?? null;
  const currentProduct = currentRec && isPodborProductId(currentRec.productId)
    ? getPodborProduct(currentRec.productId)
    : null;

  useEffect(() => {
    const stored = readPodborState();
    setState(stored);
    setQuery(stored.answers.customBusiness ? stored.answers.businessName : '');
    setOtherDraft(stored.answers.customGoal);
    setEditingOther(stored.answers.goals.includes('other'));
    setExtraGoals(stored.answers.suggestedGoals);
    if (stored.step === 'matching' && stored.answers.scale && stored.answers.budget) {
      void runMatch(stored.answers);
    }
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    writePodborState(state);
  }, [state]);

  useEffect(() => {
    if (editingOther) otherRef.current?.focus();
  }, [editingOther]);

  useLayoutEffect(() => {
    document.documentElement.dataset.podborStep = step;
  }, [step]);

  useLayoutEffect(() => () => {
    delete document.documentElement.dataset.podborStep;
  }, []);

  useEffect(() => {
    if (step !== 'goals') return;
    const businessName = answers.businessName.trim();
    if (!businessName) return;
    const controller = new AbortController();
    void fetchPodborSuggestedGoals(
      {
        businessName,
        categoryId: answers.categoryId,
        categoryTitle: answers.categoryTitle,
        customBusiness: answers.customBusiness,
      },
      controller.signal,
    )
      .then((items) => {
        if (!controller.signal.aborted) setExtraGoals(items);
      })
      .catch(() => {
        /* aborted or network: keep the base list */
      });
    return () => controller.abort();
  }, [step, answers.businessName, answers.categoryId, answers.categoryTitle, answers.customBusiness]);

  function patch(next: Partial<PodborState>) {
    setState((prev) => ({ ...prev, ...next }));
  }

  function patchAnswers(next: Partial<PodborAnswers>) {
    setState((prev) => ({ ...prev, answers: { ...prev.answers, ...next } }));
  }

  function clearChoiceTimer() {
    if (choiceTimer.current != null) {
      window.clearTimeout(choiceTimer.current);
      choiceTimer.current = null;
    }
    choiceLock.current = false;
  }

  function go(next: PodborStep) {
    clearChoiceTimer();
    patch({ step: next });
  }

  function pauseThen(next: () => void) {
    if (choiceLock.current) return;
    choiceLock.current = true;
    const delay = reduceMotion ? 0 : CHOICE_PAUSE_MS;
    if (delay === 0) {
      choiceLock.current = false;
      next();
      return;
    }
    choiceTimer.current = window.setTimeout(() => {
      choiceTimer.current = null;
      choiceLock.current = false;
      next();
    }, delay);
  }

  function close() {
    setLocation(readPodborReturn());
  }

  function restart() {
    clearPodborState();
    setState(EMPTY_PODBOR_STATE);
    setQuery('');
    setOtherDraft('');
    setEditingOther(false);
    setExtraGoals([]);
    setCarousel(0);
    setDetail(null);
    setLead({ state: 'idle' });
    setName('');
    setContact('');
    setConsent(false);
    matchLock.current = false;
    clearChoiceTimer();
    setMatchHeading(MATCH_START_HEADING);
  }

  function chooseBusiness(nameValue: string, categoryId: string | null, categoryTitle: string, custom: boolean) {
    const businessName = nameValue.trim().slice(0, 120);
    const sameBusiness =
      answers.businessName === businessName &&
      answers.categoryId === categoryId &&
      answers.customBusiness === custom;
    if (!sameBusiness) setExtraGoals([]);
    patch({
      step: 'goals',
      answers: {
        ...answers,
        businessName,
        categoryId,
        categoryTitle,
        customBusiness: custom,
        suggestedGoals: sameBusiness ? answers.suggestedGoals : [],
      },
    });
  }

  function clearSearch() {
    setQuery('');
    searchRef.current?.focus();
  }

  function toggleSuggestedGoal(label: string) {
    const has = answers.suggestedGoals.includes(label);
    if (has) {
      patchAnswers({ suggestedGoals: answers.suggestedGoals.filter((item) => item !== label) });
      return;
    }
    patchAnswers({ suggestedGoals: sanitizeSuggestedGoals([...answers.suggestedGoals, label]) });
  }

  function toggleGoal(id: PodborGoalId) {
    if (id === 'other') {
      const has = answers.goals.includes('other');
      if (has) {
        setEditingOther(false);
        setOtherDraft('');
        patchAnswers({ goals: answers.goals.filter((goal) => goal !== 'other'), customGoal: '' });
        return;
      }
      setEditingOther(true);
      patchAnswers({ goals: [...answers.goals, 'other'] });
      return;
    }
    const has = answers.goals.includes(id);
    patchAnswers({
      goals: has ? answers.goals.filter((goal) => goal !== id) : [...answers.goals, id],
    });
  }

  const goalsReady =
    (answers.goals.length > 0 || answers.suggestedGoals.length > 0) &&
    (!answers.goals.includes('other') || otherDraft.trim().length > 0);

  async function runMatch(nextAnswers: PodborAnswers) {
    if (matchLock.current) return;
    matchLock.current = true;
    patch({ step: 'matching', answers: nextAnswers, recommendations: [] });
    const started = Date.now();
    let items: PodborRecommendation[] = [];
    try {
      if (!nextAnswers.scale || !nextAnswers.budget) throw new Error('incomplete');
      const result = await aiPodbor({
        businessName: nextAnswers.businessName,
        categoryId: nextAnswers.categoryId,
        categoryTitle: nextAnswers.categoryTitle,
        customBusiness: nextAnswers.customBusiness,
        goals: nextAnswers.goals,
        customGoal: nextAnswers.customGoal,
        suggestedGoals: sanitizeSuggestedGoals(nextAnswers.suggestedGoals),
        scale: nextAnswers.scale,
        budget: nextAnswers.budget,
        wishes: clipPodborWishes(nextAnswers.wishes).trim(),
      });
      items = result.items.map((item) => ({
        productId: item.productId,
        why: item.why,
        score: item.score ?? 0,
      }));
    } catch {
      items = matchPodbor(nextAnswers);
    }
    if (!items.length) items = matchPodbor(nextAnswers);
    const elapsed = Date.now() - started;
    if (elapsed < MATCH_DELAY_MS) await wait(MATCH_DELAY_MS - elapsed);
    setCarousel(0);
    patch({ step: 'results', recommendations: items, selectedId: items[0]?.productId ?? null });
    matchLock.current = false;
  }

  function chooseScale(id: PodborScaleId) {
    if (choiceLock.current) return;
    patchAnswers({ scale: id });
    pauseThen(() => go('budget'));
  }

  function chooseBudget(id: PodborBudgetId) {
    if (choiceLock.current) return;
    patchAnswers({ budget: id, customGoal: otherDraft.trim() });
    pauseThen(() => go('wishes'));
  }

  function finishWishes() {
    const nextAnswers = {
      ...answers,
      customGoal: otherDraft.trim(),
      wishes: clipPodborWishes(answers.wishes).trim(),
      suggestedGoals: sanitizeSuggestedGoals(answers.suggestedGoals),
    };
    void runMatch(nextAnswers);
  }

  function shiftCarousel(dir: number) {
    if (!recommendations.length) return;
    setCarousel((index) => (index + dir + recommendations.length) % recommendations.length);
  }

  async function submitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !currentRec) return;
    const form = event.currentTarget;
    const trap = String(new FormData(form).get('website') || '');
    setLead({ state: 'sending' });
    try {
      const response = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          contact: contact.trim(),
          consent: consent ? 'yes' : '',
          website: trap,
          source: 'podbor',
          page: '/podbor',
          productId: selected.id,
          why: (recommendations.find((item) => item.productId === selected.id) ?? currentRec).why,
          businessName: answers.businessName,
          categoryTitle: answers.categoryTitle,
          customBusiness: answers.customBusiness ? 'yes' : '',
          goals: answers.goals,
          customGoal: answers.customGoal,
          suggestedGoals: sanitizeSuggestedGoals(answers.suggestedGoals),
          scale: answers.scale,
          budget: answers.budget,
          wishes: clipPodborWishes(answers.wishes).trim(),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(data?.message || `Не удалось отправить заявку. Напишите на ${LEAD_EMAIL}.`);
      }
      setLead({ state: 'sent' });
      reachGoal('lead');
      clearPodborState();
    } catch (error) {
      const message = error instanceof Error && error.message !== 'Failed to fetch'
        ? error.message
        : `Нет связи с сервером. Напишите на ${LEAD_EMAIL}.`;
      setLead({ state: 'error', message });
    }
  }

  const showDockPad = step === 'intro';
  const showFooter =
    step === 'business' || step === 'goals' || step === 'scale' || step === 'budget' || step === 'wishes';
  const wishesFilled = answers.wishes.trim().length > 0;
  const cardWhy = currentRec
    ? currentRec.why || fallbackWhy(currentRec.productId, answers) || currentProduct?.short || ''
    : '';

  useEffect(() => {
    if (step !== 'matching') {
      setMatchHeading(MATCH_START_HEADING);
      return;
    }
    const started = Date.now();
    let cycleTimer = 0;
    const startTimer = window.setTimeout(() => {
      setMatchHeading((prev) => (prev === MATCH_START_HEADING ? pickMatchHeading('') : prev));
      cycleTimer = window.setInterval(() => {
        if (Date.now() - started < MATCH_HEADING_AFTER_MS) return;
        setMatchHeading((prev) => pickMatchHeading(prev));
      }, MATCH_HEADING_CYCLE_MS);
    }, MATCH_HEADING_AFTER_MS);
    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(cycleTimer);
    };
  }, [step]);

  useEffect(() => () => clearChoiceTimer(), []);

  useLayoutEffect(() => {
    const width = skipMeasureRef.current?.offsetWidth;
    if (width) setSkipWidth(width);
  }, [step]);

  useLayoutEffect(() => {
    overlayRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      ref={overlayRef}
      className={`podbor-page${showDockPad ? ' podbor-page--dock' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Подбор IT-решения"
      tabIndex={-1}
      data-testid="page-podbor"
    >
      <div className="podbor-frame">
        <div className="podbor-body">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              className="podbor-step"
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: reduceMotion ? 0 : 0.22 }}
            >
              {step === 'intro' ? (
                <section className="podbor-intro">
                  <div className="podbor-orbs" aria-hidden="true">
                    <span className="podbor-orbs__orb podbor-orbs__orb--a" />
                    <span className="podbor-orbs__orb podbor-orbs__orb--b" />
                    <span className="podbor-orbs__orb podbor-orbs__orb--c" />
                    <span className="podbor-orbs__line podbor-orbs__line--a" />
                    <span className="podbor-orbs__line podbor-orbs__line--b" />
                    <span className="podbor-orbs__line podbor-orbs__line--c" />
                  </div>
                  <div className="podbor-intro__copy">
                    <h1>Помогаем выбрать IT-решение для вашего бизнеса</h1>
                    <p>
                      Ответьте на несколько вопросов — и мы подберём оптимальный вариант или обсудите задачу с умным помощником Люмиком.
                    </p>
                  </div>
                  <div className="podbor-intro__actions">
                    <button type="button" className="podbor-btn podbor-btn--dark" onClick={() => go('business')} data-testid="button-podbor-start">
                      Начать подбор <ArrowRight size={16} />
                    </button>
                    <button type="button" className="podbor-btn podbor-btn--light" onClick={() => openLumik()} data-testid="button-podbor-ask">
                      <Sparkles size={16} /> Обсудить с Люмиком
                    </button>
                  </div>
                </section>
              ) : null}

              {step === 'business' ? (
                <section className={`podbor-business${searching ? ' is-searching' : ''}`}>
                  <h1>Какой у вас бизнес?</h1>
                  <p className="podbor-lead">Введите в поиске ваш бизнес — так мы точнее подберём решение.</p>
                  <div className="podbor-search">
                    <label className="sr-only" htmlFor="podbor-search-input">Поиск бизнеса</label>
                    <input
                      id="podbor-search-input"
                      ref={searchRef}
                      value={query}
                      onChange={(event) => setQuery(event.target.value.slice(0, 120))}
                      placeholder="Например, кофейня или автосервис"
                      autoComplete="off"
                      maxLength={120}
                      data-testid="input-podbor-search"
                    />
                    {query.length > 0 ? (
                      <button
                        type="button"
                        className="podbor-search__action"
                        onClick={clearSearch}
                        aria-label="Очистить поиск"
                        data-testid="button-podbor-search-clear"
                      >
                        <span className="podbor-search__icon" key="clear">
                          <X size={18} />
                        </span>
                      </button>
                    ) : (
                      <span className="podbor-search__action" aria-hidden="true">
                        <span className="podbor-search__icon" key="search">
                          <Search size={18} />
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="podbor-scroll" hidden={!searching}>
                    {groups.map((group) => (
                      <div key={group.categoryId} className="podbor-group">
                        <h2>{group.categoryTitle}</h2>
                        {group.items.map((item) => (
                          <button
                            key={`${item.categoryId}-${item.name}`}
                            type="button"
                            className="podbor-option"
                            onClick={() => chooseBusiness(item.name, item.categoryId, item.categoryTitle, false)}
                          >
                            {item.name}
                          </button>
                        ))}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="podbor-continue"
                      onClick={() => chooseBusiness(query.trim(), null, '', true)}
                      data-testid="button-podbor-custom-business"
                    >
                      Не нашли нужного? Продолжить с «{query.trim()}»
                    </button>
                  </div>
                </section>
              ) : null}

              {step === 'goals' ? (
                <section className="podbor-goals">
                  <h1>Какие задачи вам нужно решить?</h1>
                  <p className="podbor-lead">Выберите один или несколько вариантов</p>
                  <div className="podbor-scroll">
                    {PODBOR_GOALS.filter((goal) => goal.id !== 'other').map((goal) => {
                      const active = answers.goals.includes(goal.id);
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          className={`podbor-option podbor-option--check${active ? ' is-on' : ''}`}
                          onClick={() => toggleGoal(goal.id)}
                        >
                          <GoalIcon id={goal.id} />
                          <span>{goal.label}</span>
                          <i className={`podbor-check${active ? ' is-on' : ''}`}>{active ? <Check size={14} /> : null}</i>
                        </button>
                      );
                    })}
                    {visibleExtraGoals.map((label) => {
                      const active = answers.suggestedGoals.includes(label);
                      return (
                        <button
                          key={`suggested-${label}`}
                          type="button"
                          className={`podbor-option podbor-option--check${active ? ' is-on' : ''}`}
                          onClick={() => toggleSuggestedGoal(label)}
                          data-testid="button-podbor-suggested-goal"
                        >
                          <GoalIcon id="suggested" />
                          <span>{label}</span>
                          <i className={`podbor-check${active ? ' is-on' : ''}`}>{active ? <Check size={14} /> : null}</i>
                        </button>
                      );
                    })}
                    {editingOther || answers.goals.includes('other') ? (
                      <div
                        className={`podbor-option podbor-option--check podbor-option--other${answers.goals.includes('other') ? ' is-on' : ''}`}
                        onClick={() => otherRef.current?.focus()}
                      >
                        <GoalIcon id="other" />
                        <input
                          ref={otherRef}
                          value={otherDraft}
                          onChange={(event) => {
                            const value = event.target.value.slice(0, 200);
                            setOtherDraft(value);
                            patchAnswers({ customGoal: value });
                          }}
                          placeholder="Опишите задачу"
                          data-testid="input-podbor-other"
                        />
                        <button
                          type="button"
                          className={`podbor-check${answers.goals.includes('other') ? ' is-on' : ''}`}
                          aria-pressed={answers.goals.includes('other')}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleGoal('other');
                          }}
                        >
                          {answers.goals.includes('other') ? <Check size={14} /> : null}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="podbor-option podbor-option--check"
                        onClick={() => toggleGoal('other')}
                      >
                        <GoalIcon id="other" />
                        <span>Другое</span>
                        <i className="podbor-check" />
                      </button>
                    )}
                  </div>
                </section>
              ) : null}

              {step === 'scale' ? (
                <section className="podbor-scale">
                  <h1>Какой у вас масштаб бизнеса?</h1>
                  <p className="podbor-lead">Это поможет подобрать оптимальное решение</p>
                  <div className="podbor-scroll">
                    {PODBOR_SCALES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`podbor-option podbor-option--scale${answers.scale === item.id ? ' is-on' : ''}`}
                        onClick={() => chooseScale(item.id)}
                      >
                        <ScaleIcon id={item.id} />
                        <span>
                          <strong>{item.title}</strong>
                          <small>{item.text}</small>
                        </span>
                        <i className={`podbor-check${answers.scale === item.id ? ' is-on' : ''}`}>
                          {answers.scale === item.id ? <Check size={14} /> : null}
                        </i>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              {step === 'budget' ? (
                <section className="podbor-budget">
                  <h1>Какой бюджет вы рассматриваете?</h1>
                  <p className="podbor-lead">Это поможет предложить выгодное решение</p>
                  <div className="podbor-scroll">
                    {PODBOR_BUDGETS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`podbor-option podbor-option--budget${answers.budget === item.id ? ' is-on' : ''}`}
                        onClick={() => chooseBudget(item.id)}
                      >
                        <span>{item.label}</span>
                        <i className={`podbor-check${answers.budget === item.id ? ' is-on' : ''}`}>
                          {answers.budget === item.id ? <Check size={14} /> : null}
                        </i>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              {step === 'wishes' ? (
                <section className="podbor-wishes">
                  <h1>Ваши пожелания</h1>
                  <p className="podbor-lead">Можно написать пожелания, если они есть.</p>
                  <label className="podbor-wishes__field">
                    <span className="sr-only">Пожелания</span>
                    <textarea
                      value={answers.wishes}
                      onChange={(event) => patchAnswers({ wishes: clipPodborWishes(event.target.value) })}
                      maxLength={PODBOR_WISHES_MAX}
                      placeholder="Например, запуск к сезону или интеграция с текущей записью"
                      data-testid="input-podbor-wishes"
                    />
                  </label>
                </section>
              ) : null}

              {step === 'matching' ? (
                <section className="podbor-matching">
                  <span className="podbor-spinner" aria-hidden="true" />
                  <h1>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={matchHeading}
                        className="podbor-matching__heading"
                        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                        transition={{ duration: reduceMotion ? 0 : 0.28 }}
                      >
                        {matchHeading}
                      </motion.span>
                    </AnimatePresence>
                  </h1>
                </section>
              ) : null}

              {step === 'results' && currentProduct && currentRec ? (
                <section className="podbor-results">
                  <h1>Мы подобрали для Вас решения</h1>
                  <article
                    className="podbor-card"
                    onPointerDown={(event) => {
                      if (event.pointerType === 'mouse' && isPodborDesktop()) return;
                      pointerX.current = event.clientX;
                    }}
                    onPointerUp={(event) => {
                      if (pointerX.current == null) return;
                      const delta = event.clientX - pointerX.current;
                      pointerX.current = null;
                      if (Math.abs(delta) > 40) shiftCarousel(delta < 0 ? 1 : -1);
                    }}
                    onPointerCancel={() => {
                      pointerX.current = null;
                    }}
                  >
                    <div className="podbor-card__badges">
                      {currentProduct.id === 'mini-app' ? <span className="podbor-badge podbor-badge--hit">Хит</span> : null}
                      {carousel === 0 ? <span className="podbor-badge podbor-badge--rec">Рекомендуем</span> : null}
                    </div>
                    <button type="button" className="podbor-card__hit" onClick={() => setDetail(currentRec)}>
                      <img src={assetUrl(currentProduct.image)} alt={currentProduct.imageAlt} />
                      <h2>{currentProduct.title}</h2>
                      <p>{cardWhy}</p>
                    </button>
                    <PodborOffer price={currentProduct.price} term={currentProduct.term} />
                    <div className="podbor-results__nav">
                      <button
                        type="button"
                        className="podbor-btn podbor-btn--green podbor-results__shift"
                        onClick={() => shiftCarousel(-1)}
                        aria-label="Предыдущее решение"
                        data-testid="button-podbor-prev"
                      >
                        <ArrowLeft size={18} />
                      </button>
                      <button
                        type="button"
                        className="podbor-btn podbor-btn--green podbor-results__more"
                        onClick={() => setDetail(currentRec)}
                      >
                        Подробнее
                      </button>
                      <button
                        type="button"
                        className="podbor-btn podbor-btn--green podbor-results__shift"
                        onClick={() => shiftCarousel(1)}
                        aria-label="Следующее решение"
                        data-testid="button-podbor-next-rec"
                      >
                        <ArrowRight size={18} />
                      </button>
                    </div>
                  </article>
                  <div className="podbor-dots" aria-hidden="true">
                    {recommendations.map((item, index) => (
                      <i key={item.productId} className={index === carousel ? 'is-on' : ''} />
                    ))}
                  </div>
                  <button type="button" className="podbor-text-btn" onClick={restart} data-testid="button-podbor-restart">
                    Пройти подбор заново
                  </button>
                </section>
              ) : null}

              {step === 'lead' ? (
                <section className="podbor-leadform">
                  <div className="podbor-success" aria-hidden="true">
                    <span className="podbor-success__ring">
                      <svg viewBox="0 0 64 64">
                        <circle cx="32" cy="32" r="28" />
                        <path d="M20 33.5 28 41.5 45 23.5" />
                      </svg>
                    </span>
                    {Array.from({ length: 14 }, (_, index) => (
                      <i key={index} className={`podbor-confetti podbor-confetti--${index + 1}`} />
                    ))}
                  </div>
                  <h1>Отлично!</h1>
                  <p>Теперь мы знаем, что вам нужно. Оставьте заявку, и мы свяжемся с вами для обсуждения проекта.</p>
                  <form onSubmit={submitLead} data-testid="form-podbor-lead">
                    <label className={`podbor-float${name ? ' is-filled' : ''}`}>
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value.slice(0, 100))}
                        placeholder="Как Вас звать"
                        required
                        maxLength={100}
                        autoComplete="name"
                        data-testid="input-podbor-name"
                      />
                      <span>Имя</span>
                    </label>
                    <label className={`podbor-float${contact ? ' is-filled' : ''}`}>
                      <input
                        value={contact}
                        onChange={(event) => setContact(event.target.value.slice(0, 200))}
                        placeholder="Контакт для связи (телефон или почта, либо мессенджер)"
                        required
                        maxLength={200}
                        autoComplete="tel"
                        data-testid="input-podbor-contact"
                      />
                      <span>Контакт</span>
                    </label>
                    <label className="form-consent podbor-consent">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(event) => setConsent(event.target.checked)}
                        required
                        data-testid="checkbox-podbor-consent"
                      />
                      <span>
                        Соглашаюсь на обработку персональных данных по{' '}
                        <Link href="/privacy">политике</Link> и <Link href="/consent">согласию</Link>
                      </span>
                    </label>
                    <input className="form-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                    <button className="podbor-btn podbor-btn--green" type="submit" disabled={lead.state === 'sending'} data-testid="button-podbor-submit">
                      {lead.state === 'sending' ? 'Отправляем…' : 'Оставить заявку'} <ArrowRight size={16} />
                    </button>
                    {lead.state === 'error' ? <p className="podbor-error" role="alert">{lead.message}</p> : null}
                  </form>
                  <button type="button" className="podbor-text-btn" onClick={close}>Вернуться на сайт</button>
                </section>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        {showFooter ? (
          <footer className="podbor-foot">
            <span ref={skipMeasureRef} className="podbor-wishes-action__measure" aria-hidden="true">Пропустить</span>
            {step === 'business' || step === 'goals' || step === 'scale' || step === 'budget' || step === 'wishes' ? (
              <button
                type="button"
                className="podbor-back"
                onClick={() => go(
                  step === 'business' ? 'intro'
                    : step === 'goals' ? 'business'
                      : step === 'scale' ? 'goals'
                        : step === 'budget' ? 'scale'
                          : 'budget',
                )}
              >
                <ArrowLeft size={16} /> Назад
              </button>
            ) : (
              <span />
            )}
            <div className="podbor-foot__meter">
              <PodborRing step={STEP_RING[step]} />
              <small>{STEP_CAPTION[step]}</small>
            </div>
            {step === 'goals' ? (
              <button
                type="button"
                className="podbor-next"
                disabled={!goalsReady}
                onClick={() => {
                  patchAnswers({ customGoal: otherDraft.trim() });
                  go('scale');
                }}
                aria-label="Далее"
              >
                <ArrowRight size={18} />
              </button>
            ) : step === 'wishes' ? (
              <motion.button
                type="button"
                className={`podbor-wishes-action${wishesFilled ? ' is-next' : ''}`}
                initial={false}
                animate={{ width: wishesFilled ? 44 : skipWidth }}
                transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0.1, ease: [0.22, 1, 0.36, 1] }}
                onClick={finishWishes}
                aria-label={wishesFilled ? 'Далее' : 'Пропустить'}
                data-testid="button-podbor-wishes-next"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {wishesFilled ? (
                    <motion.span
                      key="arrow"
                      className="podbor-wishes-next__inner"
                      initial={reduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.12 }}
                    >
                      <ArrowRight size={18} />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="skip"
                      className="podbor-wishes-next__inner"
                      initial={reduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.12 }}
                    >
                      Пропустить
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            ) : (
              <span />
            )}
          </footer>
        ) : null}
      </div>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => { if (!open) setDetail(null); }}>
        <DialogContent className="podbor-modal" overlayClassName="podbor-modal-overlay" data-testid="dialog-podbor-detail">
          {detail && isPodborProductId(detail.productId) ? (
            <>
              <img src={assetUrl(getPodborProduct(detail.productId)!.image)} alt={getPodborProduct(detail.productId)!.imageAlt} />
              <DialogTitle>{getPodborProduct(detail.productId)!.title}</DialogTitle>
              <DialogDescription>{getPodborProduct(detail.productId)!.description}</DialogDescription>
              <p className="podbor-modal__why">{detail.why || fallbackWhy(detail.productId, answers)}</p>
              <PodborOffer
                price={getPodborProduct(detail.productId)!.price}
                term={getPodborProduct(detail.productId)!.term}
              />
              <button
                type="button"
                className="podbor-btn podbor-btn--green"
                onClick={() => {
                  patch({ selectedId: detail.productId, step: 'lead' });
                  setDetail(null);
                }}
              >
                Выбрать это решение
              </button>
            </>
          ) : (
            <DialogTitle>Решение</DialogTitle>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={lead.state === 'sent'} onOpenChange={(open) => { if (!open) { setLead({ state: 'idle' }); close(); } }}>
        <DialogContent className="lead-success-dialog lead-success-dialog--podbor" overlayClassName="lead-success-overlay" data-testid="status-podbor-success">
          <DialogTitle className="lead-success-dialog__title">Заявка отправлена</DialogTitle>
          <DialogDescription className="lead-success-dialog__text">В течение часа с вами свяжется менеджер.</DialogDescription>
          <DialogClose asChild>
            <button type="button" className="hero-cta lead-success-dialog__cta">Буду ждать</button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PodborPage;
