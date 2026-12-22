import { useState } from 'react';
import { templates, checkList } from '@rose/plan-review/inspection';
import { post } from '@/shared/workspace/discussion';
import { canReview } from '@/shared/workspace/coordination';
import { today } from '@/shared/workspace/agent';
import { useWorkspace } from '@/shared/workspace/provider';
import { usePage } from '@/shared/ui/pages';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Row } from '@/shared/ui/section';
import { DayPicker, Sheet } from '@/shared/ui/picker';
import { AppText } from '@/shared/ui/text';

function defaults(task?: { owner?: string; due?: string }) {
  return { owner: task?.owner || 'Supervisión', due: task?.due || today() };
}
function Form({ close, open }: { close: () => void; open: (id: string) => void }) {
  const { project, commit } = useWorkspace();
  const [id, pick] = useState(project.tasks[project.selected]?.activityId);
  const task = project.tasks.find((t) => t.activityId === id);
  const [query, search] = useState('');
  const [choosing, choose] = useState(!id);
  const [owner, assign] = useState(defaults(task).owner);
  const [due, schedule] = useState(defaults(task).due);
  const [note, write] = useState('');
  const [value, set] = useState('');
  const [error, warn] = useState(false);
  const checks = checkList(value);
  const tasks = usePage(
    choosing
      ? project.tasks.filter(
          (t) => t.activityId && t.title.toLowerCase().includes(query.toLowerCase()),
        )
      : [],
    query,
  );
  function save() {
    if (!id) return;
    let created = '';
    const saved = commit((s) => {
      const next = post(s, { taskId: id, note, inspection: { checks, due, owner: owner.trim() } });
      if (next !== s) created = next.projects[next.active]!.threads![0]!.id;
      return next;
    });
    if (!created || !saved) return warn(true);
    open(created);
  }
  return (
    <Sheet title="Nueva inspección" close={close} closeLabel="Cancelar">
      {choosing ? (
        <>
          <Input label="Buscar actividad" value={query} onChangeText={search} />
          {tasks.controls}
          {tasks.items.map((t) => (
            <Row
              key={t.activityId}
              label={t.title}
              detail={t.owner}
              onPress={() => {
                pick(t.activityId);
                assign(t.owner || 'Supervisión');
                schedule(t.due || today());
                choose(false);
              }}
            />
          ))}
        </>
      ) : (
        <>
          <Row
            label={task?.title ?? 'Actividad'}
            detail="Cambiar actividad"
            onPress={() => choose(true)}
          />
          <Input label="Asunto" value={note} onChangeText={write} />
          <Input label="Responsable" value={owner} onChangeText={assign} />
          <DayPicker label="Vencimiento" value={due} onChange={schedule} />
          <AppText>Agregar puntos de revisión</AppText>
          {Object.entries(templates).map(([name, items]) => (
            <Button
              key={name}
              label={name}
              variant="secondary"
              onPress={() => set([...new Set([...checks, ...items])].join('\n'))}
            />
          ))}
          <Input
            label="Un punto por línea"
            value={value}
            onChangeText={set}
            maxLength={4000}
            multiline
          />
          <Button
            label="Abrir inspección"
            disabled={!checks.length || !note.trim() || !owner.trim()}
            onPress={save}
          />
          {error && <AppText tone="danger">Revisa la actividad y los permisos.</AppText>}
        </>
      )}
    </Sheet>
  );
}
export function StartInspection({ open }: { open: (id: string) => void }) {
  const { state, project } = useWorkspace();
  const [visible, show] = useState(false);
  if (state.actor !== undefined && !canReview(state)) return null;
  if (!project.tasks.some((t) => t.activityId)) return null;
  return (
    <>
      <Button label="Nueva inspección" onPress={() => show(true)} />
      {visible && <Form close={() => show(false)} open={open} />}
    </>
  );
}
