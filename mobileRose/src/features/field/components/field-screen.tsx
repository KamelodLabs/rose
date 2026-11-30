import { useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  evidenceLabel,
  project,
  tasks,
  type EvidenceKind,
  type MobileTask,
} from '@/shared/fixtures/demo-data';
import { useTheme } from '@/shared/theme/theme-provider';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Icon, type IconName } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

const statusTone: Record<MobileTask['status'], BadgeTone> = {
  Pendiente: 'neutral',
  'En curso': 'primary',
  Bloqueada: 'danger',
  Validada: 'success',
};

const evidenceIcon: Record<EvidenceKind, IconName> = {
  photo: 'image',
  audio: 'file-text',
  geo: 'shield-check',
};

function TaskCard({
  task,
  selected,
  onReport,
}: {
  task: MobileTask;
  selected: boolean;
  onReport: () => void;
}) {
  const theme = useTheme();
  return (
    <Card>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <AppText variant="small" style={{ flex: 1, fontWeight: '600' }}>
          {task.title}
        </AppText>
        <Badge tone={statusTone[task.status]}>{task.status}</Badge>
      </View>
      <AppText variant="small" tone="muted" style={{ marginTop: 4 }}>
        {task.detail}
      </AppText>
      <AppText variant="label" tone="muted" style={{ marginTop: 6 }}>
        {task.area} · {task.assignee} · vence {task.due}
      </AppText>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {task.evidence.map((kind) => (
          <View
            key={kind}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: theme.colors.line,
              backgroundColor: theme.colors.raised,
              paddingHorizontal: 8,
              paddingVertical: 4,
            }}
          >
            <Icon name={evidenceIcon[kind]} size={11} color={theme.colors.muted} />
            <AppText variant="label" tone="muted" style={{ fontSize: 9 }}>
              {evidenceLabel[kind]}
            </AppText>
          </View>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Reportar avance de ${task.title}`}
        onPress={onReport}
        style={{ minHeight: theme.layout.minTarget, justifyContent: 'center', marginTop: 4 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <AppText variant="label" tone="primary">
            Reportar avance
          </AppText>
          <Icon name="arrow-right" size={12} color={theme.colors.onContext} />
        </View>
      </Pressable>

      {selected ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            borderRadius: theme.radii.control,
            borderWidth: 1,
            borderColor: theme.colors.line,
            backgroundColor: theme.colors.raised,
            padding: theme.spacing.sm,
            marginTop: 2,
          }}
        >
          <AppText variant="small" tone="muted">
            Reporte de demostración para “{task.title}”. La captura y el envío se habilitan al
            conectar apiRose.
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 36,
        justifyContent: 'center',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? theme.colors.focus : theme.colors.controlLine,
        backgroundColor: selected ? theme.colors.context : theme.colors.surface,
        paddingHorizontal: theme.spacing.md,
      }}
    >
      <AppText variant="label" tone={selected ? 'primary' : 'muted'}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function FieldScreen() {
  const theme = useTheme();
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const visible = blockedOnly ? tasks.filter((task) => task.status === 'Bloqueada') : tasks;

  return (
    <Screen>
      <PageHeader
        meta={`${project.name} · Turno del 29 nov`}
        title="Campo"
        description="Tareas, evidencia y bloqueos activos. Datos locales de demostración."
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        <FilterChip label="Todas" selected={!blockedOnly} onPress={() => setBlockedOnly(false)} />
        <FilterChip
          label="Solo bloqueadas"
          selected={blockedOnly}
          onPress={() => setBlockedOnly(true)}
        />
      </View>

      <View style={{ gap: theme.spacing.md }}>
        {visible.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            selected={selectedTask === task.id}
            onReport={() => setSelectedTask((current) => (current === task.id ? null : task.id))}
          />
        ))}
        {visible.length === 0 ? (
          <Card tone="raised">
            <AppText variant="small" tone="muted">
              No hay tareas bloqueadas en este corte.
            </AppText>
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}
