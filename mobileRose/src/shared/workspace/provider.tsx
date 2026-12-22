import { useAuditRunner } from './program-review';
import { Orb } from '@/shared/ui/orb';
import { LocalEntry } from './local-entry';
import { endSession, restoreProfile, validInvitation } from './coordination';
import { Mast } from '@/shared/ui/section';
import { SiteList } from './site-list';
import { Rescue } from './rescue';
import { useEffect, createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { View, Keyboard } from 'react-native';
import { Screen } from '@/shared/ui/screen';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import { useTheme } from '@/shared/theme/theme-provider';
import {
  initial,
  changeTask,
  createProject,
  type Project,
  type Task,
  type Workspace,
} from './model';
import { load, loadStartup, save, preserve } from './storage';
import { useBridge, preserveCopy } from './bridge';

type Session = {
  fileUri: string;
  openFile: (uri: string) => void;
  record: string;
  openRecord: (date: string) => void;
  focused: number | null;
  focus: (index: number | null) => void;
  state: Workspace;
  project: Project;
  task: Task;
  editText: (patch: { note: string } | { quantity: string } | Pick<Task, 'shiftLog'>) => void;
  commit: (change: (s: Workspace) => Workspace) => boolean;
  projects: () => void;
};
const Context = createContext<Session | null>(null);
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error('Workspace required');
  return value;
}

type Snapshot = ReturnType<typeof load>;
async function restore() {
  const loaded = await loadStartup();
  if (!validInvitation(loaded.state)) return { ...loaded, state: endSession(loaded.state) };
  return loaded;
}
function useSnapshot() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>();
  const current = useRef<Workspace | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void restore().then(
      (value) => {
        if (active) {
          current.current = value.state;
          setSnapshot(value);
        }
      },
      () => {
        if (active) setSnapshot(null);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  function replaceSnapshot(value: Snapshot) {
    current.current = value.state;
    setSnapshot(value);
  }
  return { snapshot, replaceSnapshot, read: () => current.current! };
}
function Opening() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        backgroundColor: colors.surface,
      }}
    >
      <Orb size={68} />
      <AppText accessibilityLiveRegion="polite" variant="heading">
        Abriendo tus obras…
      </AppText>
    </View>
  );
}
function Recovery({ restoreState }: { restoreState: (state: ReturnType<typeof load>) => void }) {
  const [error, setError] = useState('');
  function recover(fresh: boolean) {
    try {
      if (fresh) {
        preserve();
        restoreState({ state: initial, recovered: false });
      } else restoreState(load());
    } catch {
      setError(
        'No se pudo acceder a los datos. Revisa el espacio disponible y los permisos de almacenamiento.',
      );
    }
  }
  return (
    <Screen>
      <PageHeader
        title="No se pudo abrir la bitácora"
        description="Puedes volver a intentar la lectura o conservar una copia de los datos dañados antes de crear otra obra."
      />
      <Button label="Reintentar lectura" onPress={() => recover(false)} />
      <Button
        variant="secondary"
        label="Conservar copia e iniciar otra bitácora"
        onPress={() => recover(true)}
      />
      {!!error && (
        <AppText accessibilityRole="alert" tone="danger">
          {error}
        </AppText>
      )}
    </Screen>
  );
}
function BridgeNotice({ status }: { status: string }) {
  const { commit, project } = useWorkspace();
  const [failed, setFailed] = useState(false);
  if (!status) return null;
  return (
    <View style={{ paddingTop: 32, paddingHorizontal: 16 }}>
      <AppText tone="muted">{status}</AppText>
      {(status.includes('simultáneos') ||
        (project.outbox?.rejected && !!project.link?.version)) && (
        <Button
          label="Guardar una copia local y abrir la versión compartida"
          onPress={() => void preserveCopy(commit, project.link?.id).catch(() => setFailed(true))}
        />
      )}
      {failed && <AppText tone="danger">No se pudo recuperar la versión compartida.</AppText>}
    </View>
  );
}
function opening(empty: boolean, switching: boolean, recovered: boolean, status: string) {
  return empty && !switching && !recovered && status === 'Conectando…';
}
export function WorkspaceProvider({
  children,
  ready = true,
}: {
  children: ReactNode;
  ready?: boolean;
}) {
  const { snapshot, replaceSnapshot, read } = useSnapshot();
  const [focused, focus] = useState<number | null>(null);
  const [record, setRecord] = useState('');
  const [fileUri, setUri] = useState('');
  function openRecord(value: string) {
    setUri('');
    setRecord(value);
  }
  function openFile(value: string) {
    setRecord('');
    setUri(value);
  }
  const [switching, setSwitching] = useState(false);
  const [dirty, setDirty] = useState(false);
  const status = useBridge(ready ? snapshot : null, commit, dirty);
  const { colors } = useTheme();
  if (!ready) return null;
  if (snapshot === undefined) return <Opening />;
  if (!snapshot) return <Recovery restoreState={replaceSnapshot} />;
  const { state, recovered } = snapshot;
  const project = state.projects[state.active];
  function commit(change: (s: Workspace) => Workspace, textEdit = false) {
    const before = read();
    const next = change(before);
    if (next === before) return false;
    replaceSnapshot({ state: next, recovered: false });
    try {
      save(next, textEdit ? before : undefined);
      setDirty(false);
      return true;
    } catch {
      setDirty(true);
      return false;
    }
  }
  function choose(next: Workspace) {
    Keyboard.dismiss();
    focus(null);
    openRecord('');
    commit(() => restoreProfile(next));
    setSwitching(false);
  }
  if (state.access === 'closed') return <LocalEntry state={state} choose={choose} dirty={dirty} />;
  if (opening(!project, switching, recovered, status))
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          backgroundColor: colors.surface,
        }}
      >
        <Orb size={68} />
        <AppText accessibilityLiveRegion="polite" variant="heading">
          Abriendo tus obras…
        </AppText>
        <Button variant="quiet" label="Crear una obra local" onPress={() => setSwitching(true)} />
      </View>
    );
  if (!project || switching) return <ProjectEntry state={state} choose={choose} commit={commit} />;
  const value: Session = {
    editText: (patch) => commit((s) => changeTask(s, patch), true),
    fileUri,
    openFile,
    record,
    openRecord,
    focused,
    focus,
    state,
    project,
    task: project.tasks[project.selected]!,
    commit,
    projects: () => setSwitching(true),
  };
  return (
    <Context.Provider key={state.active} value={value}>
      <ActiveReview />
      <BridgeNotice status={status} />
      <StorageNotice dirty={dirty} recovered={recovered} commit={commit} state={state} />
      {children}
    </Context.Provider>
  );
}

function ProjectEntry({
  state,
  choose,
  commit,
}: {
  state: Workspace;
  choose: (state: Workspace) => void;
  commit: Session['commit'];
}) {
  const [creating, create] = useState(false);
  if (state.access === 'guest')
    return (
      <Screen>
        <Mast
          title={state.projects[state.active]!.name}
          subtitle="INVITACIÓN"
          action={<Button label="Volver" variant="quiet" onPress={() => choose(state)} />}
        />
        <AppText>{state.profiles?.[state.active]} · Acceso a esta obra</AppText>
        <Button label="Cerrar sesión" onPress={() => choose(endSession(state))} />
      </Screen>
    );
  if (state.projects.length && !creating)
    return <SiteList state={state} choose={choose} commit={commit} create={() => create(true)} />;
  return <NewSite state={state} choose={choose} cancel={() => create(false)} />;
}
function NewSite({
  state,
  choose,
  cancel,
}: {
  state: Workspace;
  choose: (state: Workspace) => void;
  cancel: () => void;
}) {
  const [name, setName] = useState('');
  const [first, setFirst] = useState('');
  const next = createProject(state, name, first);
  const duplicate = !!name.trim() && next === state;
  return (
    <Screen>
      <Mast subtitle="DUSPINE" title="Nueva obra" action={<Orb size={56} />} />
      <AppText tone="muted">
        Puedes registrar avances sin conexión y pedirle a Dosp que te muestre el último reporte.
      </AppText>
      <Input
        label="Nombre de la obra"
        value={name}
        onChangeText={setName}
        placeholder="Ej. Torre Norte"
      />
      <Input
        label="Primera actividad"
        value={first}
        onChangeText={setFirst}
        placeholder="Opcional · General de obra"
      />
      {duplicate && (
        <AppText accessibilityRole="alert" tone="danger">
          Ya existe una obra con ese nombre.
        </AppText>
      )}
      <Button
        label="Crear obra"
        icon="plus"
        disabled={next === state}
        onPress={() => choose(next)}
      />
      {state.projects.length > 0 && (
        <Button label="Volver a mis obras" variant="quiet" onPress={cancel} />
      )}
    </Screen>
  );
}

function StorageNotice({
  dirty,
  recovered,
  commit,
  state,
}: {
  dirty: boolean;
  recovered: boolean;
  commit: Session['commit'];
  state: Workspace;
}) {
  const { colors } = useTheme();
  if (!dirty && !recovered) return null;
  return (
    <View style={{ paddingTop: 36, paddingHorizontal: 16, backgroundColor: colors.warningBg }}>
      <AppText accessibilityRole="alert" tone="warning">
        {dirty
          ? 'Cambios sin guardar. No cierres la aplicación. Revisa el espacio disponible y si hay otra pestaña abierta.'
          : 'Se recuperó la última copia legible. Revisa los cambios.'}
      </AppText>
      {dirty && (
        <>
          <Button label="Reintentar guardado" onPress={() => commit((s) => ({ ...s }))} />
          <Rescue state={state} />
        </>
      )}
    </View>
  );
}

function ActiveReview() {
  const { state, commit } = useWorkspace();
  useAuditRunner(state, commit);
  return null;
}
