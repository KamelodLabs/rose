import { zoneName } from '@/shared/workspace/zones';
import { dateLabel } from '@/shared/ui/section';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { agenda, kinds, upcoming } from '@/shared/workspace/agent';
import { update } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from '@/shared/ui/text';
import { Icon } from '@/shared/ui/icon';
import { SectionTitle } from '@/shared/ui/section-title';
import { Stack } from '@/shared/ui/screen';

export function Agenda() {
  const { project } = useWorkspace();
  const pending = agenda(project);
  const proposals = pending.filter(
    ({ entry }) => entry.kind === 'fecha' || (entry.sharedReminder && entry.status !== 'confirmed'),
  );
  const future = upcoming(project);
  const paused = (project.history ?? [])
    .map((entry, index) => ({ entry, index }))
    .filter(
      ({ entry }) => entry.kind === 'aviso' && entry.status === 'confirmed' && entry.suspended,
    );
  return (
    <>
      <AgendaGroup title="Propuestas de Dosp" rows={proposals} />
      <AgendaGroup title="En tu agenda" rows={pending.filter((row) => !proposals.includes(row))} />
      <AgendaGroup title="Próximos avisos" rows={future} />
      <AgendaGroup title="Avisos en pausa" rows={paused} />
    </>
  );
}
function AgendaGroup({ title, rows }: { title: string; rows: ReturnType<typeof agenda> }) {
  const { project, commit, focus } = useWorkspace();
  const router = useRouter();
  const { colors, spacing } = useTheme();

  if (!rows.length) return null;
  return (
    <Stack>
      <SectionTitle title={title} />
      {rows.map(({ entry, index }) => (
        <Pressable
          key={entry.created}
          accessibilityRole="button"
          onPress={() => {
            commit((s) => update(s, { selected: entry.task }));
            focus(index);
            router.push('/asistente');
          }}
          style={({ pressed }) => ({
            backgroundColor: pressed ? colors.context : colors.surface,
            flexDirection: 'row',
            alignItems: 'center',
            borderLeftWidth: 3,
            borderLeftColor: entry.kind === 'aviso' ? colors.warning : colors.focus,
            padding: spacing.md,
            gap: 12,
          })}
        >
          <View style={{ gap: 4, flex: 1 }}>
            <AppText variant="label" tone="accent">
              {kinds[entry.kind]} · {project.tasks[entry.task]?.title}
            </AppText>
            <AppText numberOfLines={2}>
              {entry.kind === 'fecha' && entry.body
                ? dateLabel(entry.body)
                : entry.body || 'Continuar propuesta'}
            </AppText>
            <AppText variant="small" tone="muted">
              {entry.status === 'confirmed'
                ? entry.kind === 'aviso'
                  ? [dateLabel(entry.date), entry.time, entry.timeZone && zoneName(entry.timeZone)]
                      .filter(Boolean)
                      .join(' · ')
                  : 'Activo'
                : entry.status === 'paused'
                  ? 'En pausa · Retomar'
                  : 'Por revisar'}
            </AppText>
          </View>
          <Icon name="arrow-right" color={colors.focus} />
        </Pressable>
      ))}
    </Stack>
  );
}
