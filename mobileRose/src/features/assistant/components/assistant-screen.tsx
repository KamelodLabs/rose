import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import {
  assistantInsights,
  assistantSources,
  delayPatterns,
  project,
  promptSuggestions,
} from '@/shared/fixtures/demo-data';
import { useTheme } from '@/shared/theme/theme-provider';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Screen } from '@/shared/ui/screen';
import { SectionTitle } from '@/shared/ui/section-title';
import { AppText } from '@/shared/ui/text';

const trendTone: Record<string, BadgeTone> = {
  Aumenta: 'danger',
  Estable: 'warning',
  Baja: 'success',
};

function SummaryCard() {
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
          <AppText variant="heading">Resumen de bitácora</AppText>
          <AppText variant="label" tone="muted">
            Corte 29 nov 2026 · 14 entradas
          </AppText>
        </View>
        <Badge tone="neutral" icon="info">
          Estático
        </Badge>
      </View>
      <View style={{ gap: 12, marginTop: 12 }}>
        {assistantInsights.map((insight) => (
          <View key={insight.id} style={{ flexDirection: 'row', gap: 8 }}>
            <Icon name="circle-check" size={14} color={theme.colors.onContext} />
            <View style={{ flex: 1 }}>
              <AppText variant="small" style={{ fontWeight: '600' }}>
                {insight.title}
              </AppText>
              <AppText variant="small" tone="muted">
                {insight.body}
              </AppText>
            </View>
          </View>
        ))}
      </View>
      <AppText variant="label" tone="muted" style={{ marginTop: 10 }}>
        Resumen escrito a mano. No se ejecutó ningún modelo.
      </AppText>
    </Card>
  );
}

function RiskCards() {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      {delayPatterns.map((pattern) => (
        <Card key={pattern.id} tone={pattern.trend === 'Aumenta' ? 'danger' : 'surface'}>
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
                {pattern.title}
              </AppText>
              <AppText variant="small" tone="muted" style={{ marginTop: 2 }}>
                {pattern.detail}
              </AppText>
            </View>
            <Badge tone={trendTone[pattern.trend] ?? 'neutral'}>{pattern.trend}</Badge>
          </View>
          <AppText variant="label" tone="muted" style={{ marginTop: 6 }}>
            {pattern.impact}
          </AppText>
        </Card>
      ))}
    </View>
  );
}

function PromptComposer() {
  const theme = useTheme();
  const [prompt, setPrompt] = useState('');
  const [status, setStatus] = useState('');

  function submit() {
    if (prompt.trim().length === 0) return;
    setStatus(
      'El asistente no está conectado. No se generó una respuesta. La consulta real requiere apiRose.',
    );
  }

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
          <AppText variant="heading">Consultar la obra</AppText>
          <AppText variant="label" tone="muted">
            Composer de demostración
          </AppText>
        </View>
        <Badge tone="primary">Demo</Badge>
      </View>

      <TextInput
        accessibilityLabel="Consulta para el asistente"
        multiline
        value={prompt}
        onChangeText={setPrompt}
        maxLength={320}
        placeholder="Pregunta sobre avance, riesgos o bitácora…"
        placeholderTextColor={theme.colors.muted}
        cursorColor={theme.colors.focus}
        textAlignVertical="top"
        style={{
          minHeight: 88,
          borderRadius: theme.radii.control,
          borderWidth: 1,
          borderColor: theme.colors.controlLine,
          backgroundColor: theme.colors.raised,
          color: theme.colors.ink,
          fontFamily: theme.fonts.sans,
          fontSize: 14,
          lineHeight: 20,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          marginTop: theme.spacing.md,
        }}
      />

      <View style={{ gap: 6, marginTop: theme.spacing.sm }}>
        {promptSuggestions.map((suggestion) => (
          <Pressable
            key={suggestion}
            accessibilityRole="button"
            accessibilityLabel={`Usar consulta sugerida: ${suggestion}`}
            onPress={() => setPrompt(suggestion)}
            style={{ minHeight: theme.layout.minTarget, justifyContent: 'center' }}
          >
            <AppText variant="small" tone="info">
              {suggestion}
            </AppText>
          </Pressable>
        ))}
      </View>

      <Button
        label="Enviar consulta"
        icon="chart-line"
        onPress={submit}
        disabled={prompt.trim().length === 0}
        fullWidth
        style={{ marginTop: theme.spacing.sm }}
      />

      <AppText variant="label" tone="muted" style={{ marginTop: theme.spacing.sm }}>
        Sin conexión al servicio de IA.
      </AppText>

      {status ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            borderRadius: theme.radii.control,
            borderWidth: 1,
            borderColor: theme.colors.line,
            backgroundColor: theme.colors.raised,
            padding: theme.spacing.sm,
            marginTop: theme.spacing.sm,
          }}
        >
          <AppText variant="small" tone="muted">
            {status}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

function SourcesCard() {
  const theme = useTheme();
  return (
    <Card>
      <SectionTitle title="Fuentes" />
      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
        {assistantSources.map((source) => (
          <View key={source} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="file-text" size={14} color={theme.colors.muted} />
            <AppText variant="small" tone="muted">
              {source}
            </AppText>
          </View>
        ))}
      </View>
      <AppText variant="label" tone="muted" style={{ marginTop: theme.spacing.sm }}>
        Sin transcripción ni búsqueda semántica conectadas.
      </AppText>
    </Card>
  );
}

export function AssistantScreen() {
  return (
    <Screen>
      <PageHeader
        meta={`${project.name} · Lectura de demostración`}
        title="Asistente"
        description="Resumen, riesgos y composer local. No hay IA conectada."
        trailing={<Badge tone="neutral">Demo</Badge>}
      />
      <SummaryCard />
      <SectionTitle
        title="Riesgos observados"
        trailing={<Badge tone="warning">3 patrones</Badge>}
      />
      <RiskCards />
      <PromptComposer />
      <SourcesCard />
    </Screen>
  );
}
