import { DayPicker, Sheet } from '@/shared/ui/picker';

import { ResourceField } from '@/shared/ui/resources';
import { useState } from 'react';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Choices, dateLabel } from '@/shared/ui/section';

import { today } from '@/shared/workspace/agent';
import { useWorkspace } from '@/shared/workspace/provider';
import { windowError, frontOf, progress, type Scope } from '@/shared/workspace/planning';
import { changeTask, type Task } from '@/shared/workspace/model';

export const reset = { status: 'Todas', front: '', owner: '', query: '' };
type Filter = Scope & { status: string };
type Props = { filter: Filter; select: (f: Filter) => void; close: () => void };
export function Filters({ filter, select, close }: Props) {
  const { project } = useWorkspace();
  const [f, set] = useState(filter);
  const owners = Array.from(new Set(project.tasks.flatMap((t) => (t.owner ? [t.owner] : []))));
  const fronts = Array.from(new Set(project.tasks.map(frontOf)));
  return (
    <Sheet title="Filtrar actividades" close={close}>
      <Input
        label="Buscar"
        placeholder="Actividad, frente o responsable"
        value={f.query}
        onChangeText={(query) => set({ ...f, query })}
      />
      <AppText variant="label">Estado</AppText>
      <Choices
        options={['Todas', 'Bloqueada', 'Vencida', 'Hoy', 'Próxima', 'Sin fecha', 'Terminada']}
        value={f.status}
        select={(status) => set({ ...f, status })}
      />
      {owners.length > 0 && (
        <>
          <AppText variant="label">Responsable</AppText>
          <Choices
            options={['Todos', ...owners]}
            value={f.owner || 'Todos'}
            select={(owner) => set({ ...f, owner: owner === 'Todos' ? '' : owner })}
          />
        </>
      )}
      {fronts.length > 1 && (
        <>
          <AppText variant="label">Frente</AppText>
          <Choices
            options={['Todos', ...fronts]}
            value={f.front || 'Todos'}
            select={(front) => set({ ...f, front: front === 'Todos' ? '' : front })}
          />
        </>
      )}
      <Button
        label="Ver actividades"
        onPress={() => {
          select(f);
          close();
        }}
      />
      <Button
        label="Quitar filtros"
        variant="quiet"
        onPress={() => {
          select(reset);
          close();
        }}
      />
    </Sheet>
  );
}
const percent = (value: number | null) => (value === null ? 'Sin datos' : value + ' %');
export function PlanningInfo() {
  const { project, task, commit, state } = useWorkspace();
  const currentFront = task.plan?.front ?? '';
  const [front, set] = useState(currentFront);
  const summary = progress(project, task, today());
  return (
    <>
      <AppText variant="label">
        {frontOf(task)} · {task.plan?.calendar ?? 7} días por semana
      </AppText>
      <AppText>
        Plan: {percent(summary.planned)} · Aprobado: {percent(summary.actual)}
      </AppText>
      <Limits key={limitKey(task)} />
      <ResourceField key={task.activityId ?? task.title} />
      {task.baseline && (
        <AppText tone="muted">Fin de línea base: {dateLabel(task.baseline)}</AppText>
      )}
      {task.after?.map((id) => {
        const prior = project.tasks.find((t) => t.activityId === id);
        const lag = task.plan?.lags?.[id] ?? 0;
        return (
          <AppText key={id}>
            Antes: {prior?.title} · {dateLabel(prior?.due ?? '')} · Espera: {lag} d
          </AppText>
        );
      })}
      {state.actor === undefined && (
        <>
          <Input label="Frente" placeholder="Sector / Nivel" value={front} onChangeText={set} />
          {front.trim() !== currentFront && (
            <Button
              label="Actualizar frente"
              variant="secondary"
              onPress={() =>
                commit((s) => changeTask(s, { plan: { ...task.plan, front: front.trim() } }))
              }
            />
          )}
        </>
      )}
    </>
  );
}

function limitKey(task: Task) {
  return JSON.stringify([task.activityId, task.title, task.plan?.notBefore, task.plan?.deadline]);
}
function limitLabel(task: Task) {
  return [
    task.plan?.notBefore && 'Desde ' + dateLabel(task.plan.notBefore),
    task.plan?.deadline && 'Hasta ' + dateLabel(task.plan.deadline),
  ]
    .filter(Boolean)
    .join(' · ');
}
function optionalLimit(value: string) {
  return value || undefined;
}
function Limits() {
  const { project, task, commit, state } = useWorkspace();
  const [open, set] = useState(false);
  const { notBefore = '', deadline = '' } = task.plan ?? {};
  const [early, first] = useState(notBefore);
  const [late, last] = useState(deadline);
  const plan = { ...task.plan, notBefore: optionalLimit(early), deadline: optionalLimit(late) };
  const error = windowError({ ...task, plan });
  const label = limitLabel(task);
  function close() {
    first(notBefore);
    last(deadline);
    set(false);
  }
  if (state.actor !== undefined) return <>{label && <AppText>{label}</AppText>}</>;
  return (
    <>
      <Button variant="quiet" label={label || 'Restricciones de fecha'} onPress={() => set(true)} />
      {open && (
        <Sheet title="Restricciones de fecha" close={close} closeLabel="Cancelar">
          <AppText variant="heading">{task.title}</AppText>
          <AppText>Se aplican al programar y al mover actividades vinculadas.</AppText>
          <DayPicker optional label="Inicio más temprano" value={early} onChange={first} />
          <DayPicker optional label="Fin máximo" value={late} onChange={last} />
          {!!error && <AppText tone="danger">{error}</AppText>}
          <Button
            label="Guardar límites"
            disabled={!!error}
            onPress={() => {
              if (commit((s) => (s.projects[s.active] === project ? changeTask(s, { plan }) : s)))
                set(false);
            }}
          />
        </Sheet>
      )}
    </>
  );
}
