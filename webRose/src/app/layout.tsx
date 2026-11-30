import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/shared/ui/app-shell';

export const metadata: Metadata = {
  title: {
    default: 'Duspine · Obra bajo control',
    template: '%s · Duspine',
  },
  description:
    'Plataforma de operación de obra: avance físico y financiero, campo, documentos, alertas y asistente.',
  applicationName: 'Duspine',
  icons: {
    icon: '/favicon.svg',
  },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F1F3F4' },
    { media: '(prefers-color-scheme: dark)', color: '#191C1D' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es-MX" className="h-full antialiased">
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
