'use client';

import { Button, ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

/** Route-level error boundary. Never shows the raw error: server messages may leak internals. */
export default function RouteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-xl py-16">
      <EmptyState
        icon="alert-triangle"
        title="No pudimos cargar esta vista"
        description="Intenta cargar la vista de nuevo. Si el problema continúa, puedes volver a Dosp."
        action={
          <div className="flex flex-wrap gap-2">
            <Button icon="refresh-cw" onClick={() => retry()}>
              Reintentar
            </Button>
            <ButtonLink href="/" variant="secondary">
              Volver a Dosp
            </ButtonLink>
          </div>
        }
      />
    </div>
  );
}
