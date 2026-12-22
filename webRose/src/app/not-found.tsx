import { ButtonLink } from '@/shared/ui/button';
import { BrandMark } from '@/shared/ui/brand-mark';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5 py-16">
      <span className="flex h-12 w-12 items-center justify-center rounded-container bg-context text-on-context">
        <BrandMark size={28} />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          Enlace no disponible
        </p>
        <h1 className="mt-2 text-[2rem] font-semibold leading-tight tracking-[-0.03em] text-ink">
          No encontramos esta página
        </h1>
        <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-muted">
          Comprueba que el enlace esté completo o continúa en la obra activa.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href="/resumen" icon="dashboard">
          Ir al resumen
        </ButtonLink>
        <ButtonLink href="/programa" variant="secondary" icon="layers">
          Ver programa
        </ButtonLink>
      </div>
    </div>
  );
}
