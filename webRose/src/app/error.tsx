'use client';

import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

/** Route-level error boundary. Never shows the raw error: server messages may leak internals. */
export default function RouteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-xl py-16">
      <EmptyState
        icon="alert-triangle"
        title="No pudimos cargar esta vista"
        description="La información de la obra no respondió. Vuelve a intentarlo; si persiste, revisa la conexión con apiRose."
        action={
          <Button icon="refresh-cw" onClick={() => retry()}>
            Reintentar
          </Button>
        }
      />
    </div>
  );
}
