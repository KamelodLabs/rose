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
  { href: '/drive', label: 'Drive', icon: 'folder' },
  { href: '/alertas', label: 'Alertas', icon: 'bell' },
];
