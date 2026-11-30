import type { IconName } from '@/shared/ui/icon';

export type NavigationItem = {
  href: string;
  label: string;
  icon: IconName;
};

export const primaryNavigation: NavigationItem[] = [
  { href: '/', label: 'Resumen', icon: 'dashboard' },
  { href: '/programa', label: 'Programa', icon: 'layers' },
  { href: '/campo', label: 'Campo', icon: 'workflow' },
  { href: '/drive', label: 'Drive', icon: 'folder' },
  { href: '/alertas', label: 'Alertas', icon: 'bell' },
  { href: '/asistente', label: 'Asistente', icon: 'chart-line' },
];
