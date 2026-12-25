import {
  clipPodborWishes,
  clipSuggestedGoals,
  EMPTY_PODBOR_ANSWERS,
  PODBOR_STORE,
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
        suggestedGoals: clipSuggestedGoals(answers.suggestedGoals),
        wishes: typeof answers.wishes === 'string' ? clipPodborWishes(answers.wishes) : '',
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
