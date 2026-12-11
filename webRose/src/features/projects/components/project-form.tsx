'use client';

import { useActionState, useId, useState } from 'react';
import { Button } from '@/shared/ui/button';
import {
  idleProjectForm,
  PROJECT_LOCATION_MAX,
  PROJECT_NAME_MAX,
  type Project,
  type ProjectFormState,
  type SaveAction,
} from '../model/project';

type TextFieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  required?: boolean;
  focus?: boolean;
  placeholder?: string;
};

/** A field in the app's style: its label inside the box, Glacial grain along its foot on focus. */
function TextField({ label, value, onChange, max, focus, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <input
        {...input}
        id={id}
        type="text"
        autoFocus={focus}
        maxLength={max}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="field__input"
      />
    </div>
  );
}

type FootProps = {
  state: ProjectFormState;
  verb: string;
  pending: boolean;
  ready: boolean;
  onCancel?: () => void;
};

/** Why the server refused, if it did, then the way back and the one action. */
function FormFoot({ state, verb, pending, ready, onCancel }: FootProps) {
  return (
    <>
      {state.status === 'error' ? (
        <p
          role="alert"
          className="rise rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
        >
          {state.message}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onCancel ? (
          <Button size="sm" variant="ghost" disabled={pending} onClick={onCancel}>
            Cancelar
          </Button>
        ) : null}
        {/* Grey while it waits for a name, then it arms (`.arm`, globals.css; DESIGN.md 4.3). */}
        <button
          type="submit"
          data-ready={ready ? '' : undefined}
          disabled={pending || !ready}
          className="arm"
        >
          {pending ? 'Guardando…' : verb}
        </button>
      </div>
    </>
  );
}

type ProjectFormProps = {
  save: SaveAction;
  /** The obra to rename; without one the form creates an obra. */
  project?: Project | null;
  /** Called once the obra is saved, with its id. */
  onSaved?: (id: string) => void;
  /** Without it the form has no way back, as when there is no obra yet. */
  onCancel?: () => void;
  /** Puts the cursor in the name as it opens, as in the switcher; never on a page's first paint. */
  focus?: boolean;
};

/**
 * An obra's name and place, the same two fields to create one or to rename it. The fields keep
 * what was typed when the server refuses it, and say why under them.
 */
export function ProjectForm({ save, project, onSaved, onCancel, focus }: ProjectFormProps) {
  const [name, setName] = useState(project?.name ?? '');
  const [location, setLocation] = useState(project?.location ?? '');
  const [state, action, pending] = useActionState(
    async (previous: ProjectFormState, data: FormData) => {
      const next = await save(previous, data);
      if (next.status === 'saved') onSaved?.(next.id);
      return next;
    },
    idleProjectForm,
  );
  return (
    <form action={action} className="rise space-y-2.5">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}
      <TextField
        label="Nombre de la obra"
        name="name"
        required
        focus={focus}
        max={PROJECT_NAME_MAX}
        value={name}
        onChange={setName}
      />
      <TextField
        label="Ubicación (opcional)"
        name="location"
        placeholder="Ciudad, estado"
        max={PROJECT_LOCATION_MAX}
        value={location}
        onChange={setLocation}
      />
      <FormFoot
        state={state}
        verb={project ? 'Guardar' : 'Crear obra'}
        pending={pending}
        ready={name.trim() !== ''}
        onCancel={onCancel}
      />
    </form>
  );
}
