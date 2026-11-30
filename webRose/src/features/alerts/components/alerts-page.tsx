import { alerts, alertSeverityLabel, type Alert } from '@/shared/fixtures/demo-data';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { ButtonLink } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { AlertComposer } from './alert-composer';

const severityTone: Record<string, BadgeTone> = {
  critical: 'danger',
  high: 'warning',
  info: 'info',
};

const targetSegments = [
  'Toda la obra',
  'Residencia de obra',
  'Superintendencia',
  'Cuadrillas y capataces',
  'Gerencia central',
];

function AlertItem({ alert }: { alert: Alert }) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          tone={severityTone[alert.severity]}
          icon={alert.severity === 'critical' ? 'alert-triangle' : 'info'}
        >
          {alertSeverityLabel[alert.severity]}
        </Badge>
        <Badge tone={alert.status === 'Resuelta' ? 'success' : 'neutral'}>{alert.status}</Badge>
        <span className="numeric ml-auto font-mono text-[11px] text-muted">{alert.time}</span>
      </div>
      <h3 className="mt-2 text-[13px] font-semibold leading-snug text-ink">{alert.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">{alert.body}</p>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <Icon name="users" size={11} />
          {alert.segment}
        </span>
        <span aria-hidden="true">·</span>
        <span>{alert.project}</span>
      </p>
    </li>
  );
}

function ActiveAlerts() {
  const active = alerts.filter((alert) => alert.status !== 'Resuelta');
  return (
    <Card className="p-5 xl:col-span-7" aria-labelledby="alertas-activas-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="alertas-activas-title" className="text-base font-semibold text-ink">
            Alertas activas
          </h2>
          <p className="mt-1 text-xs text-muted">Avisos abiertos o en revisión en la obra.</p>
        </div>
        <Badge tone="danger">{active.length} activas</Badge>
      </div>
      <ul className="mt-4 divide-y divide-line/80">
        {active.map((alert) => (
          <AlertItem key={alert.id} alert={alert} />
        ))}
      </ul>
    </Card>
  );
}

function ResolvedAlerts() {
  const resolved = alerts.filter((alert) => alert.status === 'Resuelta');
  return (
    <Card className="p-5 xl:col-span-7" aria-labelledby="alertas-resueltas-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="alertas-resueltas-title" className="text-base font-semibold text-ink">
            Resueltas
          </h2>
          <p className="mt-1 text-xs text-muted">Cierres recientes del canal local.</p>
        </div>
        <Badge tone="success">{resolved.length} cerradas</Badge>
      </div>
      <ul className="mt-4 divide-y divide-line/80">
        {resolved.map((alert) => (
          <AlertItem key={alert.id} alert={alert} />
        ))}
      </ul>
    </Card>
  );
}

function SegmentsCard() {
  return (
    <Card className="p-5" aria-labelledby="segmentos-title">
      <h2 id="segmentos-title" className="text-base font-semibold text-ink">
        Segmentos de envío
      </h2>
      <p className="mt-1 text-xs text-muted">Destinatarios disponibles en esta demostración.</p>
      <ul className="mt-3 divide-y divide-line/80">
        {targetSegments.map((segment) => {
          const count = alerts.filter((alert) => alert.segment === segment).length;
          return (
            <li key={segment} className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="text-ink">{segment}</span>
              <span className="numeric font-mono text-[11px] text-muted">{count}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function AlertsPage() {
  const active = alerts.filter((alert) => alert.status !== 'Resuelta').length;
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Alertas"
        description="Avisos dirigidos a la obra, con severidad y segmento. La composición es local; la entrega a dispositivos queda fuera de alcance."
        meta={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="bell" size={13} />
            {active} activas de {alerts.length} · Actualizado 09:41
          </span>
        }
        actions={
          <ButtonLink href="/campo" variant="secondary" icon="workflow">
            Ver campo
          </ButtonLink>
        }
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-7">
          <ActiveAlerts />
          <ResolvedAlerts />
        </div>
        <div className="flex flex-col gap-6 xl:col-span-5">
          <AlertComposer />
          <SegmentsCard />
          <EmptyState
            icon="clock"
            title="Sin alertas programadas"
            description="No hay envíos diferidos en esta demostración. El compositor no guarda ni entrega datos."
          />
        </div>
      </div>
    </div>
  );
}
