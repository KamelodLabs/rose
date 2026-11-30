import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import {
  bitacora,
  criticalAlert,
  project,
  quickActions,
  syncStatus,
  user,
} from '@/shared/fixtures/demo-data';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from '@/shared/ui/text';
import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Progress } from '@/shared/ui/progress';
import { Screen } from '@/shared/ui/screen';
import { SectionTitle } from '@/shared/ui/section-title';

function ProjectCard() {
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
        <View style={{ flex: 1 }}>
          <AppText variant="title">{project.name}</AppText>
          <AppText variant="small" tone="muted" style={{ marginTop: 2 }}>
            {project.location} · {project.phase} · {project.updated}
          </AppText>
        </View>
        <Badge tone="danger">En riesgo</Badge>
      </View>

      <View style={{ flexDirection: 'row', gap: theme.spacing.lg, marginTop: theme.spacing.lg }}>
        <View style={{ flex: 1 }}>
          <AppText variant="label" tone="muted">
            Físico
          </AppText>
          <AppText variant="title" tone="chartPhysical" numeric>
            {project.physical}%
          </AppText>
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="label" tone="muted">
            Financiero
          </AppText>
          <AppText variant="title" tone="accent" numeric>
            {project.financial}%
          </AppText>
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="label" tone="muted">
            Brecha
          </AppText>
          <AppText variant="title" tone="danger" numeric>
            {project.deviation} pp
          </AppText>
        </View>
      </View>

      <View style={{ gap: theme.spacing.md, marginTop: theme.spacing.lg }}>
        <Progress label="Avance físico" value={project.physical} />
        <Progress label="Avance financiero" value={project.financial} tone="accent" />
      </View>
    </Card>
  );
}

function SyncCard() {
  const theme = useTheme();
  return (
    <Card tone="raised">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: theme.radii.control,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.surface,
          }}
        >
          <Icon name="wifi-off" size={18} color={theme.colors.warning} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText style={{ fontWeight: '600' }}>{syncStatus.state}</AppText>
          <AppText variant="small" tone="muted">
            {syncStatus.detail} · {syncStatus.queue}
          </AppText>
        </View>
        <Badge tone="warning">Local</Badge>
      </View>
    </Card>
  );
}

function AlertCard() {
  const theme = useTheme();
  return (
    <Card tone="danger">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="alert-triangle" size={15} color={theme.colors.danger} />
        <AppText variant="label" tone="danger">
          {criticalAlert.severity} · {criticalAlert.time}
        </AppText>
      </View>
      <AppText variant="heading" style={{ marginTop: theme.spacing.sm }}>
        {criticalAlert.title}
      </AppText>
      <AppText variant="small" tone="muted" style={{ marginTop: 2 }}>
        {criticalAlert.body}
      </AppText>
      <Link href="/asistente" asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Abrir el resumen de la alerta en el asistente"
          style={{ minHeight: theme.layout.minTarget, justifyContent: 'center', marginTop: 4 }}
        >
          <AppText variant="label" tone="primary">
            Ver detalle en asistente
          </AppText>
        </Pressable>
      </Link>
    </Card>
  );
}

function QuickActions() {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
      {quickActions.map((action) => (
        <Link key={action.label} href={action.href} asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={action.label}
            style={({ pressed }) => ({
              width: '48%',
              minHeight: 88,
              borderRadius: theme.radii.container,
              borderWidth: 1,
              borderColor: theme.colors.line,
              backgroundColor: theme.colors.surface,
              padding: theme.spacing.md,
              justifyContent: 'space-between',
              opacity: pressed ? 0.78 : 1,
            })}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: theme.radii.control,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.context,
              }}
            >
              <Icon name={action.icon} size={16} color={theme.colors.onContext} />
            </View>
            <AppText variant="small" style={{ fontWeight: '600' }}>
              {action.label}
            </AppText>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

function BitacoraCard() {
  return (
    <Card>
      <SectionTitle title="Bitácora reciente" trailing={<Badge tone="neutral">3 entradas</Badge>} />
      <View style={{ marginTop: 12, gap: 12 }}>
        {bitacora.map((entry) => (
          <View key={entry.id} style={{ gap: 2 }}>
            <AppText variant="small" style={{ fontWeight: '600' }}>
              {entry.author} · {entry.time}
            </AppText>
            <AppText variant="small" tone="muted">
              {entry.body}
            </AppText>
            <AppText variant="label" tone="primary">
              {entry.capture}
            </AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function HomeScreen() {
  return (
    <Screen>
      <PageHeader
        meta="Turno de campo · 29 nov 2026"
        title={`Buenos días, ${user.firstName}`}
        description="Resumen operativo de la obra. Los datos son locales de demostración."
        trailing={<Badge tone="danger">Offline</Badge>}
      />
      <SyncCard />
      <ProjectCard />
      <AlertCard />
      <SectionTitle title="Acciones rápidas" />
      <QuickActions />
      <BitacoraCard />
      <AppText variant="small" tone="muted" style={{ textAlign: 'center' }}>
        Duspine · datos locales de demostración
      </AppText>
    </Screen>
  );
}
