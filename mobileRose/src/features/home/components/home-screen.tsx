import { Orb } from '@/shared/ui/orb';
import { useTheme } from '@/shared/theme/theme-provider';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Agenda } from './agenda';
import { Screen, Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { Mast, Row, dateLabel } from '@/shared/ui/section';
import { SectionTitle } from '@/shared/ui/section-title';
import { Icon } from '@/shared/ui/icon';
import { useWorkspace } from '@/shared/workspace/provider';
import { today } from '@/shared/workspace/agent';
import { update } from '@/shared/workspace/model';

import { Coordination } from './coordination';
function Brief() {
  const { colors } = useTheme();
  const { project, task, projects, focus, commit } = useWorkspace();
  const router = useRouter();
  const blocked = project.tasks.find((t) => t.blocked);
  const overdue = project.tasks
    .filter((t) => !t.done && t.due && t.due < today())
    .sort((a, b) => a.due.localeCompare(b.due));
  const brief = blocked
    ? 'Revisa el bloqueo de ' + blocked.title
    : overdue.length
      ? 'Plazos vencidos: ' + overdue.length
      : 'Continúa con ' + task.title;
  return (
    <Mast
      subtitle={new Date()
        .toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })
        .toUpperCase()}
      title={project.name}
      action={
        <Pressable
          accessibilityRole="button"
          onPress={projects}
          style={{ minHeight: 44, justifyContent: 'center', padding: 8 }}
        >
          <AppText variant="label" style={{ color: colors.focus }}>
            Obras
          </AppText>
        </Pressable>
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Consultar a Dosp"
        onPress={() => {
          const target = blocked ?? overdue[0] ?? task;
          commit((s) => update(s, { selected: project.tasks.indexOf(target) }));
          focus(-1);
          router.push('/asistente');
        }}
        style={({ pressed }) => ({
          flexDirection: 'row',
          gap: 12,
          padding: 16,
          backgroundColor: colors.raised,
          borderRadius: 18,
          alignItems: 'center',
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Orb size={68} />
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="label" style={{ color: colors.focus }}>
            Dosp
          </AppText>
          <AppText variant="heading" style={{ color: colors.ink }}>
            {brief}
          </AppText>
        </View>
        <Icon name="arrow-right" color={colors.ink} />
      </Pressable>
    </Mast>
  );
}

export function HomeScreen() {
  const { project, task, commit, openRecord } = useWorkspace();
  const router = useRouter();
  const work = project.tasks
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t === task || t.blocked || (t.due && t.due <= today()))
    .sort(
      (a, b) =>
        Number(b.t.blocked) - Number(a.t.blocked) || (a.t.due || 'z').localeCompare(b.t.due || 'z'),
    );
  return (
    <Screen>
      <Brief />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionTitle title="Jornada" />
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/programa')}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <AppText tone="primary">Plan · {project.tasks.length}</AppText>
        </Pressable>
      </View>
      <View>
        {work.map(({ t, i }) => (
          <Row
            key={i}
            icon={t.blocked ? 'alert-triangle' : 'layers'}
            label={t.title}
            detail={[t.blocked ? 'Bloqueada' : dateLabel(t.due), t.owner]
              .filter(Boolean)
              .join(' · ')}
            alert={t.blocked || (!!t.due && t.due < today())}
            end={
              <AppText tone="primary" variant="label">
                {t.note || t.files.length || t.quantity ? 'Retomar' : 'Registrar'}
              </AppText>
            }
            onPress={() => {
              commit((s) => update(s, { selected: i }));
              router.push('/campo');
            }}
          />
        ))}
      </View>
      <Coordination />
      <Agenda />
      <Stack>
        <SectionTitle title="Bitácora" />
        {!project.reports.length && (
          <AppText tone="muted">
            Registra el primer avance de {task.title} para iniciar la bitácora.
          </AppText>
        )}
        {project.reports.slice(0, 3).map((r) => (
          <Row
            key={r.date}
            icon="file-text"
            label={r.title}
            detail={dateLabel(r.date) + ' · ' + r.note}
            end={
              <AppText variant="mono" tone="primary">
                {r.quantity ? r.quantity + ' ' + r.unit : 'Ver'}
              </AppText>
            }
            onPress={() => {
              openRecord(r.reportId ?? r.date);
              router.push('/drive');
            }}
          />
        ))}
      </Stack>
    </Screen>
  );
}
