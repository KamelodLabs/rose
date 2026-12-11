'use client';

import { useState, type KeyboardEvent } from 'react';
import type { Requirement } from '@/shared/ui/requirements';
import { modifierKey } from '../hooks/use-page-shortcuts';
import type { PhotoPicks } from '../hooks/use-photo-picks';
import { useRecordForm, type Saved } from '../hooks/use-record-form';
import { dueChoices, formatDay } from '../model/format';
import {
  ASSIGNEE_MAX,
  ISSUE_KINDS,
  ISSUE_PRIORITIES,
  kindLabel,
  PHOTOS_MAX,
  PLACE_MAX,
  priorityLabel,
  type ActivityChoice,
  type IssueActivity,
  type IssueKind,
  type IssuePriority,
  type ReportAction,
} from '../model/issue';
import { FormError } from './form-error';
import { PhotoField } from './photo-field';
import { RecordBar } from './record-bar';
import { ActivityField, ChoiceField, TextField, TitleField } from './report-fields';

type ReportValues = {
  title: string;
  place: string;
  kind: IssueKind | null;
  priority: IssuePriority;
  activity: IssueActivity | null;
  assignee: string;
  dueOn: string | null;
};

const EMPTY: ReportValues = {
  title: '',
  place: '',
  kind: null,
  priority: 'normal',
  activity: null,
  assignee: '',
  dueOn: null,
};

const KINDS = ISSUE_KINDS.map((kind) => ({ value: kind, label: kindLabel[kind] }));
const PRIORITIES = ISSUE_PRIORITIES.map((priority) => ({
  value: priority,
  label: priorityLabel[priority],
  critical: priority === 'critical',
}));

/** What reporting needs: a photo, what happened, where and its kind. */
function requirementsOf(values: ReportValues, photos: number): Requirement[] {
  return [
    { label: 'Foto', done: photos > 0 },
    { label: 'Qué pasó', done: values.title.trim() !== '' },
    { label: 'Dónde', done: values.place.trim() !== '' },
    { label: 'Tipo', done: values.kind !== null },
  ];
}

/** What the chips and lists picked, sent with the boxes typed in. */
function HiddenValues({ values }: { values: ReportValues }) {
  return (
    <>
      <input type="hidden" name="kind" value={values.kind ?? ''} />
      <input type="hidden" name="priority" value={values.priority} />
      <input type="hidden" name="activityProgram" value={values.activity?.program ?? ''} />
      <input type="hidden" name="activityName" value={values.activity?.name ?? ''} />
      <input type="hidden" name="dueOn" value={values.dueOn ?? ''} />
    </>
  );
}

type IssueReportProps = {
  /** The photos picked, kept by the page, where they also come in dropped or pasted. */
  photos: PhotoPicks;
  onPhotos: (files: File[]) => void;
  activities: readonly ActivityChoice[];
  /** Places and people the obra already used, most recent first. */
  recent: { places: readonly string[]; assignees: readonly string[] };
  today: string;
  report: ReportAction;
  onSaved: (saved: Saved) => void;
  onCancel: () => void;
};

/**
 * Reporting an incidencia (DEC-031, DEC-033), in two columns on a desk: the incidencia itself on
 * the left (what happened, where, its kind and priority), and on the right, under the scene's roll,
 * its photos and, if it helps, the program activity it touches, who attends it and by when. On one
 * column the photos come first. The bar under it says what reporting still needs and stamps where
 * the device is, which device and the hour; the button arms once nothing is missing, and ⌘↵ sends
 * it from any field.
 */
export function IssueReport({
  photos,
  onPhotos,
  activities,
  recent,
  today,
  report,
  onSaved,
  onCancel,
}: IssueReportProps) {
  const [values, setValues] = useState(EMPTY);
  const set = (change: Partial<ReportValues>) => setValues((now) => ({ ...now, ...change }));
  const form = useRecordForm({ action: report, idName: 'id', photos: photos.picks, onSaved });
  const requirements = requirementsOf(values, photos.picks.length);
  const ready = requirements.every((item) => item.done);
  const key = modifierKey();
  const sendOnShortcut = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (ready && !form.pending) event.currentTarget.requestSubmit();
  };
  return (
    <form
      action={form.submit}
      onKeyDown={sendOnShortcut}
      aria-labelledby="reporte-titulo"
      className="evidence-report"
    >
      <h2 id="reporte-titulo" className="sr-only">
        Reportar incidencia
      </h2>
      <div className="report-grid">
        <div className="report-col">
          <TitleField value={values.title} onChange={(title) => set({ title })} />
          <TextField
            label="Dónde"
            name="place"
            required
            value={values.place}
            max={PLACE_MAX}
            placeholder="Ej. Nivel 3, eje C-4"
            recent={recent.places}
            onChange={(place) => set({ place })}
          />
          <ChoiceField
            label="Tipo"
            options={KINDS}
            value={values.kind}
            onChange={(kind) => set({ kind })}
          />
          <ChoiceField
            label="Prioridad"
            options={PRIORITIES}
            value={values.priority}
            clearable={false}
            onChange={(priority) => set({ priority: priority ?? 'normal' })}
          />
        </div>
        <div className="report-col">
          <PhotoField
            label="Fotos"
            picks={photos.picks}
            max={PHOTOS_MAX}
            onFiles={onPhotos}
            onRemove={photos.remove}
            hint={
              <>
                Hasta {PHOTOS_MAX} fotos.
                <span className="keys-only">
                  {' '}
                  También puedes arrastrarlas o pegarlas ({key} V).
                </span>
              </>
            }
          />
          <ActivityField
            activities={activities}
            value={values.activity}
            onChange={(activity) => set({ activity })}
          />
          <TextField
            label="Responsable"
            name="assignee"
            value={values.assignee}
            max={ASSIGNEE_MAX}
            placeholder="Quién la atiende"
            recent={recent.assignees}
            onChange={(assignee) => set({ assignee })}
          />
          <ChoiceField
            label="Fecha límite"
            options={dueChoices(today).map((choice) => ({
              value: choice.day,
              label: choice.label,
            }))}
            value={values.dueOn}
            onChange={(dueOn) => set({ dueOn })}
            after={
              values.dueOn ? (
                <span key={values.dueOn} className="odometer ml-1 text-xs text-muted">
                  {formatDay(values.dueOn)}
                </span>
              ) : null
            }
          />
        </div>
      </div>
      <HiddenValues values={values} />
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
      <RecordBar
        fix={form.fix}
        device={form.device}
        label="Para reportar"
        requirements={requirements}
        action={{ label: 'Reportar', icon: 'viewfinder', shortcut: `${key} ↵` }}
        pending={form.pending}
        onCancel={onCancel}
      />
    </form>
  );
}
