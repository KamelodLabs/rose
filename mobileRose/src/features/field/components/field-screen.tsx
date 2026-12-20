import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { PageHeader } from '@/shared/ui/page-header';
import { attach, canSubmit, changeTask, finish, type Task } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { pick } from '@/shared/workspace/storage';

export function FieldScreen() {
  const { task, state } = useWorkspace();
  if (state.actor !== undefined)
    return (
      <Screen>
        <PageHeader
          title={task.title}
          description="Este perfil no captura reportes. Cambia al perfil personal en Plan."
        />
      </Screen>
    );
  return <ReportEditor key={task.title} />;
}

function ReportEditor() {
  const { state, project, task, commit } = useWorkspace();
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
      <PageHeader
        meta={project.name + '   /   CAMPO'}
        title={task.title}
        trailing={
          <Button label="Cambiar" variant="quiet" onPress={() => router.push('/programa')} />
        }
      />
      <Button
        label={task.blocked ? 'Resolver bloqueo' : 'Marcar bloqueo'}
        variant={task.blocked ? 'danger' : 'secondary'}
        onPress={() => edit({ blocked: !task.blocked })}
      />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Input
          label="Cantidad"
          placeholder="0"
          maxLength={13}
          keyboardType="decimal-pad"
          value={task.quantity}
          onChangeText={(quantity) => edit({ quantity })}
        />
        <Input
          label="Unidad"
          placeholder="m²"
          maxLength={12}
          value={task.unit}
          onChangeText={(unit) => edit({ unit })}
        />
      </View>
      <Input
        label="Nota de campo"
        multiline
        maxLength={1200}
        placeholder="Describe el trabajo o el bloqueo"
        value={task.note}
        onChangeText={(note) => edit({ note })}
      />
      <AppText variant="small" tone="muted">
        {task.blocked
          ? 'Puedes registrar 0 si la tarea está bloqueada.'
          : 'Indica una cantidad positiva, unidad y nota.'}{' '}
        El borrador se guarda al escribir.
      </AppText>
      {task.files.map((f) => (
        <View key={f.uri}>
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
      <Button label="Guardar reporte" disabled={busy || !canSubmit(task)} onPress={submit} />
      {!!message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
    </Screen>
  );
}
