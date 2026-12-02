import type { Metadata } from 'next';
import { AlertsPage, getAlerts } from '@/features/alerts';

export const metadata: Metadata = {
  title: 'Alertas',
};

export default async function AlertasPage() {
  const alerts = await getAlerts();
  return <AlertsPage alerts={alerts} />;
}
