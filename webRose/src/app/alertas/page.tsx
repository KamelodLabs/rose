import type { Metadata } from 'next';
import { AlertsPage } from '@/features/alerts';

export const metadata: Metadata = {
  title: 'Alertas',
};

export default function AlertasPage() {
  return <AlertsPage />;
}
