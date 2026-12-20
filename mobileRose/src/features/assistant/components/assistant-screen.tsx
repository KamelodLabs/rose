import { Reveal } from '@/shared/ui/reveal';
import { History, Review } from './review';
import { entries, propose, kinds, intent, type Kind } from '@/shared/workspace/agent';
import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/shared/workspace/provider';
import { answer, update } from '@/shared/workspace/model';
import { useTheme } from '@/shared/theme/theme-provider';
import { PageHeader } from '@/shared/ui/page-header';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { Screen, Stack } from '@/shared/ui/screen';
import { Input } from '@/shared/ui/input';

export function AssistantScreen() {
  const { task, focused, state } = useWorkspace();
  if (state.actor !== undefined)
    return (
      <Screen>
        <PageHeader
          title="Dosp"
          description="Perfil de consulta. Cambia al perfil personal en Plan para preparar acciones."
        />
        <Sources query="Resumen" />
      </Screen>
    );
  return <LocalAgent key={task.title + ':' + focused} />;
}

function Sources({ query, saved }: { query: string; saved?: string }) {
  const router = useRouter();
  const { project, task } = useWorkspace();
  const { colors, spacing } = useTheme();
  const blocked = /bloque|riesgo/i.test(query);
  const evidence = /evidencia|foto|documento/i.test(query);
  const reports = project.reports.filter((r) => r.title === task.title);
  const source = blocked
    ? 'Plan de obra · Tareas: ' + project.tasks.length
    : 'Bitácora · Reportes: ' + reports.length;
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
            {saved ?? answer(project, query)}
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
  const { project, task, commit, focused, focus } = useWorkspace();
  const { colors, spacing, radii } = useTheme();
  const [more, setMore] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [query, setQuery] = useState('Resumen');
  const log = entries(project);
  const [selected, select] = useState<number | null>(() =>
    focused !== null && log[focused]?.task === project.selected ? focused : null,
  );
  const current =
    selected === null
      ? log.findIndex((e) => e.task === project.selected && e.status === 'review')
      : selected;
  const item = log[current];
  function start(kind: Kind, value: string) {
    Keyboard.dismiss();
    commit((s) => propose(s, kind, value));
    focus(log.length);
    select(log.length);
    setPrompt('');
  }
  function ask(value: string) {
    if (!value.trim()) return;
    Keyboard.dismiss();
    start(intent(value), value.trim());
    setQuery(value.trim());
    setPrompt('');
  }
  return (
    <Screen>
      <PageHeader
        title="Dosp"
        meta={project.name + '   /   ' + task.title}
        description="Pregunta o prepara una acción. Tú confirmas los cambios."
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        {(
          (more
            ? ['meta', 'aviso', 'fecha', 'informe', 'memoria', 'visita', 'equipo']
            : ['meta', 'aviso', 'informe']) as Kind[]
        ).map((kind) => (
          <Button
            key={kind}
            label={kinds[kind]}
            variant="quiet"
            onPress={() => start(kind, prompt)}
          />
        ))}
        <Button
          label={more ? 'Menos' : 'Más acciones'}
          variant="secondary"
          onPress={() => setMore(!more)}
        />
      </View>
      <Reveal key={current}>
        {item && item.kind !== 'consulta' ? (
          <Review key={item.created} index={current} entry={item} />
        ) : (
          <Sources query={item?.prompt || query} saved={item?.body} />
        )}
      </Reveal>
      <History
        select={(index) => {
          commit((s) => update(s, { selected: log[index]!.task }));
          focus(index);
          select(index);
        }}
      />
    </Screen>
  );
}
