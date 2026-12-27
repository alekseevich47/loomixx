export const PODBOR_STORE = 'loomixx-podbor';

export const PODBOR_GOALS = [
  { id: 'launch', label: 'Запустить IT-решение с нуля' },
  { id: 'update', label: 'Обновить текущее IT-решение' },
  { id: 'clients', label: 'Привлекать больше клиентов' },
  { id: 'automate', label: 'Автоматизировать рутину и процессы' },
  { id: 'service', label: 'Улучшить сервис для клиентов' },
  { id: 'other', label: 'Другое' },
] as const;

export type PodborGoalId = (typeof PODBOR_GOALS)[number]['id'];

export const PODBOR_SCALES = [
  { id: 'solo', title: 'Одиночка', text: 'работаю один' },
  { id: 'small', title: 'Малый бизнес', text: 'до 10 сотрудников' },
  { id: 'medium', title: 'Средний бизнес', text: '10–100 сотрудников' },
  { id: 'large', title: 'Крупный бизнес', text: 'от 100 сотрудников' },
] as const;

export type PodborScaleId = (typeof PODBOR_SCALES)[number]['id'];

export const PODBOR_BUDGETS = [
  { id: 'under30', label: 'До 30 000 ₽', ceiling: 30_000 },
  { id: '30to50', label: '30 000 – 50 000 ₽', ceiling: 50_000 },
  { id: '50to100', label: '50 000 – 100 000 ₽', ceiling: 100_000 },
  { id: 'over100', label: 'От 100 000 ₽', ceiling: Number.POSITIVE_INFINITY },
] as const;

export type PodborBudgetId = (typeof PODBOR_BUDGETS)[number]['id'];

export const SUGGESTED_GOAL_MAX_LENGTH = 80;
export const SUGGESTED_GOAL_MAX_COUNT = 6;
export const PODBOR_WISHES_MAX_LENGTH = 500;
export const PODBOR_WISHES_MAX = PODBOR_WISHES_MAX_LENGTH;

export type PodborAnswers = {
  businessName: string;
  categoryId: string | null;
  categoryTitle: string;
  customBusiness: boolean;
  goals: PodborGoalId[];
  customGoal: string;
  suggestedGoals: string[];
  wishes: string;
  scale: PodborScaleId | null;
  budget: PodborBudgetId | null;
};

export type PodborStep =
  | 'intro'
  | 'business'
  | 'goals'
  | 'scale'
  | 'budget'
  | 'wishes'
  | 'matching'
  | 'results'
  | 'lead';

export type PodborRecommendation = {
  productId: string;
  why: string;
  details?: string;
  score: number;
};

export const EMPTY_PODBOR_ANSWERS: PodborAnswers = {
  businessName: '',
  categoryId: null,
  categoryTitle: '',
  customBusiness: false,
  goals: [],
  customGoal: '',
  suggestedGoals: [],
  wishes: '',
  scale: null,
  budget: null,
};

export function clipPodborWishes(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, PODBOR_WISHES_MAX_LENGTH);
}

const BASE_GOAL_LABELS = new Set(PODBOR_GOALS.map((goal) => goal.label.toLowerCase()));

export function sanitizeSuggestedGoals(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const text = entry.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, SUGGESTED_GOAL_MAX_LENGTH);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key) || BASE_GOAL_LABELS.has(key)) continue;
    seen.add(key);
    items.push(text);
    if (items.length >= SUGGESTED_GOAL_MAX_COUNT) break;
  }
  return items;
}

export function needsAiMatch(answers: PodborAnswers): boolean {
  return answers.customBusiness || answers.goals.includes('other') || answers.customGoal.trim().length > 0;
}

export function goalLabels(answers: PodborAnswers): string[] {
  const base = answers.goals.map((id) => {
    if (id === 'other' && answers.customGoal.trim()) return answers.customGoal.trim();
    return PODBOR_GOALS.find((goal) => goal.id === id)?.label ?? id;
  });
  return [...base, ...sanitizeSuggestedGoals(answers.suggestedGoals)];
}

export function scaleLabel(id: PodborScaleId | null): string {
  const item = PODBOR_SCALES.find((scale) => scale.id === id);
  return item ? `${item.title} (${item.text})` : '—';
}

export function budgetLabel(id: PodborBudgetId | null): string {
  return PODBOR_BUDGETS.find((budget) => budget.id === id)?.label ?? '—';
}
