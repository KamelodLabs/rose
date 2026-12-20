import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { View, Keyboard } from 'react-native';
import { Screen } from '@/shared/ui/screen';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import { useTheme } from '@/shared/theme/theme-provider';
import { createProject, type Project, type Task, type Workspace } from './model';
import { load, save } from './storage';

type Session = {
  state: Workspace;
  project: Project;
  task: Task;
  commit: (change: (s: Workspace) => Workspace) => boolean;
  projects: () => void;
};
const Context = createContext<Session | null>(null);
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error('Workspace required');
  return value;
}

function restore() {
  try {
    return load();
  } catch {
    return null;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState(restore);
  const current = useRef(snapshot?.state);
  const [switching, setSwitching] = useState(false);
  const [dirty, setDirty] = useState(false);
  const { colors } = useTheme();
  if (!snapshot)
    return (
      <Screen>
        <PageHeader
          title="No se pudo abrir la bitácora"
          description="Tus archivos siguen en el dispositivo. Reinicia la aplicación para volver a intentarlo."
        />
      </Screen>
    );
  const { state, recovered } = snapshot;
  const project = state.projects[state.active];
  function commit(change: (s: Workspace) => Workspace) {
    const before = current.current!;
    const next = change(before);
    if (next === before) return false;
    current.current = next;
    setSnapshot({ state: next, recovered: false });
    try {
      save(next);
      setDirty(false);
      return true;
    } catch {
      setDirty(true);
      return false;
    }
  }
  function choose(next: Workspace) {
    Keyboard.dismiss();
    commit(() => next);
    setSwitching(false);
  }
  if (!project || switching) return <ProjectEntry state={state} choose={choose} />;
  const value = {
    state,
    project,
    task: project.tasks[project.selected]!,
    commit,
    projects: () => setSwitching(true),
  };
  return (
    <Context.Provider key={state.active} value={value}>
      {(dirty || recovered) && (
        <View style={{ paddingTop: 36, paddingHorizontal: 16, backgroundColor: colors.warningBg }}>
          <AppText accessibilityRole="alert" tone="warning">
            {dirty
              ? 'Cambios solo en memoria. No cierres la aplicación.'
              : 'Se recuperó la última copia legible. Revisa los cambios.'}
          </AppText>
          {dirty && (
            <Button label="Reintentar guardado" onPress={() => commit((s) => ({ ...s }))} />
          )}
        </View>
      )}
      {children}
    </Context.Provider>
  );
}

function ProjectEntry({ state, choose }: { state: Workspace; choose: (state: Workspace) => void }) {
  const [name, setName] = useState('');
  const [first, setFirst] = useState('');
  const next = createProject(state, name, first);
  const duplicate = !!name.trim() && !!first.trim() && next === state;
  return (
    <Screen>
      <AppText variant="mono" tone="accent">
        DUSPINE / CAMPO
      </AppText>
      <PageHeader
        title={state.projects.length ? 'Mis obras' : 'Comienza tu obra'}
        description="La bitácora y los archivos se guardan en este dispositivo. No necesitas una cuenta."
      />
      {state.projects.map((p, i) => (
        <Button
          key={p.name}
          label={p.name}
          icon="layers"
          variant="secondary"
          onPress={() => choose({ ...state, active: i })}
        />
      ))}
      <Input
        label="Nombre de la obra"
        value={name}
        onChangeText={setName}
        placeholder="Ej. Torre Norte"
      />
      <Input
        label="Primera tarea"
        value={first}
        onChangeText={setFirst}
        placeholder="Ej. Colado de losa"
      />
      {duplicate && <AppText tone="danger">Ya existe una obra con ese nombre.</AppText>}
      <Button
        label="Crear obra"
        icon="plus"
        disabled={next === state}
        onPress={() => choose(next)}
      />
    </Screen>
  );
}
