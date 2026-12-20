import { Agenda } from './agenda';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen, Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';
import { SectionTitle } from '@/shared/ui/section-title';
import { useWorkspace } from '@/shared/workspace/provider';
import { answer } from '@/shared/workspace/model';
import { useTheme } from '@/shared/theme/theme-provider';

export function HomeScreen() {
  const { project, task, projects } = useWorkspace();
  const { colors, radii } = useTheme();
  const router = useRouter();
  const draft = !!(task.note || task.quantity || task.files.length || task.unit);
  return (
    <Screen>
      <PageHeader
        title={project.name}
        meta="DUSPINE   /   BITÁCORA LOCAL"
        trailing={<Button label="Obras" variant="secondary" onPress={projects} />}
      />
      <View
        style={{
          gap: 16,
          padding: 20,
          backgroundColor: colors.primary,
          borderRadius: radii.overlay,
        }}
      >
        <AppText tone="onPrimary" variant="mono">
          DOSP / TAREA ACTIVA
        </AppText>
        <AppText tone="onPrimary" variant="title">
          {task.title}
        </AppText>
        <AppText tone="onPrimary">
          {task.blocked
            ? 'Hay un bloqueo. Documenta la causa antes de continuar.'
            : draft
              ? 'Tu reporte quedó en borrador. Puedes retomarlo aquí.'
              : answer(project, 'avance').split('\n')[1]}
        </AppText>
        <Button
          label={draft ? 'Continuar borrador' : 'Registrar avance'}
          variant="secondary"
          onPress={() => router.push('/campo')}
        />
      </View>
      <Button
        label="Consultar a Dosp"
        icon="chart-line"
        variant="secondary"
        onPress={() => router.push('/asistente')}
      />
      <Agenda />
      <SectionTitle title="Actividad reciente" />
      {!project.reports.length && (
        <AppText tone="muted">Aquí aparecerán tus reportes de campo.</AppText>
      )}
      {project.reports.slice(0, 3).map((r) => (
        <Stack key={r.date}>
          <AppText variant="heading">
            {r.title} · {r.quantity} {r.unit}
          </AppText>
          <AppText tone="muted" numberOfLines={2}>
            {r.note}
          </AppText>
        </Stack>
      ))}
      <Button
        label="Ver bitácora y archivos"
        variant="quiet"
        onPress={() => router.push('/drive')}
      />
    </Screen>
  );
}
