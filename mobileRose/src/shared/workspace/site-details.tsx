import { useState } from 'react';
import { Switch, View } from 'react-native';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { Screen } from '@/shared/ui/screen';
import { Mast, dateLabel } from '@/shared/ui/section';
import { update, type Workspace, type Project } from './model';
type Props = {
  state: Workspace;
  commit: (fn: (s: Workspace) => Workspace) => boolean;
  close: (archived?: boolean) => void;
};
function values(p: Project) {
  return {
    name: p.name,
    organization: p.site?.organization ?? '',
    location: p.site?.location ?? '',
    stage: p.site?.stage ?? '',
  };
}
function signature(p: Project) {
  return JSON.stringify([p.name, p.site]);
}
export function SiteDetails({ state, commit, close }: Props) {
  const p = state.projects[state.active]!;
  const [original] = useState(() => signature(p));
  const [form, set] = useState(() => values(p));
  const [archived, archive] = useState(!!p.site?.archived);
  const [failed, warn] = useState(false);
  const name = form.name.trim();
  const duplicate = state.projects.some(
    (q, i) => i !== state.active && q.name.toLowerCase() === name.toLowerCase(),
  );
  const stale = signature(p) !== original;
  function save() {
    const next = {
      name,
      site: {
        location: form.location.trim(),
        organization: form.organization.trim(),
        stage: form.stage.trim(),
        archived,
        changed: new Date().toISOString(),
      },
    };
    if (commit((s) => (signature(s.projects[s.active]!) === original ? update(s, next) : s)))
      close(archived);
    else warn(true);
  }
  return (
    <Screen>
      <Mast
        title="Ficha de obra"
        subtitle={p.name}
        action={<Button label="Cancelar" variant="quiet" onPress={() => close()} />}
      />
      <AppText tone="muted">
        {p.tasks.length} actividades · {p.reports.length} reportes
      </AppText>
      {(
        [
          ['name', 'Nombre de la obra'],
          ['organization', 'Organización'],
          ['location', 'Ubicación'],
          ['stage', 'Etapa'],
        ] as const
      ).map(([key, label]) => (
        <Input
          key={key}
          label={label}
          maxLength={150}
          value={form[key]}
          onChangeText={(text) => set({ ...form, [key]: text })}
        />
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText>Archivar obra</AppText>
        <Switch accessibilityLabel="Archivar obra" value={archived} onValueChange={archive} />
      </View>
      <AppText tone="muted">
        Todo el equipo podrá encontrar la obra en Archivadas. Para volver a activarla, desmarca esta
        opción.
      </AppText>
      {p.site && <AppText tone="muted">Último cambio · {dateLabel(p.site.changed)}</AppText>}
      {duplicate && <AppText tone="danger">Ya existe una obra con este nombre.</AppText>}
      {stale && (
        <AppText tone="danger">La ficha cambió. Vuelve a abrirla para revisar los cambios.</AppText>
      )}
      {failed && (
        <AppText tone="danger">No se pudo guardar la ficha. Revisa el espacio disponible.</AppText>
      )}
      <Button label="Guardar ficha" disabled={!name || duplicate || stale} onPress={save} />
    </Screen>
  );
}
