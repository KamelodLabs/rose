'use client';

import {
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useState,
  type RefObject,
} from 'react';
import type { GrainStageHandle } from '../components/grain-stage';
import { stageRows } from '../lib/grain-gantt';
import {
  detailValues,
  idleImport,
  NO_DETAILS,
  type ImportAction,
  type ImportIntent,
  type ImportPreview,
  type ImportState,
  type UploadDetails,
} from '../model/import-state';
import type { ProgramSummary } from '../model/program';

/** What the upload makes: a new program (the obra's first, or another), or a program's revision. */
export type FlowTarget =
  | { kind: 'program'; first: boolean }
  | { kind: 'revision'; program: ProgramSummary; replacesDraft: number | null };

export type SavedUpload = Extract<ImportState, { status: 'saved' }>;

/** The three steps (DEC-028), the first while waiting for a file and while reading it. */
export type Phase = 'archivo' | 'leyendo' | 'lectura' | 'datos';

function previewIn(state: ImportState): ImportPreview | null {
  if (state.status === 'preview') return state.preview;
  return state.status === 'error' ? (state.preview ?? null) : null;
}

/**
 * The upload's state across its steps. A request's answer counts only once the action's state
 * differs from the one it was sent from, so an earlier reading never shows for a new file. Once
 * read, the grain `stage` settles into the program's bars before the reading step shows. A save
 * is reported as soon as the server answers: the page it refreshes may no longer hold the upload.
 */
export function useUploadFlow(
  upload: ImportAction,
  target: FlowTarget,
  onSaved: (saved: SavedUpload) => void,
  stage: RefObject<GrainStageHandle | null>,
) {
  const [state, dispatch, pending] = useActionState(
    async (previous: ImportState, formData: FormData) => {
      const next = await upload(previous, formData);
      if (next.status === 'saved') onSaved(next);
      return next;
    },
    idleImport,
  );
  const [phase, setPhase] = useState<Phase>('archivo');
  const [sentFrom, setSentFrom] = useState<ImportState | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [details, setDetails] = useState<UploadDetails>(NO_DETAILS);

  const answered = sentFrom !== null && state !== sentFrom;
  const reading = phase === 'leyendo' && answered;
  const preview = previewIn(state);
  const readError = reading && state.status === 'error' ? state.message : null;
  const settleTo = useMemo(
    () => (reading && state.status === 'preview' ? stageRows(state.preview.program) : null),
    [reading, state],
  );
  const values = detailValues(details, file?.name ?? '', preview);

  useEffect(() => {
    if (readError) stage.current?.rest();
  }, [readError, stage]);

  function send(intent: ImportIntent, chosen: File) {
    const data = new FormData();
    data.set('file', chosen);
    data.set('intent', intent);
    if (target.kind === 'revision') data.set('programId', target.program.id);
    else data.set('programName', values.name);
    if (intent !== 'preview') {
      data.set('startsOn', values.startsOn);
      data.set('reason', values.reason);
      if (values.endDay !== null) data.set('endDay', String(values.endDay));
    }
    setSentFrom(state);
    startTransition(() => dispatch(data));
  }

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    setFile(chosen);
    setDetails(NO_DETAILS);
    setPhase('leyendo');
    stage.current?.read();
    send('preview', chosen);
  }

  return {
    phase,
    setPhase,
    state,
    pending,
    answered,
    file,
    preview,
    readError,
    settleTo,
    values,
    choose,
    save: (intent: Exclude<ImportIntent, 'preview'>) => {
      if (file) send(intent, file);
    },
    edit: (change: Partial<UploadDetails>) => setDetails((current) => ({ ...current, ...change })),
  };
}

export type UploadFlow = ReturnType<typeof useUploadFlow>;
