export { useShelf } from '@/shared/lib/use-shelf';
export const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
export const stamp = () => new Date().toISOString();
export const date = (iso: string) => new Date(iso).toLocaleString('es-MX');
export const uuid = () => crypto.randomUUID();
