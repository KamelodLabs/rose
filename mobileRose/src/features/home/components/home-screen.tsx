import { SiteSearch } from './site-search';
import { ProgressBoard } from '@/shared/ui/progress-board';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/picker';
import { useState, useMemo } from 'react';
import { Orb } from '@/shared/ui/orb';
import { useTheme } from '@/shared/theme/theme-provider';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';
import { Agenda } from './agenda';
import { WorkspacePanes, Screen, Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { Choices, Mast, Row, dateLabel } from '@/shared/ui/section';
import { SectionTitle } from '@/shared/ui/section-title';
import { Icon } from '@/shared/ui/icon';
import { useWorkspace } from '@/shared/workspace/provider';
import { nextDate, today } from '@/shared/workspace/agent';
import { recentReports, update, type Task } from '@/shared/workspace/model';

import { Coordination } from './coordination';
function Brief() {
  const { colors } = useTheme();
  const title = useSessionTitle();
  const { project, task, projects, focus, commit } = useWorkspace();
  const router = useRouter();
  const day = today();
  const pending = project.tasks.filter((t) => !t.done);
  const blocked = pending.find((t) => t.blocked);
  const current = task.done ? pending[0] : task;
  const overdue = pending.filter((t) => t.due && t.due < day);
  const earliest = overdue.reduce<Task | undefined>(
    (first, t) => (!first || t.due < first.due ? t : first),
    undefined,
  );
  const brief = blocked
    ? 'Revisa el bloqueo de ' + blocked.title
    : overdue.length
      ? 'Plazos vencidos: ' + overdue.length
      : current
        ? 'Continúa con ' + current.title
        : 'Revisar el cierre de obra';
  return (
    <Mast
      destination
      subtitle={new Date()
        .toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })
        .toUpperCase()}
      title={project.name}
      action={
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <SiteSearch />
          <Pressable
            accessibilityRole="button"
            onPress={projects}
            style={{ minHeight: 44, justifyContent: 'center', padding: 8 }}
          >
            <AppText variant="label" style={{ color: colors.focus }}>
              {title}
            </AppText>
          </Pressable>
        </View>
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Consultar a Dosp"
        onPress={() => {
          const target = blocked ?? earliest ?? current ?? task;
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

function taskAction(t: Task) {
  if (t.done) return 'Ver plan';
  return t.note || t.files.length || t.quantity ? 'Retomar' : 'Registrar';
}

function period(task: Task, day: string, end: string) {
  if (task.done) return 'Terminadas';
  if (task.blocked || !task.due || task.due <= day) return 'Pendientes';
  return task.due <= end ? '7 días' : '';
}

type Entry = { t: Task; i: number };
function compareWork(a: Entry, b: Entry) {
  if (a.t.blocked !== b.t.blocked) return a.t.blocked ? -1 : 1;
  const left = a.t.due || 'z';
  const right = b.t.due || 'z';
  return left === right ? 0 : left < right ? -1 : 1;
}
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
function Priorities({ work, day, title }: { work: Entry[]; day: string; title: string }) {
  const { commit } = useWorkspace();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  function row({ t, i }: Entry) {
    return (
      <Row
        key={i}
        icon={t.blocked ? 'alert-triangle' : 'layers'}
        label={t.title}
        detail={[t.done ? 'Terminada' : t.blocked ? 'Bloqueada' : dateLabel(t.due), t.owner]
          .filter(Boolean)
          .join(' · ')}
        alert={!t.done && (t.blocked || (!!t.due && t.due < day))}
        end={
          <AppText tone="primary" variant="label">
            {taskAction(t)}
          </AppText>
        }
        onPress={() => {
          setOpen(false);
          commit((s) => update(s, { selected: i }));
          router.push(t.done ? '/programa' : '/campo');
        }}
      />
    );
  }
  return (
    <>
      {work.slice(0, 3).map(row)}
      {work.length > 3 && (
        <Button
          variant="secondary"
          label={'Ver las ' + work.length + ' actividades'}
          onPress={() => setOpen(true)}
        />
      )}
      {open && (
        <Sheet virtualized title={title} close={() => setOpen(false)}>
          <WorkList work={work} row={row} />
        </Sheet>
      )}
    </>
  );
}
function WorkList({ work, row }: { work: Entry[]; row: (entry: Entry) => React.ReactElement }) {
  const [query, set] = useState('');
  const index = useMemo(
    () =>
      work.map((entry) => ({
        ...entry,
        text: normalize(entry.t.title + ' ' + (entry.t.owner ?? '')),
      })),
    [work],
  );
  const term = normalize(query);
  const matches = index.filter((e) => e.text.includes(term));
  return (
    <>
      <View>
        <Input
          label="Actividad o responsable"
          value={query}
          onChangeText={set}
          returnKeyType="search"
        />
      </View>
      <AppText tone="muted" accessibilityLiveRegion="polite">
        {matches.length} de {work.length}
      </AppText>
      <FlatList
        key={term}
        data={matches}
        renderItem={({ item }) => row(item)}
        keyExtractor={(e) => String(e.i)}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={9}
        windowSize={5}
        contentContainerStyle={{ paddingBottom: 48 }}
        ListEmptyComponent={<AppText>Sin coincidencias. Prueba con otro nombre.</AppText>}
      />
    </>
  );
}
export function HomeScreen() {
  const { project, task, openRecord } = useWorkspace();
  const router = useRouter();
  const [view, select] = useState('Pendientes');
  const day = today();
  const end = nextDate(day, 7);
  const work = useMemo(
    () =>
      project.tasks
        .map((t, i) => ({ t, i }))
        .filter(({ t }) => period(t, day, end) === view)
        .sort(compareWork),
    [project.tasks, day, end, view],
  );
  const latest = useMemo(() => recentReports(project.reports), [project.reports]);
  const priorities = (
    <>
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
        <Choices options={['Pendientes', '7 días', 'Terminadas']} value={view} select={select} />
        <AppText tone="muted" variant="label" style={{ paddingVertical: 12 }}>
          {view === '7 días'
            ? 'Vencimientos hasta el ' + dateLabel(end)
            : view === 'Pendientes'
              ? 'Bloqueos, vencimientos hasta hoy y actividades sin fecha'
              : 'Actividades completadas'}{' '}
          · {work.length}
        </AppText>
        {!work.length && <AppText tone="muted">Sin actividades en esta vista.</AppText>}
        <Priorities key={view} work={work} day={day} title={view} />
      </View>
    </>
  );
  const support = (
    <>
      <ProgressBoard />
      <Coordination />
      <Agenda />
      <Stack>
        <SectionTitle title="Bitácora" />
        {!project.reports.length && (
          <AppText tone="muted">
            Registra el primer avance de {task.title} para iniciar la bitácora.
          </AppText>
        )}
        {latest.map((r) => (
          <Row
            key={r.reportId ?? r.date}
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
    </>
  );
  return (
    <WorkspacePanes
      support={support}
      compact={
        <Screen>
          {priorities}
          {support}
        </Screen>
      }
    >
      <Screen>{priorities}</Screen>
    </WorkspacePanes>
  );
}

function useSessionTitle() {
  const { state } = useWorkspace();
  return state.access === 'guest' ? (state.profiles?.[state.active] ?? 'Mi perfil') : 'Obras';
}
