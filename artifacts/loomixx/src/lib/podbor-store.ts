import {
  clipPodborWishes,
  EMPTY_PODBOR_ANSWERS,
  PODBOR_STORE,
  sanitizeSuggestedGoals,
  type PodborAnswers,
  type PodborRecommendation,
  type PodborStep,
} from '@/lib/podbor-types';

export type PodborState = {
  step: PodborStep;
  answers: PodborAnswers;
  recommendations: PodborRecommendation[];
  selectedId: string | null;
};

export const EMPTY_PODBOR_STATE: PodborState = {
  step: 'intro',
  answers: EMPTY_PODBOR_ANSWERS,
  recommendations: [],
  selectedId: null,
};

export function readPodborState(): PodborState {
  try {
    const raw = sessionStorage.getItem(PODBOR_STORE);
    if (!raw) return EMPTY_PODBOR_STATE;
    const parsed = JSON.parse(raw) as Partial<PodborState>;
    const answers = { ...EMPTY_PODBOR_ANSWERS, ...parsed.answers };
    return {
      step: parsed.step ?? 'intro',
      answers: {
        ...answers,
        suggestedGoals: sanitizeSuggestedGoals(answers.suggestedGoals),
        wishes: clipPodborWishes(answers.wishes),
      },
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      selectedId: typeof parsed.selectedId === 'string' ? parsed.selectedId : null,
    };
  } catch {
    return EMPTY_PODBOR_STATE;
  }
}

export function writePodborState(state: PodborState) {
  try {
    sessionStorage.setItem(PODBOR_STORE, JSON.stringify(state));
  } catch {
    /* private mode */
  }
}

export function clearPodborState() {
  try {
    sessionStorage.removeItem(PODBOR_STORE);
  } catch {
    /* private mode */
  }
}

const PODBOR_RETURN_KEY = 'loomixx-podbor-return';

/** Только внутренний путь приложения: без `//`, схемы и обратных слэшей. */
export function isSafeAppPath(path: string): boolean {
  return (
    path.startsWith('/') &&
    !path.startsWith('//') &&
    !path.includes('\\') &&
    !path.includes('://') &&
    path !== '/podbor'
  );
}

export function rememberPodborReturn(path: string) {
  if (!isSafeAppPath(path)) return;
  try {
    sessionStorage.setItem(PODBOR_RETURN_KEY, path);
  } catch {
    /* private mode */
  }
}

export function readPodborReturn(): string {
  try {
    const value = sessionStorage.getItem(PODBOR_RETURN_KEY);
    if (value && isSafeAppPath(value)) return value;
  } catch {
    /* private mode */
  }
  return '/';
}
