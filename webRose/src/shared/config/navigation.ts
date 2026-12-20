import type { IconName } from '@/shared/ui/icon';

export type NavigationItem = {
  href: string;
  label: string;
  /** A glyph, or `agent` for Dosp's orb, drawn in black and white. */
  icon: IconName | 'agent';
};

export const primaryNavigation: NavigationItem[] = [
  { href: '/', label: 'Dosp', icon: 'agent' },
  { href: '/resumen', label: 'Resumen', icon: 'summary' },
  { href: '/programa', label: 'Programa', icon: 'gantt' },
  { href: '/campo', label: 'Campo', icon: 'site' },
  { href: '/evidencia', label: 'Evidencia', icon: 'viewfinder' },
  { href: '/alertas', label: 'Alertas', icon: 'bell' },
];

/** Pages reached from inside other pages, not from the rail. */
const otherSections: Record<string, string> = {
  '/asistente': 'Asistente',
  '/resumen': 'Resumen',
};

/** The module a path belongs to, shown in the top bar beside the project; none on the home. */
export function sectionLabel(pathname: string): string | null {
  if (pathname === '/') return null;
  const section = `/${pathname.split('/')[1] ?? ''}`;
  const item = primaryNavigation.find((entry) => entry.href === section);
  return item?.label ?? otherSections[section] ?? null;
}
