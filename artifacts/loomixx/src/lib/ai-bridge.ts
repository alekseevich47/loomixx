export const AI_ASK_EVENT = 'loomixx:ai-ask';
export const AI_OPEN_EVENT = 'loomixx:ai-open';
export const AI_BRIEF_EVENT = 'loomixx:ai-brief';
export const AI_BRIEF_STORE = 'loomixx-ai-brief';
export const LUMIK_CHOOSE_QUESTION = 'Не знаю, что выбрать. Помоги!';

export function askLumik(question: string) {
  const text = question.trim().slice(0, 2000);
  if (!text) return;
  window.dispatchEvent(new CustomEvent(AI_ASK_EVENT, { detail: { question: text } }));
}

export function openLumik() {
  window.dispatchEvent(new CustomEvent(AI_OPEN_EVENT));
}

export function submitLumikBrief(text: string) {
  const next = text.trim().slice(0, 2000);
  if (!next) return;
  try {
    sessionStorage.setItem(AI_BRIEF_STORE, next);
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new CustomEvent(AI_BRIEF_EVENT, { detail: { question: next } }));
}

export function readLumikBrief(): string {
  try {
    return sessionStorage.getItem(AI_BRIEF_STORE) ?? '';
  } catch {
    return '';
  }
}
