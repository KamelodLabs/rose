import { SiteDetails } from './site-details';

import { endSession } from './coordination';
import { useState } from 'react';

import { useTheme } from '@/shared/theme/theme-provider';
import { Pressable, View } from 'react-native';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { Choices, Mast, Row } from '@/shared/ui/section';
import { Screen } from '@/shared/ui/screen';
import { usePage } from '@/shared/ui/pages';
import type { Workspace, Project } from './model';

type Props = {
  state: Workspace;
  choose: (next: Workspace) => void;
  commit: (fn: (s: Workspace) => Workspace) => boolean;
  create: () => void;
};
function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
function entries(state: Workspace, query: string) {
  const words = fold(query.trim()).split(/\s+/);
  const favorites = new Set(Array.isArray(state.favorites) ? state.favorites : []);
  const recent = Array.isArray(state.recent) ? state.recent : [];
  return state.projects
    .map((project, index) => ({
      project,
      index,
      favorite: favorites.has(index),
      rank: recent.indexOf(index),
    }))
    .filter(({ project }) => {
      const text = fold(
        [
          project.name,
          project.site?.organization,
          project.site?.location,
          project.site?.stage,
          project.tasks[0]?.title,
        ].join(' '),
      );
      return words.every((word) => text.includes(word));
    })
    .sort(
      (a, b) =>
        Number(b.favorite) - Number(a.favorite) ||
        (a.rank < 0 ? Infinity : a.rank) - (b.rank < 0 ? Infinity : b.rank) ||
        a.project.name.localeCompare(b.project.name, 'es'),
    );
}
function detail(project: Project, rank: number) {
  const count = project.reports.length;
  return [
    project.site?.organization,
    project.site?.stage,
    project.site?.location,
    project.tasks[0]?.title,
    count === 1 ? '1 reporte' : count + ' reportes',
    rank >= 0 ? 'Reciente' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
function pin(state: Workspace, index: number) {
  const ids = new Set(Array.isArray(state.favorites) ? state.favorites : []);
  if (ids.has(index)) ids.delete(index);
  else ids.add(index);
  return { ...state, favorites: [...ids] };
}
function emptyMessage(query: string, archived: boolean) {
  if (query) return 'No hay coincidencias. Prueba con otro nombre.';
  return archived ? 'No hay obras archivadas.' : 'Todas las obras están archivadas.';
}
export function SiteList({ state, choose, create, commit }: Props) {
  const [query, set] = useState('');
  const [failed, warn] = useState(false);
  const theme = useTheme();
  const [archived, filter] = useState(!!state.projects[state.active]?.site?.archived);
  const [editing, edit] = useState(false);
  const all = entries(state, query).filter((r) => !!r.project.site?.archived === archived);
  const page = usePage(all, JSON.stringify([archived, query]));
  if (editing && state.actor === undefined)
    return (
      <SiteDetails
        state={state}
        commit={commit}
        close={(next) => {
          if (next !== undefined) {
            filter(next);
            set('');
          }
          edit(false);
        }}
      />
    );
  function open(active: number) {
    const previous = Array.isArray(state.recent) ? state.recent : [];
    const recent = [...new Set([active, state.active, ...previous])].slice(0, 5);
    choose({ ...state, active, recent });
  }
  return (
    <Screen
      footer={
        <View
          style={{
            paddingHorizontal: theme.layout.screenPadding,
            paddingTop: theme.spacing.md,
            paddingBottom: theme.spacing.xxl,
            borderTopWidth: 1,
            borderTopColor: theme.colors.line,
          }}
        >
          <Button label="Nueva obra" icon="plus" onPress={create} />
          <Button variant="quiet" label="Cerrar sesión" onPress={() => choose(endSession(state))} />
        </View>
      }
    >
      <Mast
        title="Mis obras"
        subtitle="DUSPINE"
        action={<Button label="Volver" variant="quiet" onPress={() => choose(state)} />}
      />
      <Choices
        options={['Activas', 'Archivadas']}
        value={archived ? 'Archivadas' : 'Activas'}
        select={(v) => filter(v === 'Archivadas')}
      />
      {state.actor === undefined && (
        <Button
          variant="quiet"
          label={'Editar · ' + state.projects[state.active]!.name}
          onPress={() => edit(true)}
        />
      )}
      <Input
        label="Buscar obra"
        value={query}
        onChangeText={set}
        placeholder="Obra, organización, ubicación o etapa"
      />
      {failed && (
        <AppText accessibilityRole="alert" tone="danger">
          No se guardaron los cambios en este dispositivo.
        </AppText>
      )}
      {page.controls}
      {!all.length && <AppText tone="muted">{emptyMessage(query, archived)}</AppText>}
      {page.items.map(({ project, index, favorite, rank }) => (
        <View key={index} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Row
              label={project.name}
              detail={detail(project, rank)}
              selected={index === state.active}
              icon="layers"
              onPress={() => open(index)}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Favorita · ' + project.name}
            accessibilityState={{ selected: favorite }}
            onPress={() => warn(!commit((s) => pin(s, index)))}
            style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <AppText style={{ fontSize: 24 }}>{favorite ? '★' : '☆'}</AppText>
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}
