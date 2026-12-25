import { sanitizeSuggestedGoals } from '@/lib/podbor-types';

export type PodborGoalsRequest = {
  businessName: string;
  categoryId: string | null;
  categoryTitle: string;
  customBusiness: boolean;
};

function goalsUrl() {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/ai/podbor-goals`;
}

function readSuggestedGoals(data: unknown): unknown {
  if (!data || typeof data !== 'object') return [];
  const record = data as { suggestedGoals?: unknown };
  return Array.isArray(record.suggestedGoals) ? record.suggestedGoals : [];
}

/** POST /api/ai/podbor-goals → { suggestedGoals, source }. Missing endpoint or fallback → []. */
export async function fetchPodborSuggestedGoals(
  request: PodborGoalsRequest,
  signal?: AbortSignal,
): Promise<string[]> {
  const businessName = request.businessName.trim().slice(0, 120);
  if (!businessName) return [];
  try {
    const categoryTitle = request.categoryTitle.trim().slice(0, 80);
    const response = await fetch(goalsUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName,
        categoryId: request.categoryId,
        ...(categoryTitle ? { categoryTitle } : {}),
        customBusiness: request.customBusiness,
      }),
      signal,
    });
    if (!response.ok) return [];
    const data = await response.json().catch(() => null);
    return sanitizeSuggestedGoals(readSuggestedGoals(data));
  } catch (error) {
    if (signal?.aborted) throw error;
    return [];
  }
}
