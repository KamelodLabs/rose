import type { Goal } from './goals';

export type Thread = { goals: Goal[]; memory: string; brief: boolean };
export const empty: Thread = { goals: [], memory: '', brief: false };
const key = (id: string) => 'duspine/thread/v1/' + id;
export function rawThread(id: string) {
  try {
    return localStorage.getItem(key(id));
  } catch {
    return null;
  }
}
export function decode(raw: string | null): Thread {
  if (raw === null) return empty;
  const parsed = JSON.parse(raw);
  if (
    !Array.isArray(parsed?.goals) ||
    parsed.goals.some((g: Goal) => typeof g?.body !== 'string' || typeof g.prompt !== 'string')
  )
    throw Error('Historial no válido');
  return parsed;
}
export function loadThread(id: string) {
  return decode(rawThread(id));
}
export function saveThread(id: string, thread: Thread) {
  localStorage.setItem(key(id), JSON.stringify(thread));
  window.dispatchEvent(new Event('dosp-change'));
}
export function listen(refresh: () => void) {
  window.addEventListener('dosp-change', refresh);
  window.addEventListener('storage', refresh);
  return () => {
    window.removeEventListener('dosp-change', refresh);
    window.removeEventListener('storage', refresh);
  };
}
