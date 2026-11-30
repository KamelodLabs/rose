import { View } from 'react-native';
import { curing, milestones, miniCurve, project } from '@/shared/fixtures/demo-data';
import { useTheme } from '@/shared/theme/theme-provider';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Progress } from '@/shared/ui/progress';
import { Screen } from '@/shared/ui/screen';
import { SectionTitle } from '@/shared/ui/section-title';
import { AppText } from '@/shared/ui/text';

const MAX_SCALE = 70;

const milestoneTone: Record<string, BadgeTone> = {
  'En riesgo': 'danger',
  'En curso': 'primary',
  Pendiente: 'neutral',
};

function pct(value: number): `${number}%` {
  return `${Math.round((value / MAX_SCALE) * 100)}%` as `${number}%`;
}

function MiniCurve() {
  const theme = useTheme();
  const latest = miniCurve[miniCurve.length - 1] ?? { physical: 0, financial: 0 };
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Mini curva S. Avance físico ${latest.physical}% y financiero ${latest.financial}% en el corte S15.`}
      style={{ gap: theme.spacing.md }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              backgroundColor: theme.colors.chartPhysical,
            }}
          />
          <AppText variant="label" tone="muted">
            Físico
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              backgroundColor: theme.colors.chartFinancial,
            }}
          />
          <AppText variant="label" tone="muted">
            Financiero
          </AppText>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
        {miniCurve.map((point) => (
          <View key={point.label} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: '100%',
                height: 112,
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'center',
                gap: 3,
              }}
            >
              <View
                style={{
                  width: 9,
                  height: pct(point.physical),
                  borderRadius: 4,
                  backgroundColor: theme.colors.chartPhysical,
                }}
              />
              <View
                style={{
                  width: 9,
                  height: pct(point.financial),
                  borderRadius: 4,
                  backgroundColor: theme.colors.chartFinancial,
                }}
              />
            </View>
            <AppText variant="label" tone="muted">
              {point.label}
            </AppText>
          </View>
        ))}
      </View>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          borderTopWidth: 1,
          borderTopColor: theme.colors.line,
          paddingTop: theme.spacing.sm,
        }}
      >
        <AppText variant="small" tone="muted">
          Corte S15
        </AppText>
        <AppText variant="mono" tone="muted">
          {latest.physical}% · {latest.financial}%
        </AppText>
      </View>
    </View>
  );
}

function CurveCard() {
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
          <AppText variant="heading">Curva S</AppText>
          <AppText variant="small" tone="muted" style={{ marginTop: 2 }}>
            Avance físico contra financiero.
          </AppText>
        </View>
        <Badge tone="warning">Brecha -3.5 pp</Badge>
      </View>
      <View style={{ marginTop: 12 }}>
        <MiniCurve />
      </View>
    </Card>
  );
}

function MilestonesCard() {
  return (
    <Card>
      <SectionTitle
        title="Hitos del programa"
        trailing={<Badge tone="danger">2 en riesgo</Badge>}
      />
      <View style={{ marginTop: 12, gap: 14 }}>
        {milestones.map((milestone) => (
          <View key={milestone.id} style={{ gap: 6 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <AppText variant="small" style={{ fontWeight: '600' }}>
                  {milestone.name}
                </AppText>
                <AppText variant="label" tone="muted">
                  {milestone.window}
                </AppText>
              </View>
              <Badge tone={milestoneTone[milestone.status] ?? 'neutral'}>{milestone.status}</Badge>
            </View>
            <Progress
              label={`Avance de ${milestone.name}`}
              value={milestone.progress}
              showValue={false}
              tone={milestone.status === 'En riesgo' ? 'danger' : 'primary'}
            />
          </View>
        ))}
      </View>
    </Card>
  );
}

function CuringCard() {
  const theme = useTheme();
  return (
    <Card tone="accent">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="clock" size={15} color={theme.colors.onContext} />
        <AppText variant="label" tone="primary">
          Tiempo crítico
        </AppText>
      </View>
      <AppText variant="heading" style={{ marginTop: theme.spacing.sm }}>
        {curing.title}
      </AppText>
      <AppText variant="small" tone="muted" style={{ marginTop: 2 }}>
        {curing.detail}
      </AppText>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          borderTopWidth: 1,
          borderTopColor: theme.colors.line,
          marginTop: theme.spacing.md,
          paddingTop: theme.spacing.sm,
        }}
      >
        <AppText variant="small" tone="muted">
          Temperatura registrada
        </AppText>
        <AppText variant="mono">{curing.temperature}</AppText>
      </View>
    </Card>
  );
}

export function ScheduleScreen() {
  return (
    <Screen>
      <PageHeader
        meta={`${project.name} · Revisión 18`}
        title="Programa"
        description="Hitos, curva S y ventanas de curado. Datos locales de demostración."
      />
      <CurveCard />
      <MilestonesCard />
      <CuringCard />
    </Screen>
  );
}
