import { ShiftDetails } from './shift-details';
import { useRouter } from 'expo-router';
import { useTheme } from '@/shared/theme/theme-provider';
import { Quantity } from './quantity';
import { CapturePhoto } from '@/shared/ui/capture-photo';
import { Dictate } from '@/shared/ui/dictate';
import { dateLabel, Mast, Choices, Row } from '@/shared/ui/section';
import { useMemo, useState } from 'react';
import { Keyboard, View, Image } from 'react-native';
import { Sheet } from '@/shared/ui/picker';
import { usePage } from '@/shared/ui/pages';
import { Button } from '@/shared/ui/button';
import { WorkspacePanes, Screen } from '@/shared/ui/screen';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { PageHeader } from '@/shared/ui/page-header';
import {
  recentReports,
  fieldMember,
  update,
  attach,
  canSubmit,
  changeTask,
  finish,
  resolveBlock,
  type Task,
} from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { pick } from '@/shared/workspace/storage';
import { holds } from '@/shared/workspace/workday';

export function FieldScreen() {
  const { task, state } = useWorkspace();
  if (state.actor !== undefined && !fieldMember(state))
    return (
      <Screen>
        <PageHeader
          title={task.title}
          description="Tu perfil permite consultar esta actividad. Para registrar avances necesitas el permiso de ejecución."
        />
        <Assignment task={task} />
        <ActivityPicker busy={false} />
        <ActivityHistory />
      </Screen>
    );
  return (
    <WorkspacePanes support={<ActivityHistory />}>
      <ReportEditor
        key={JSON.stringify([
          state.active,
          state.actor,
          task.activityId ?? task.title,
          task.mode ?? 'Avance',
        ])}
      />
    </WorkspacePanes>
  );
}

const copy = {
  Avance: {
    title: 'Guardar reporte',
    example: 'Describe el trabajo realizado',
  },
  Incidencia: {
    title: 'Guardar incidencia',
    example: 'Describe lo ocurrido',
  },
  Evidencia: {
    title: 'Guardar evidencia',
    example: 'Contexto opcional',
  },
};
function Blocker() {
  const { commit, state, task, project } = useWorkspace();
  const [note, set] = useState('');
  if (!task.blocked || state.actor !== undefined) return null;
  if (
    project.reports.some(
      (r) => holds(r) && (r.activityId ? r.activityId === task.activityId : r.title === task.title),
    )
  )
    return (
      <AppText>Revisa y cierra la incidencia en la bitácora para liberar la actividad.</AppText>
    );
  return (
    <View>
      <Input
        label="Cómo se resolvió"
        value={note}
        onChangeText={set}
        placeholder="Describe la solución"
      />
      <Button
        label="Resolver bloqueo"
        disabled={!note.trim()}
        variant="secondary"
        onPress={() => commit((s) => resolveBlock(s, note))}
      />
    </View>
  );
}
function requirement(t: Task) {
  if (t.mode === 'Evidencia') return 'Adjunta una foto o un PDF.';
  if (t.mode === 'Incidencia') return 'Describe lo ocurrido en la nota.';
  if (!t.quantity) return 'Indica la cantidad realizada.';
  if (!t.unit.trim()) return 'Selecciona una unidad.';
  if (!t.note.trim()) return 'Describe el trabajo en la nota.';
  return 'Revisa la cantidad. Usa hasta 9 cifras y 3 decimales.';
}

function captureSummary(task: Task) {
  return task.mode === 'Incidencia'
    ? task.stopsWork
      ? 'Bloquea la actividad'
      : 'Sin bloqueo'
    : task.mode === 'Evidencia'
      ? 'Adjuntos · ' + task.files.length
      : task.quantity + ' ' + task.unit;
}
function CaptureBar({
  busy,
  message,
  saved,
  submit,
}: {
  busy: boolean;
  message: string;
  saved: string;
  submit: () => void;
}) {
  const { task, project, openRecord } = useWorkspace();
  const { colors, layout } = useTheme();
  const router = useRouter();
  const report = saved && project.reports.find((r) => r.reportId === saved);
  const ready = canSubmit(task);
  const summary = captureSummary(task);
  const hint = ready ? summary + ' · ' + task.title : requirement(task);
  return (
    <View
      style={{
        paddingHorizontal: layout.screenPadding,
        paddingVertical: 10,
        gap: 6,
        borderTopWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.canvas,
      }}
    >
      <AppText accessibilityLiveRegion="polite" variant="small" tone="muted">
        {message || (busy ? 'Preparando adjunto…' : hint)}
      </AppText>
      {report ? (
        <Button
          label="Abrir en bitácora"
          icon="file-text"
          onPress={() => {
            openRecord(saved);
            router.push('/drive');
          }}
        />
      ) : (
        <Button
          label={copy[task.mode ?? 'Avance'].title}
          disabled={busy || !ready}
          onPress={submit}
        />
      )}
    </View>
  );
}

function ReportEditor() {
  const { state, project, task, commit, editText } = useWorkspace();
  const labels = copy[task.mode ?? 'Avance'];

  const [saved, remember] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  function edit(patch: Partial<Task>) {
    remember('');
    setMessage('');
    if (patch.note !== undefined) return editText({ note: patch.note });
    if (patch.quantity !== undefined) return editText({ quantity: patch.quantity });
    commit((s) => changeTask(s, patch));
  }
  async function chooseFile(uri?: string) {
    remember('');
    setMessage('');
    setBusy(true);
    try {
      const file = await pick(uri);
      if (file) {
        setMessage('');
        const attachment = uri
          ? {
              ...file,
              name:
                'Foto de ' +
                task.title +
                ' · ' +
                new Date()
                  .toLocaleString('es-MX', { hour12: false })
                  .replaceAll('/', '-')
                  .replaceAll(':', '-') +
                '.' +
                file.name.split('.').pop(),
            }
          : file;
        if (!commit(attach(state, attachment, 'task')))
          setMessage('No se guardó el adjunto. Revisa la actividad y el estado del guardado.');
      } else setMessage('No se adjuntó ningún archivo.');
    } catch {
      setMessage(
        'No se pudo copiar el archivo. Elige una imagen o PDF de hasta 10 MB y revisa el espacio disponible.',
      );
    } finally {
      setBusy(false);
    }
  }
  function submit() {
    Keyboard.dismiss();
    let id = '';
    const stored = commit((s) => {
      const next = finish(s);
      if (next !== s) id = next.projects[next.active]?.reports[0]?.reportId ?? '';
      return next;
    });
    if (stored) {
      remember(id);
      setMessage('Reporte guardado en este dispositivo.');
    }
  }
  return (
    <Screen
      contentStyle={{ gap: 12 }}
      footer={<CaptureBar busy={busy} message={message} saved={saved} submit={submit} />}
    >
      <Mast
        destination
        subtitle={project.name + ' · Campo · ' + (fieldMember(state)?.name ?? 'Perfil personal')}
        title={task.title}
        action={<ActivityPicker busy={busy} />}
      />
      <Choices
        options={['Avance', 'Incidencia', 'Evidencia']}
        value={task.mode ?? 'Avance'}
        select={(mode) => edit({ mode: mode as Task['mode'] })}
      />
      <Assignment task={task} />
      <Blocker />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <View style={{ flexGrow: 1, flexBasis: 115 }}>
          <CapturePhoto
            context={task.title}
            disabled={busy}
            accept={(uri) => void chooseFile(uri)}
          />
        </View>
        <Button
          style={{ flexGrow: 1 }}
          label="Adjuntar foto o PDF"
          icon="upload"
          variant="secondary"
          disabled={busy}
          onPress={() => void chooseFile()}
        />
      </View>
      {task.mode === 'Incidencia' && (
        <Choices
          options={['Bloquea', 'Sin bloqueo']}
          value={task.stopsWork ? 'Bloquea' : 'Sin bloqueo'}
          select={(choice) => edit({ stopsWork: choice === 'Bloquea' })}
        />
      )}
      {(!task.mode || task.mode === 'Avance') && <Quantity edit={edit} />}
      <Input
        label="Nota de campo"
        multiline
        maxLength={1200}
        placeholder={labels.example}
        value={task.note}
        onChangeText={(note) => edit({ note })}
      />
      <ShiftDetails
        value={task.shiftLog}
        edit={(shiftLog) => {
          remember('');
          setMessage('');
          editText({ shiftLog });
        }}
      />
      <Dictate value={task.note} limit={1200} onChange={(note) => edit({ note })} />
      <AppText variant="small" tone="muted">
        El borrador se guarda en este dispositivo.
      </AppText>
      {task.files.map((f) => (
        <View key={f.uri}>
          {f.image && (
            <Image
              accessibilityLabel={f.name}
              source={{ uri: f.uri }}
              style={{ width: 96, height: 80, borderRadius: 8 }}
            />
          )}
          <AppText>{f.name}</AppText>
          <Button
            label={'Quitar ' + f.name}
            variant="quiet"
            onPress={() => edit({ files: task.files.filter((item) => item.uri !== f.uri) })}
          />
        </View>
      ))}
    </Screen>
  );
}
function ActivityPicker({ busy }: { busy: boolean }) {
  const [open, show] = useState(false);
  const [query, search] = useState('');
  const { project, commit } = useWorkspace();
  const tasks = project.tasks.filter((t) =>
    [t.title, t.owner].join(' ').toLowerCase().includes(query.toLowerCase()),
  );
  const page = usePage(tasks, query);
  return (
    <>
      <Button label="Cambiar" disabled={busy} variant="secondary" onPress={() => show(true)} />
      {open && (
        <Sheet title="Actividad de campo" close={() => show(false)}>
          <Input label="Buscar actividad o responsable" value={query} onChangeText={search} />
          {!tasks.length && <AppText tone="muted">No hay coincidencias.</AppText>}
          {page.controls}
          {page.items.map((t) => (
            <Row
              key={t.activityId ?? t.title}
              name={'Seleccionar ' + t.title}
              label={t.title}
              detail={[t.owner, t.blocked ? 'Bloqueada' : ''].filter(Boolean).join(' · ')}
              selected={project.tasks[project.selected] === t}
              onPress={() => {
                commit((s) => update(s, { selected: project.tasks.indexOf(t) }));
                show(false);
              }}
            />
          ))}
        </Sheet>
      )}
    </>
  );
}

function ActivityHistory() {
  const { task, project, openRecord, focus } = useWorkspace();
  const router = useRouter();
  const [selected, set] = useState('');
  const { activityId, title } = task;
  const records = useMemo(
    () => recentReports(project.reports, { activityId, title }),
    [project.reports, activityId, title],
  );
  return (
    <>
      <Mast title="Últimos reportes" subtitle={title} />
      {!records.length && <AppText tone="muted">Aún no hay registros de esta actividad.</AppText>}
      {records.map((r) => {
        const id = r.reportId ?? r.date;
        const expanded = selected === id;
        return (
          <View key={id} style={{ gap: 10 }}>
            <Row
              label={[r.mode ?? 'Avance', r.quantity && r.quantity + ' ' + r.unit]
                .filter(Boolean)
                .join(' · ')}
              detail={
                dateLabel(r.date) + ' · ' + (r.reviews?.[0]?.status ?? 'Pendiente de revisión')
              }
              selected={expanded}
              onPress={() => set(expanded ? '' : id)}
            />
            {expanded && (
              <>
                <AppText>{r.note || 'Sin nota'}</AppText>
                <Button
                  label="Abrir en bitácora"
                  variant="secondary"
                  onPress={() => {
                    openRecord(id);
                    router.push('/drive');
                  }}
                />
              </>
            )}
          </View>
        );
      })}
      <Button
        label="Consultar a Dosp"
        variant="secondary"
        onPress={() => {
          focus(-1);
          router.push('/asistente');
        }}
      />
    </>
  );
}

function Assignment({ task }: { task: Task }) {
  return (
    <AppText variant="small" tone="muted">
      {[
        task.owner && 'Responsable: ' + task.owner,
        task.due && new Date(task.due + 'T12:00:00').toLocaleDateString('es-MX'),
      ]
        .filter(Boolean)
        .join(' · ')}
    </AppText>
  );
}
