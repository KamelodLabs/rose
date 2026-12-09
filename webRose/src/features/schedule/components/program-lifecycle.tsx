'use client';

import { useActionState, type ReactNode } from 'react';
import { Button, type ButtonVariant } from '@/shared/ui/button';
import {
  idleChange,
  type ChangeAction,
  type ChangeOp,
  type ChangeState,
} from '../model/change-state';
import { REASON_MAX } from '../model/import-state';
import { inForceOf, neverInForce } from '../model/lifecycle';
import type { ProgramSummary, RevisionSummary } from '../model/program';

type ChangeDone = Extract<ChangeState, { status: 'done' }>;

type PanelProps = {
  op: ChangeOp;
  change: ChangeAction;
  program: ProgramSummary;
  /** The revision in view: the draft an activation or a discard is about. */
  inView: RevisionSummary;
  revisions: RevisionSummary[];
  onDone: (done: ChangeDone) => void;
  onCancel: () => void;
};

type PanelText = {
  title: string;
  body: string;
  submit: string;
  variant: ButtonVariant;
  fields?: ReactNode;
};

const FIELD = 'h-9 rounded-control border border-control-line bg-surface px-2 text-[13px] text-ink';

function ActivateFields({ startsOn, replacing }: { startsOn: string; replacing: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap items-start gap-3">
      <label className="flex flex-col gap-1 text-xs text-muted">
        Fecha de inicio
        <input type="date" name="startsOn" required defaultValue={startsOn} className={FIELD} />
      </label>
      {replacing ? (
        <label className="flex min-w-[16rem] flex-1 flex-col gap-1 text-xs text-muted">
          Motivo del cambio
          <input
            type="text"
            name="reason"
            required
            maxLength={REASON_MAX}
            placeholder="Ej. atraso en cimentación por lluvias"
            className={FIELD}
          />
        </label>
      ) : null}
    </div>
  );
}

const CLOSE_FIELDS = (
  <fieldset className="mt-3 space-y-1.5 text-xs text-ink">
    <legend className="sr-only">Por qué se cierra</legend>
    <label className="flex items-center gap-2">
      <input type="radio" name="closing" value="concluido" defaultChecked />
      Concluido: su trabajo terminó
    </label>
    <label className="flex items-center gap-2">
      <input type="radio" name="closing" value="sin-efecto" />
      Sin efecto: se canceló o lo sustituye otro programa
    </label>
  </fieldset>
);

function activateText({ inView, revisions }: PanelProps): PanelText {
  const inForce = inForceOf(revisions);
  const startsOn = inView.startsOn ?? inForce?.startsOn ?? '';
  if (!inForce) {
    return {
      title: 'Activar el programa',
      body: 'Desde ahora el avance de campo se mide contra este programa, que queda como el programa original (línea base).',
      submit: 'Activar',
      variant: 'primary',
      fields: <ActivateFields startsOn={startsOn} replacing={false} />,
    };
  }
  return {
    title: `Activar la revisión ${inView.revision}`,
    body: `Desde ahora el avance se mide contra esta revisión, y la revisión ${inForce.revision} queda como anterior.`,
    submit: 'Activar',
    variant: 'primary',
    fields: <ActivateFields startsOn={startsOn} replacing />,
  };
}

/** What each panel says and asks (DEC-027). */
const TEXTS: Record<ChangeOp, (props: PanelProps) => PanelText> = {
  activate: activateText,
  discard: ({ inView }) => ({
    title: `Descartar el borrador (revisión ${inView.revision})`,
    body: 'Se borra con su archivo. La revisión vigente no cambia.',
    submit: 'Descartar borrador',
    variant: 'danger',
  }),
  delete: ({ program, revisions }) => ({
    title: `Eliminar ${program.name}`,
    body: neverInForce(revisions)
      ? 'Nunca estuvo vigente, así que se borra con sus archivos. No se puede deshacer.'
      : 'Ya estuvo vigente: no se elimina, se cierra.',
    submit: 'Eliminar programa',
    variant: 'danger',
  }),
  close: ({ program }) => ({
    title: `Cerrar ${program.name}`,
    body: 'Queda de solo lectura, con su historial, y ya no recibe revisiones.',
    submit: 'Cerrar programa',
    variant: 'primary',
    fields: CLOSE_FIELDS,
  }),
};

/**
 * One life-cycle change of the program in view (DEC-027), asked inline under the bar: activate the
 * draft (start date and, over a revision in force, the reason), discard it, delete the program or
 * close it. The server action says why when it refuses.
 */
export function LifecyclePanel(props: PanelProps) {
  const { op, change, program, onDone, onCancel } = props;
  // Reported as soon as the server answers: the page it refreshes may no longer hold the panel.
  const [state, formAction, pending] = useActionState(
    async (previous: ChangeState, formData: FormData) => {
      const next = await change(previous, formData);
      if (next.status === 'done') onDone(next);
      return next;
    },
    idleChange,
  );
  const text = TEXTS[op](props);

  return (
    <form
      action={formAction}
      aria-labelledby="cambio-title"
      className="rise mx-4 mb-4 rounded-container border border-line bg-raised p-4"
    >
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="programId" value={program.id} />
      <h3 id="cambio-title" className="text-sm font-semibold text-ink">
        {text.title}
      </h3>
      <p className="mt-1 max-w-[70ch] text-xs leading-relaxed text-muted">{text.body}</p>
      {text.fields}
      {state.status === 'error' ? (
        <p
          role="alert"
          className="mt-3 rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
        >
          {state.message}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="submit" size="sm" variant={text.variant} disabled={pending}>
          {pending ? 'Guardando…' : text.submit}
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
