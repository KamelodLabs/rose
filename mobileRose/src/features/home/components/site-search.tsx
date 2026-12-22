import { useEffect, useMemo, useState, useDeferredValue } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/shared/workspace/provider';
import { update, type Project } from '@/shared/workspace/model';
import { indexFiles } from '@/shared/workspace/library';
import { shiftText } from '@/shared/workspace/shift';
import { Sheet } from '@/shared/ui/picker';
import { Icon } from '@/shared/ui/icon';
import { Row, Choices, dateLabel } from '@/shared/ui/section';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { useTheme } from '@/shared/theme/theme-provider';

type Hit = {
  group: string;
  key: string;
  title: string;
  detail: string;
  terms: string;
  index?: number;
  record?: string;
  uri?: string;
};
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function* build(project: Project) {
  const rows: Hit[] = [];
  project.tasks.forEach((t, index) =>
    rows.push({
      group: 'Plan',
      index,
      key: 't' + index,
      title: t.title,
      detail: [t.plan?.front, t.owner, t.due].filter(Boolean).join(' · '),
      terms: '',
    }),
  );
  project.reports.forEach((r, i) =>
    rows.push({
      group: 'Partes',
      key: 'r' + i,
      record: r.reportId ?? r.date,
      title: r.title,
      detail: [r.quantity && r.quantity + ' ' + r.unit, r.note, r.date.slice(0, 10)]
        .filter(Boolean)
        .join(' · '),
      terms: [r.authorName, r.mode, shiftText(r.shiftLog)].join(' '),
    }),
  );
  indexFiles(project).forEach(({ file, terms, date }, i) =>
    rows.push({
      group: 'Archivos',
      key: 'f' + i,
      uri: file.uri,
      title: file.filing?.[0]?.title || file.name,
      detail: [file.folder, file.version && 'v' + file.version, date && dateLabel(date)]
        .filter(Boolean)
        .join(' · '),
      terms,
    }),
  );
  for (const [i, row] of rows.entries()) {
    row.terms = normalize([row.title, row.detail, row.terms].join(' '));
    if (i % 512 === 511) yield;
  }
  return rows;
}
const countLabel = (n: number) => (n === 1 ? '1 resultado' : n + ' resultados');
const cache = new WeakMap<Project, Hit[]>();
function useIndex(project: Project) {
  const [index, setIndex] = useState<{ source: Project; rows: Hit[] }>();
  useEffect(() => {
    const pending = build(project);
    let timer = setTimeout(next, 0);
    function next() {
      const cached = cache.get(project);
      if (cached) {
        setIndex({ source: project, rows: cached });
        return;
      }
      const step = pending.next();
      if (!step.done) {
        timer = setTimeout(next, 0);
        return;
      }
      cache.set(project, step.value);
      setIndex({ source: project, rows: step.value });
    }
    return () => clearTimeout(timer);
  }, [project]);
  return index?.source === project ? index.rows : undefined;
}
function Results({
  query,
  search,
  close,
}: {
  query: string;
  search: (s: string) => void;
  close: () => void;
}) {
  const { project, commit, openRecord, openFile } = useWorkspace();
  const router = useRouter();
  const [group, choose] = useState('Todo');
  const rows = useIndex(project);
  const term = useDeferredValue(query);
  const matches = useMemo(() => {
    if (!rows) return [];
    if (!term.trim() && group === 'Todo') return rows;
    const words = normalize(term).trim().split(/\s+/);
    return rows.filter(
      (r) => (group === 'Todo' || r.group === group) && words.every((w) => r.terms.includes(w)),
    );
  }, [rows, term, group]);
  const pending = !rows || query !== term;
  function follow(item: Hit) {
    close();
    if (item.index !== undefined) {
      const selected = item.index;
      if (selected !== project.selected) commit((s) => update(s, { selected }));
      router.push('/programa');
      return;
    }
    if (item.uri) openFile(item.uri);
    else openRecord(item.record!);
    router.push('/drive');
  }
  return (
    <Sheet virtualized fullHeight title="Buscar en la obra" close={close}>
      <View>
        <Input
          label="Actividad, parte o archivo"
          autoFocus
          defaultValue={query}
          onChangeText={search}
          autoCorrect={false}
          returnKeyType="search"
          placeholder="Nombre, responsable o nota"
        />
      </View>
      <Choices options={['Todo', 'Plan', 'Partes', 'Archivos']} value={group} select={choose} />
      <AppText tone="muted" accessibilityLiveRegion="polite">
        {pending ? 'Buscando…' : countLabel(matches.length)}
      </AppText>
      {!pending && (
        <FlatList
          key={group + term}
          data={matches}
          initialNumToRender={8}
          windowSize={5}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Row
              label={item.title}
              detail={item.group + (item.detail ? ' · ' + item.detail : '')}
              onPress={() => follow(item)}
            />
          )}
          ListEmptyComponent={<AppText>Prueba con otro nombre o revisa el grupo elegido.</AppText>}
        />
      )}
    </Sheet>
  );
}
export function SiteSearch() {
  const { colors } = useTheme();
  const [open, set] = useState(false);
  const [query, search] = useState('');
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Buscar en la obra"
        onPress={() => set(true)}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="search" color={colors.focus} />
      </Pressable>
      {open && <Results query={query} search={search} close={() => set(false)} />}
    </>
  );
}
