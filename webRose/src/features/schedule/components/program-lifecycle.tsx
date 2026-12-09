'use client';

import { useActionState, useState, type ReactNode } from 'react';
import { Button, type ButtonVariant } from '@/shared/ui/button';
import {
  idleChange,
  type ChangeAction,
  type ChangeOp,
  type ChangeState,
} from '../model/change-state';
import { inForceOf, neverInForce } from '../model/lifecycle';
import type { ProgramSummary, RevisionSummary } from '../model/program';
import { ReasonField } from './detail-fields';
import { StartDateField } from './start-date-field';

type ChangeDone = Extract<ChangeState, { status: 'done' }>;

type PanelProps = {
  op: ChangeOp;
  change: ChangeAction;
  program: ProgramSummary;
  /** The revision in view: the draft an activation or a discard is about. */
  inView: RevisionSummary;
  revisions: RevisionSummary[];
  today: string;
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

type ActivateProps = { startsOn: string; replacing: boolean; today: string };

/** The start date, picked as in the upload's details, and over a revision in force, the reason. */
function ActivateFields({ startsOn, replacing, today }: ActivateProps) {
  const [day, setDay] = useState(startsOn);
  const [reason, setReason] = useState('');
  return (
    <div className="mt-4 grid items-start gap-5 md:grid-cols-2 md:gap-8">
      <StartDateField value={day} onChange={setDay} today={today} name="startsOn" />
      {replacing ? <ReasonField value={reason} onChange={setReason} name="reason" /> : null}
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

function activateText({ inView, revisions, today }: PanelProps): PanelText {
  const inForce = inForceOf(revisions);
  const startsOn = inView.startsOn ?? inForce?.startsOn ?? '';
  if (!inForce) {
    return {
      title: 'Activar el programa',
      body: 'Desde ahora el avance de campo se mide contra este programa, que queda como el programa original (línea base).',
      submit: 'Activar',
      variant: 'primary',
      fields: <ActivateFields startsOn={startsOn} replacing={false} today={today} />,
    };
  }
  return {
    title: `Activar la revisión ${inView.revision}`,
    body: `Desde ahora el avance se mide contra esta revisión, y la revisión ${inForce.revision} queda como anterior.`,
    submit: 'Activar',
    variant: 'primary',
    fields: <ActivateFields startsOn={startsOn} replacing today={today} />,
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
