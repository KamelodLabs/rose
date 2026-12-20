'use client';
import { useSyncExternalStore, useState } from 'react';

function subscribe(fn: () => void) {
  window.addEventListener('storage', fn);
  window.addEventListener('operations', fn);
  return () => {
    window.removeEventListener('storage', fn);
    window.removeEventListener('operations', fn);
  };
}
export function useShelf<T>(id: string, initial: T) {
  const key = 'duspine/ops/v1/' + id;
  const [feedback, tell] = useState('');
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  function write(value: T) {
    try {
      if (read(key) !== raw) throw Error();
      localStorage.setItem(key, JSON.stringify(value));
      window.dispatchEvent(new Event('operations'));
      tell('Cambios guardados en este navegador.');
      return true;
    } catch {
      tell('No se pudo guardar. Comprueba el espacio y los cambios en otras pestañas.');
      return false;
    }
  }
  try {
    return { data: raw ? (JSON.parse(raw) as T) : initial, write, feedback };
  } catch {
    return {
      data: initial,
      write: () => false,
      feedback: 'Datos no válidos. Se conserva el original.',
    };
  }
}
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
export const stamp = () => new Date().toISOString();
export const date = (iso: string) => new Date(iso).toLocaleString('es-MX');
export const uuid = () => crypto.randomUUID();
