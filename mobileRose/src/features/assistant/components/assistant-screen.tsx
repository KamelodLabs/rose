import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/shared/workspace/provider';
import { answer } from '@/shared/workspace/model';
import { useTheme } from '@/shared/theme/theme-provider';
import { PageHeader } from '@/shared/ui/page-header';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { Screen, Stack } from '@/shared/ui/screen';
import { Input } from '@/shared/ui/input';

export function AssistantScreen() {
  const { task } = useWorkspace();
  return <LocalAgent key={task.title} />;
}

function Sources({ query }: { query: string }) {
  const router = useRouter();
  const { project, task } = useWorkspace();
  const { colors, spacing } = useTheme();
  const blocked = /bloque|riesgo/i.test(query);
  const evidence = /evidencia|foto|documento/i.test(query);
  const reports = project.reports.filter((r) => r.title === task.title);
  const source = blocked
    ? 'Plan de obra · ' + project.tasks.length + ' tareas'
    : 'Bitácora · ' + reports.length + ' reportes';
  const action = evidence
    ? 'Adjuntar evidencia en campo'
    : task.blocked
      ? 'Revisar bloqueo en campo'
      : 'Registrar avance';
  return (
    <Stack>
      <Card tone="soft">
        <Stack>
          <AppText variant="mono" tone="accent">
            {query}
          </AppText>
          <AppText accessibilityLiveRegion="polite" variant="heading">
            {answer(project, query)}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={blocked ? 'Abrir plan de obra' : 'Abrir bitácora'}
            onPress={() => router.push(blocked ? '/programa' : '/drive')}
            style={({ pressed }) => ({
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              borderTopWidth: 1,
              borderColor: colors.line,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Icon name={blocked ? 'layers' : 'file-text'} color={colors.onContext} size={18} />
            <AppText variant="small" style={{ flex: 1 }}>
              Fuente: {source}
            </AppText>
            <Icon name="arrow-right" color={colors.onContext} size={18} />
          </Pressable>
        </Stack>
      </Card>
      <Button
        label={action}
        icon={evidence ? 'image' : 'workflow'}
        onPress={() => router.push('/campo')}
      />
    </Stack>
  );
}

function LocalAgent() {
  const { project, task } = useWorkspace();
  const { colors, spacing, radii } = useTheme();
  const [prompt, setPrompt] = useState('');
  const [query, setQuery] = useState('Resumen');
  function ask(value: string) {
    if (!value.trim()) return;
    Keyboard.dismiss();
    setQuery(value.trim());
    setPrompt('');
  }
  return (
    <Screen>
      <PageHeader
        title="Dosp"
        meta={project.name + '   /   ' + task.title}
        description="Consulta el plan y la bitácora de este dispositivo."
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' }}>
        <Input
          label="Consulta"
          value={prompt}
          onChangeText={setPrompt}
          placeholder="¿Qué avance hay?"
          returnKeyType="send"
          onSubmitEditing={() => ask(prompt)}
        />
        <Pressable
          accessibilityLabel="Consultar"
          accessibilityRole="button"
          accessibilityState={{ disabled: !prompt.trim() }}
          disabled={!prompt.trim()}
          onPress={() => ask(prompt)}
          style={({ pressed }) => ({
            height: 48,
            width: 48,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radii.control,
            backgroundColor: pressed ? colors.primaryPressed : colors.primary,
            opacity: prompt.trim() ? 1 : 0.5,
          })}
        >
          <Icon name="arrow-right" color={colors.onPrimary} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {['Resumen', 'Bloqueos', 'Evidencias'].map((label) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected: query === label }}
            onPress={() => ask(label)}
            style={({ pressed }) => ({
              minHeight: 48,
              paddingHorizontal: spacing.md,
              justifyContent: 'center',
              borderRadius: radii.control,
              backgroundColor: query === label || pressed ? colors.context : 'transparent',
            })}
          >
            <AppText variant="small" tone={query === label ? 'primary' : 'muted'}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>
      <Sources query={query} />
    </Screen>
  );
}
