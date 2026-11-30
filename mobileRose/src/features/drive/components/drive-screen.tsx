import { View } from 'react-native';
import { documents, folders, project, recentEvidence } from '@/shared/fixtures/demo-data';
import { useTheme } from '@/shared/theme/theme-provider';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Screen } from '@/shared/ui/screen';
import { SectionTitle } from '@/shared/ui/section-title';
import { AppText } from '@/shared/ui/text';

const permissionTone: Record<string, BadgeTone> = {
  Privado: 'neutral',
  Lectura: 'info',
  Editable: 'warning',
};

export function DriveScreen() {
  const theme = useTheme();
  return (
    <Screen>
      <PageHeader
        meta={`${project.name} · 1,734 archivos`}
        title="Drive"
        description="Planos, evidencia y actas. Permisos locales de demostración."
      />

      <SectionTitle title="Carpetas" trailing={<Badge tone="neutral">4 carpetas</Badge>} />
      <Card>
        <View style={{ gap: theme.spacing.md }}>
          {folders.map((folder) => (
            <View
              key={folder.id}
              style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: theme.radii.control,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.context,
                }}
              >
                <Icon name="folder" size={17} color={theme.colors.onContext} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="small" style={{ fontWeight: '600' }}>
                  {folder.name}
                </AppText>
                <AppText variant="label" tone="muted">
                  {folder.files}
                </AppText>
              </View>
              <Badge tone={permissionTone[folder.permission] ?? 'neutral'} icon="shield-check">
                {folder.permission}
              </Badge>
            </View>
          ))}
        </View>
      </Card>

      <SectionTitle title="Documentos" trailing={<Badge tone="neutral">4 archivos</Badge>} />
      <Card>
        <View style={{ gap: theme.spacing.md }}>
          {documents.map((document) => (
            <View key={document.id} style={{ gap: 6 }}>
              <View
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm }}
              >
                <Icon name="file-text" size={15} color={theme.colors.muted} />
                <View style={{ flex: 1 }}>
                  <AppText variant="small" style={{ fontWeight: '600' }}>
                    {document.name}
                  </AppText>
                  <AppText variant="label" tone="muted">
                    {document.detail} · {document.updated}
                  </AppText>
                </View>
                <Badge tone={permissionTone[document.permission] ?? 'neutral'}>
                  {document.permission}
                </Badge>
              </View>
            </View>
          ))}
        </View>
      </Card>

      <SectionTitle
        title="Evidencia reciente"
        trailing={<Badge tone="primary">3 capturas</Badge>}
      />
      <Card>
        <View style={{ gap: theme.spacing.md }}>
          {recentEvidence.map((evidence) => (
            <View
              key={evidence.id}
              style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: theme.radii.control,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.raised,
                }}
              >
                <Icon name="image" size={15} color={theme.colors.muted} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="small" style={{ fontWeight: '600' }}>
                  {evidence.title}
                </AppText>
                <AppText variant="label" tone="muted">
                  {evidence.meta}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      </Card>

      <AppText variant="small" tone="muted" style={{ textAlign: 'center' }}>
        Sin carga, descarga ni verificación de inmutabilidad conectadas.
      </AppText>
    </Screen>
  );
}
