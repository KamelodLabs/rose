import { flagged } from '@/shared/workspace/monitor';
import { useState } from 'react';
import { Sheet } from '@/shared/ui/picker';
import { Button } from '@/shared/ui/button';
import { zoneName, zoneDay } from '@/shared/workspace/zones';
import { dateLabel } from '@/shared/ui/section';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { type Entry, today, agenda, kinds, upcoming } from '@/shared/workspace/agent';
import { type Project, update } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from '@/shared/ui/text';
import { Icon } from '@/shared/ui/icon';
import { SectionTitle } from '@/shared/ui/section-title';
import { Stack } from '@/shared/ui/screen';

const windows = [
  { label: 'Hoy', days: 1 },
  { label: '7 días', days: 7 },
  { label: '30 días', days: 30 },
  { label: 'Todo', days: 0 },
];
function Future({ rows }: { rows: ReturnType<typeof upcoming> }) {
  const { project, state, commit } = useWorkspace();
  const key = JSON.stringify([project.link?.id ?? state.active, state.actor ?? null]);
  const [open, set] = useState(false);
  const days = windows.find((w) => w.days === state.agendaWindows?.[key])?.days ?? 0;
  const day = today();
  const visible = rows.filter(
    ({ entry: e }) =>
      !days || Date.parse(e.date) - Date.parse(zoneDay(e.timeZone, day)) < days * 86400000,
  );
  if (!rows.length) return null;
  return (
    <Stack>
      <Button
        variant="secondary"
        label={'Agenda · ' + windows.find((w) => w.days === days)!.label}
        onPress={() => set(true)}
      />
      {open && (
        <Sheet title="Periodo de agenda" close={() => set(false)}>
          <AppText>
            Solo para este perfil en este dispositivo. Los vencidos y los avisos de hoy siguen
            visibles.
          </AppText>
          {windows.map((w) => (
            <Button
              key={w.label}
              label={w.label}
              variant={days === w.days ? 'primary' : 'quiet'}
              onPress={() => {
                commit((s) => ({ ...s, agendaWindows: { ...s.agendaWindows, [key]: w.days } }));
                set(false);
              }}
            />
          ))}
        </Sheet>
      )}
      {rows.length > visible.length && (
        <AppText tone="muted">Avisos posteriores · {rows.length - visible.length}</AppText>
      )}
      <AgendaGroup title="Próximos avisos" rows={visible} />
    </Stack>
  );
}
export function Agenda() {
  const { project, state } = useWorkspace();
  const pending = agenda(project, undefined, state.actor !== undefined);
  const monitors = pending.filter(({ entry }) => entry.monitor && entry.status === 'confirmed');
  const proposals = pending.filter(
    ({ entry }) =>
      entry.kind === 'fecha' ||
      entry.periodReport ||
      (entry.sharedReminder && entry.status !== 'confirmed'),
  );
  const future = upcoming(project);
  const paused = (project.history ?? [])
    .map((entry, index) => ({ entry, index }))
    .filter(
      ({ entry }) => entry.kind === 'aviso' && entry.status === 'confirmed' && entry.suspended,
    );
  return (
    <>
      <AgendaGroup title="En seguimiento con Dosp" rows={monitors} />
      <AgendaGroup title="Propuestas de Dosp" rows={proposals} />
      <AgendaGroup
        title="En tu agenda"
        rows={pending.filter((row) => !proposals.includes(row) && !monitors.includes(row))}
      />
      <Future rows={future} />
      <AgendaGroup title="Avisos en pausa" rows={paused} />
    </>
  );
}
function AgendaGroup({ title, rows }: { title: string; rows: ReturnType<typeof agenda> }) {
  const { project, commit, focus, state } = useWorkspace();
  const [id, open] = useState('');
  const active = rows.find((r) => r.entry.created === id)?.entry;
  const router = useRouter();
  const { colors, spacing } = useTheme();

  if (!rows.length) return null;
  return (
    <Stack>
      <SectionTitle title={title} />
      {active && (
        <Sheet title="Aviso de obra" close={() => open('')}>
          <Stack>
            <AppText variant="heading">{active.body}</AppText>
            <AppText>{project.tasks[active.task]?.title}</AppText>
            <AppText>
              {dateLabel(active.date)} {active.time} · {zoneName(active.timeZone)}
            </AppText>
            <Button
              label="Ver en el plan"
              onPress={() => {
                commit((s) => update(s, { selected: active.task }));
                open('');
                router.push('/programa');
              }}
            />
          </Stack>
        </Sheet>
      )}
      {rows.map(({ entry, index }) => (
        <Pressable
          key={entry.created}
          accessibilityRole="button"
          onPress={() => {
            if (state.actor !== undefined) return open(entry.created);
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
              {entry.monitor ? 'Seguimiento' : kinds[entry.kind]} ·{' '}
              {entry.scope === 'project' ? project.name : project.tasks[entry.task]?.title}
            </AppText>
            <AppText numberOfLines={2}>
              {entry.kind === 'fecha' && entry.body
                ? dateLabel(entry.body)
                : entry.body || 'Continuar propuesta'}
            </AppText>
            <AppText variant="small" tone="muted">
              {rowDetail(project, entry)}
            </AppText>
          </View>
          <Icon name="arrow-right" color={colors.focus} />
        </Pressable>
      ))}
    </Stack>
  );
}

function rowDetail(p: Project, e: Entry) {
  if (e.status === 'paused') return 'En pausa · Retomar';
  if (e.status !== 'confirmed') return 'Por revisar';
  if (e.monitor) {
    const day = today();
    const count = p.tasks.filter(
      (a, i) => (e.scope === 'project' || e.task === i) && flagged(a, e.monitor!.rule, day),
    ).length;
    return count ? count + ' por atender' : 'Sin pendientes';
  }
  if (e.kind !== 'aviso') return 'Activo';
  return [dateLabel(e.date), e.time, e.timeZone && zoneName(e.timeZone)]
    .filter(Boolean)
    .join(' · ');
}
