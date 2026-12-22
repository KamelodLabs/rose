'use client';

import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { stillMotion } from '@/shared/lib/motion';
import type { Requirement } from '@/shared/ui/requirements';
import { modifierKey } from '../hooks/use-page-shortcuts';
import type { PhotoPicks } from '../hooks/use-photo-picks';
import { useRecordForm, type Saved } from '../hooks/use-record-form';
import { SEAL_MS, SENDING_MS, type ReportDraft, type ScenePhase } from '../lib/grain-report';
import { PersonPicker } from '@/shared/ui/person-picker';
import { dueChoices } from '../model/format';
import {
  ASSIGNEE_MAX,
  COMMENTS_MAX,
  ISSUE_KINDS,
  ISSUE_PRIORITIES,
  issueCode,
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
import { EvidenceScene, type SceneShot } from './evidence-scene';
import { FormError } from './form-error';
import { PhotoStage } from './photo-stage';
import { RecordBar } from './record-bar';
import { ActivityField, ChoiceField, NoteField, TitleField } from './report-fields';

type ReportValues = {
  title: string;
  place: string;
  kind: IssueKind | null;
  priority: IssuePriority;
  activity: IssueActivity | null;
  assignee: string;
  dueOn: string | null;
  /** Its comments: what else was seen, since when, who was told. */
  note: string;
};

type SetValues = (change: Partial<ReportValues>) => void;

const EMPTY: ReportValues = {
  title: '',
  place: '',
  kind: null,
  priority: 'normal',
  activity: null,
  assignee: '',
  dueOn: null,
  note: '',
};

const KINDS = ISSUE_KINDS.map((kind) => ({ value: kind, label: kindLabel[kind] }));
const PRIORITIES = ISSUE_PRIORITIES.map((priority) => ({
  value: priority,
  label: priorityLabel[priority],
  critical: priority === 'critical',
}));

/** What reporting needs: a photo, its title, where and its kind. */
function requirementsOf(values: ReportValues, photos: number): Requirement[] {
  return [
    { label: 'Foto', done: photos > 0 },
    { label: 'Título', done: values.title.trim() !== '' },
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

type ReportHeadProps = {
  headingId: string;
  code: string;
  values: ReportValues;
  set: SetValues;
  recentPlaces: readonly string[];
  /** `Dónde` takes or leaves the focus: the scene shows the obra's floors and axes. */
  onAim: (aiming: boolean) => void;
  sealed: boolean;
};

/**
 * The top of the report, beside its scene: its code, its title as the headline, where and its
 * kind, which the scene draws as they are said.
 */
function ReportHead({
  headingId,
  code,
  values,
  set,
  recentPlaces,
  onAim,
  sealed,
}: ReportHeadProps) {
  const place = useRef<HTMLInputElement>(null);
  return (
    <div className="report-head" inert={sealed}>
      <h2 id={headingId} className="report-eyebrow">
        Nueva incidencia{' '}
        <span key={code} className="report-eyebrow__code odometer numeric">
          {code}
        </span>
      </h2>
      <TitleField
        value={values.title}
        onChange={(title) => set({ title })}
        onNext={() => place.current?.focus()}
      />
      <PersonPicker
        place
        label="Dónde"
        name="place"

        required
        inputRef={place}
        value={values.place}
        max={PLACE_MAX}
        placeholder="Ej. Nivel 3, eje C-4"
        recent={recentPlaces}
        onChange={(where) => set({ place: where })}
        onFocusChange={onAim}
      />
      <ChoiceField
        label="Tipo"
        options={KINDS}
        value={values.kind}
        onChange={(kind) => set({ kind })}
      />
    </div>
  );
}

type ReportDetailsProps = {
  values: ReportValues;
  set: SetValues;
  activities: readonly ActivityChoice[];
  recentAssignees: readonly string[];
  today: string;
};

/**
 * What says more of it, if it helps: its priority, the program activity it touches, who and by
 * when, and its comments, which take what room the column has left beside the photos.
 */
function ReportDetails({ values, set, activities, recentAssignees, today }: ReportDetailsProps) {
  const dates = useId();
  return (
    <div className="report-fields">
      <ChoiceField
        label="Prioridad"
        options={PRIORITIES}
        value={values.priority}
        clearable={false}
        onChange={(priority) => set({ priority: priority ?? 'normal' })}
      />
      <ActivityField
        activities={activities}
        value={values.activity}
        onChange={(activity) => set({ activity })}
      />
      <PersonPicker
        label="Responsable"
        name="assignee"
        value={values.assignee}
        max={ASSIGNEE_MAX}
        placeholder="Quién la atiende"
        recent={recentAssignees}
        onChange={(assignee) => set({ assignee })}
      />
      <label className="crew-picker">
        Fecha límite
        <input
          type="date"
          list={dates}
          value={values.dueOn ?? ''}
          onChange={(e) => set({ dueOn: e.target.value || null })}
        />
      </label>
      <datalist id={dates}>
        {dueChoices(today).map((c) => (
          <option key={c.day} value={c.day}>
            {c.label}
          </option>
        ))}
      </datalist>
      <NoteField
        label="Comentarios"
        value={values.note}
        onChange={(note) => set({ note })}
        placeholder="Qué más se vio, desde cuándo, a quién se avisó"
        max={COMMENTS_MAX}
        rows={3}
      />
    </div>
  );
}

function phaseOf(sending: boolean, sealed: boolean): ScenePhase {
  if (sealed) return 'sealed';
  return sending ? 'sending' : 'writing';
}

/** A saved report the form still holds: until the scene's tour is done, then while it seals. */
type Held = { saved: Saved; sealed: boolean; wait: number };

/**
 * Holds a saved report while the scene finishes its tour of the obra (the camera near it section
 * by section) and seals it, then lets it go to `onSaved`; at once under reduced motion, which has
 * neither to watch. `send` marks when the report left, which the tour counts from.
 */
function useSeal(onSaved: (saved: Saved) => void) {
  const sentAt = useRef(0);
  const [held, setHeld] = useState<Held | null>(null);
  const release = useEffectEvent((saved: Saved) => onSaved(saved));
  useEffect(() => {
    if (!held) return;
    const timer = held.sealed
      ? window.setTimeout(() => release(held.saved), SEAL_MS)
      : window.setTimeout(() => setHeld({ ...held, sealed: true }), held.wait);
    return () => window.clearTimeout(timer);
  }, [held]);
  const send = () => {
    sentAt.current = performance.now();
  };
  const seal = (saved: Saved) => {
    if (stillMotion()) onSaved(saved);
    else {
      const wait = Math.max(0, sentAt.current + SENDING_MS - performance.now());
      setHeld({ saved, sealed: false, wait });
    }
  };
  return { saved: held?.saved ?? null, sealed: held?.sealed ?? false, send, seal };
}

type IssueReportProps = {
  /** The code it should take, the obra's next: `INC-004`. The saved one says the code it took. */
  code: string;
  /** The photos picked, kept by the page, where they also come in dropped or pasted. */
  photos: PhotoPicks;
  onPhotos: (files: File[]) => void;
  /** Photos are being dragged over the page. */
  dragging: boolean;
  /** The photos just added, which the scene shoots. */
  shot: SceneShot | null;
  activities: readonly ActivityChoice[];
  /** Places and people the obra already used, most recent first. */
  recent: { places: readonly string[]; assignees: readonly string[] };
  today: string;
  report: ReportAction;
  onSaved: (saved: Saved) => void;
  onCancel: () => void;
};

/**
 * Reporting an incidencia (DEC-031, DEC-033). Its head sits beside the scene: the code it will
 * take, its title as the card's headline, where (which the obra traces as it is written) and its
 * kind. Under them, its photos large on the left, and on the right its priority and, if it helps,
 * the program activity it touches, who attends it, by when and its comments; on one column they
 * stack. The bar
 * under it says what reporting still needs and stamps where the device is, which device and the
 * hour; the button arms once nothing is missing, ⌘↵ sends it from any field. Each photo takes the
 * scene near what it frames, the first giving the obra its depth; while it is sent the scene goes
 * round the obra section by section, and saved, it seals it before the report closes.
 */
export function IssueReport({
  code,
  photos,
  onPhotos,
  dragging,
  shot,
  activities,
  recent,
  today,
  report,
  onSaved,
  onCancel,
}: IssueReportProps) {
  const headingId = useId();
  const [values, setValues] = useState(EMPTY);
  const [aiming, setAiming] = useState(false);
  const set: SetValues = (change) => setValues((now) => ({ ...now, ...change }));
  const { saved, sealed, send, seal } = useSeal(onSaved);
  const form = useRecordForm({ action: report, idName: 'id', photos: photos.picks, onSaved: seal });
  const sending = form.pending || (saved !== null && !sealed);
  const requirements = requirementsOf(values, photos.picks.length);
  const ready = requirements.every((item) => item.done);
  const key = modifierKey();
  const { place, kind, priority } = values;
  const draft = useMemo<ReportDraft>(
    () => ({ place, kind, priority, aiming }),
    [place, kind, priority, aiming],
  );
  const sendOnShortcut = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (ready && !sending && !sealed) event.currentTarget.requestSubmit();
  };
  return (
    <form
      action={form.submit}
      onSubmit={send}
      onKeyDown={sendOnShortcut}
      aria-labelledby={headingId}
      className="evidence-report"
    >
      <EvidenceScene
        mode="capture"
        draft={draft}
        phase={phaseOf(sending, sealed)}
        shot={shot}
        className="grain-stage evidence-report__scene"
      />
      <ReportHead
        headingId={headingId}
        code={saved ? issueCode(saved.number) : code}
        values={values}
        set={set}
        recentPlaces={recent.places}
        onAim={setAiming}
        sealed={sealed}
      />
      <div className="report-body" inert={sealed}>
        <PhotoStage
          picks={photos.picks}
          max={PHOTOS_MAX}
          dragging={dragging}
          onFiles={onPhotos}
          onRemove={photos.remove}
          modifier={key}
        />
        <ReportDetails
          values={values}
          set={set}
          activities={activities}
          recentAssignees={recent.assignees}
          today={today}
        />
      </div>
      <HiddenValues values={values} />
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
      <RecordBar
        fix={form.fix}
        device={form.device}
        label="Para reportar"
        requirements={requirements}
        action={{ label: 'Reportar', icon: 'viewfinder', shortcut: `${key} ↵` }}
        pending={sending}
        done={saved && sealed ? `${issueCode(saved.number)} reportada` : null}
        onCancel={onCancel}
      />
    </form>
  );
}
