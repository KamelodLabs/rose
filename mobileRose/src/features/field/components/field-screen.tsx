import { Quantity } from './quantity';
import { Mast, Choices } from '@/shared/ui/section';
import { useState } from 'react';
import { Keyboard, View, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { PageHeader } from '@/shared/ui/page-header';
import {
  fieldMember,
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
          description="Este perfil no captura reportes. Cambia al perfil personal en Plan."
        />
      </Screen>
    );
  return <ReportEditor key={task.activityId ?? task.title} />;
}

const copy = {
  Avance: {
    title: 'Guardar reporte',
    hint: 'Indica cantidad, unidad y trabajo realizado.',
    example: 'Describe el trabajo realizado',
  },
  Incidencia: {
    title: 'Guardar incidencia',
    hint: 'Indica si el equipo puede seguir trabajando.',
    example: '¿Qué impide continuar?',
  },
  Evidencia: {
    title: 'Guardar evidencia',
    hint: 'Adjunta al menos un archivo.',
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
function ReportEditor() {
  const { state, project, task, commit } = useWorkspace();
  const labels = copy[task.mode ?? 'Avance'];
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  function edit(patch: Partial<Task>) {
    setMessage('');
    commit((s) => changeTask(s, patch));
  }
  async function chooseFile() {
    setBusy(true);
    try {
      const file = await pick();
      if (file) {
        setMessage('');
        commit(attach(state, file, 'task'));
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
    if (commit((s) => finish(s))) setMessage('Reporte guardado en este dispositivo.');
  }
  return (
    <Screen>
      <Mast
        subtitle={project.name + ' · CAMPO'}
        title={task.title}
        action={
          <Button label="Cambiar" variant="secondary" onPress={() => router.push('/programa')} />
        }
      />
      <Choices
        options={['Avance', 'Incidencia', 'Evidencia']}
        value={task.mode ?? 'Avance'}
        select={(mode) => edit({ mode: mode as Task['mode'] })}
      />
      <Blocker />
      {task.mode === 'Incidencia' && (
        <Choices
          options={['Bloquea', 'Sin bloqueo']}
          value={task.stopsWork === false ? 'Sin bloqueo' : 'Bloquea'}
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
      <AppText variant="small" tone="muted">
        {labels.hint} Borrador local automático.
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
      <Button
        label="Adjuntar foto o PDF"
        icon="upload"
        variant="secondary"
        disabled={busy}
        onPress={chooseFile}
      />
      <Button label={labels.title} disabled={busy || !canSubmit(task)} onPress={submit} />
      {!!message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
    </Screen>
  );
}
