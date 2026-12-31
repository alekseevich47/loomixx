import { collectLeadJourney } from '@/lib/visit-trail';

export const LEAD_EMAIL = 'loomixx.dev@yandex.ru';

export async function postLead(payload: Record<string, unknown>): Promise<void> {
  const response = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/lead`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      journey: collectLeadJourney(),
    }),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(data?.message || `Не удалось отправить заявку. Напишите на ${LEAD_EMAIL}.`);
  }
}

export function leadErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message !== 'Failed to fetch') return error.message;
  return `Нет связи с сервером. Напишите на ${LEAD_EMAIL}.`;
}
