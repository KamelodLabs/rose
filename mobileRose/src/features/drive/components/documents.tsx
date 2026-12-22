import { MoveFiles } from './move-files';
import { PhotoGrid } from './photo-grid';
import { originalBytes } from '@/shared/workspace/storage';
import { usePage } from '@/shared/ui/pages';
import { Image } from 'react-native';
import { useMemo, useState, useEffect } from 'react';
import { Row, Choices } from '@/shared/ui/section';
import { Sheet, DayPicker } from '@/shared/ui/picker';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { useWorkspace } from '@/shared/workspace/provider';
import {
  compareBytes,
  allFilters,
  matches,
  previous,
  fileChange,
  type Indexed,
} from '@/shared/workspace/library';
import type { Attachment } from '@/shared/workspace/model';
import { Folder } from './control';
import { Document } from '@/shared/ui/document';

type Filters = typeof allFilters;
function FilterList({
  label,
  values,
  selected,
  choose,
}: {
  label: string;
  values: string[];
  selected: string;
  choose: (value: string) => void;
}) {
  const [query, set] = useState('');
  const term = query.trim().toLowerCase();
  const page = usePage(
    values.filter((v) => v.toLowerCase().includes(term)),
    term,
  );
  if (!values.length) return null;
  return (
    <Stack>
      {values.length > 24 ? (
        <Input label={label} value={query} placeholder="Buscar" onChangeText={set} />
      ) : (
        <AppText variant="label">{label}</AppText>
      )}
      {page.controls}
      {!page.items.length && <AppText tone="muted">Sin coincidencias</AppText>}
      {page.items.map((value) => (
        <Row
          key={value}
          label={value}
          selected={value === selected}
          onPress={() => choose(value === selected ? '' : value)}
        />
      ))}
    </Stack>
  );
}
function Narrow({
  filter,
  set,
  all,
}: {
  filter: Filters;
  set: (f: Filters) => void;
  all: Indexed[];
}) {
  const [open, show] = useState(false);
  const owners = useMemo(() => [...new Set(all.flatMap((i) => i.owners))], [all]);
  const tasks = useMemo(
    () => [...new Set(all.flatMap((i) => (i.task ? [i.task.title] : [])))],
    [all],
  );
  return (
    <>
      <Choices
        options={['Todo', 'Fotos', 'PDF', 'Otros']}
        value={filter.kind}
        select={(kind) => set({ ...filter, kind })}
      />
      <Button
        variant="quiet"
        label={[
          'Filtros',
          filter.activity,
          filter.owner,
          filter.date,
          filter.recent ? '10 recientes' : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        onPress={() => show(true)}
      />
      {open && (
        <Sheet title="Filtros" close={() => show(false)}>
          <DayPicker
            label="Fecha de registro"
            optional
            value={filter.date}
            onChange={(date) => set({ ...filter, date })}
          />
          <Choices
            options={['Todas las fechas', '10 recientes']}
            value={filter.recent ? '10 recientes' : 'Todas las fechas'}
            select={(v) => set({ ...filter, recent: v === '10 recientes' })}
          />
          <FilterList
            label="Responsable o autor"
            values={owners}
            selected={filter.owner}
            choose={(owner) => set({ ...filter, owner })}
          />
          <FilterList
            label="Actividad"
            values={tasks}
            selected={filter.activity}
            choose={(activity) => set({ ...filter, activity })}
          />
          <Button label="Restablecer" variant="quiet" onPress={() => set(allFilters)} />
        </Sheet>
      )}
    </>
  );
}
function fileTitle({ file, label }: Indexed) {
  const title = file.filing?.[0]?.title;
  return title && title !== file.name ? title : label;
}
function Tile({ item, open, selected }: { item: Indexed; open: () => void; selected: boolean }) {
  const { file, date, task, report } = item;
  const title = fileTitle(item);
  const detail = [
    task?.title,
    report?.mode,
    file.folder,
    file.version ? 'v' + file.version : '',
    date && new Date(date).toLocaleDateString('es-MX'),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Row
      icon={file.image ? 'image' : 'file-text'}
      label={title}
      name={title}
      selected={selected}
      detail={detail}
      end={
        file.image ? (
          <Image
            source={{ uri: file.uri }}
            accessibilityLabel={title}
            style={{ width: 64, height: 56, borderRadius: 8 }}
          />
        ) : undefined
      }
      onPress={open}
    />
  );
}
function hasFilters(filter: Filters) {
  return (
    filter.kind !== allFilters.kind ||
    Boolean(filter.activity || filter.owner || filter.date || filter.recent)
  );
}
function folderView(search: string, filter: Filters, folder: string, folders: string[]) {
  const global = !!search.trim() || hasFilters(filter);
  const showFolders = !global && !folder;
  const empty = !showFolders || !folders.length;
  return { global, showFolders, empty };
}
export function Documents({
  search,
  folder,
  select,
  all,
  selected,
  inspect,
}: {
  all: Indexed[];
  selected: string;
  inspect: (uri: string) => void;
  search: string;
  folder: string;
  select: (v: string) => void;
}) {
  const [filter, set] = useState(allFilters);

  const folders = useMemo(
    () => [...new Set(all.map((i) => i.file.folder).filter((f): f is string => !!f))],
    [all],
  );
  const { global, showFolders, empty } = folderView(search, filter, folder, folders);
  const query = search.trim().toLowerCase();
  const results = useMemo(
    () =>
      all.filter(
        (i) =>
          matches(i, filter) &&
          i.terms.includes(query) &&
          (global || (i.file.folder || '') === folder),
      ),
    [all, query, folder, global, filter],
  );
  const shown = filter.recent ? results.slice(0, 10) : results;
  const page = usePage(shown, JSON.stringify([folder, filter, search]));

  return (
    <Stack>
      <Narrow filter={filter} set={set} all={all} />
      {!global && folder ? (
        <Button variant="quiet" label={'Volver · ' + folder} onPress={() => select('')} />
      ) : null}
      {showFolders &&
        folders.map((f) => <Row key={f} icon="folder" label={f} onPress={() => select(f)} />)}
      <MoveFiles items={shown} go={select} />
      {page.controls}
      {filter.kind === 'Fotos' ? (
        <PhotoGrid items={page.items} all={all} selected={selected} inspect={inspect} />
      ) : (
        page.items.map((item) => (
          <Tile
            key={item.file.uri}
            item={item}
            selected={selected === item.file.uri}
            open={() => inspect(item.file.uri)}
          />
        ))
      )}
      {empty && !shown.length && <AppText tone="muted">Sin archivos en esta vista.</AppText>}
    </Stack>
  );
}
function Citation({ prompt, dates }: Indexed['cited'][number]) {
  const [open, show] = useState(false);
  const page = usePage(dates, prompt, true);
  return (
    <>
      <Button
        variant="quiet"
        label={
          'Dosp · ' +
          prompt +
          ' · ' +
          (dates.length === 1 ? '1 consulta' : dates.length + ' consultas')
        }
        expanded={open}
        onPress={() => show(!open)}
      />
      {open && (
        <>
          {page.controls}
          {page.items.map((d, i) => (
            <AppText key={d + i} tone="muted">
              {new Date(d).toLocaleString('es-MX')}
            </AppText>
          ))}
        </>
      )}
    </>
  );
}
export function FileInfo({ item, close }: { item: Indexed; close: () => void }) {
  const { file, report, task, owners, cited } = item;
  const { state, project, openRecord } = useWorkspace();
  const older = report ? undefined : previous(project, file);
  return (
    <Stack>
      {older && (
        <AppText variant="label">
          Actual · v{file.version ?? 1} ·{' '}
          {file.added && new Date(file.added).toLocaleString('es-MX')}
        </AppText>
      )}
      <AttachmentView file={file} />
      <AppText>{[task?.title, ...new Set(owners)].filter(Boolean).join(' · ')}</AppText>
      <AppText tone="muted">
        Copia local · Los cambios de la ficha conservan el archivo original.
      </AppText>
      {report && (
        <Button
          label="Ver registro"
          variant="secondary"
          onPress={() => {
            close();
            openRecord(report.reportId ?? report.date);
          }}
        />
      )}
      {cited.map(({ prompt, dates }) => (
        <Citation key={prompt} prompt={prompt} dates={dates} />
      ))}
      {older && <Comparison file={file} older={older} />}
      {state.actor === undefined && (
        <>
          <Folder file={file} close={close} />
          <Edit file={file} close={close} />
        </>
      )}
      {file.filing?.map((e) => (
        <Stack key={e.date}>
          <AppText variant="small" tone="muted">
            {new Date(e.date).toLocaleString('es-MX')} · {e.folder || 'General'}
          </AppText>
          <AppText>{[e.title, e.tags, e.note].filter(Boolean).join(' · ')}</AppText>
        </Stack>
      ))}
    </Stack>
  );
}
function Comparison({ file, older }: { file: Attachment; older: Attachment }) {
  const [show, toggle] = useState(false);
  return (
    <>
      <Button
        variant="quiet"
        label={show ? 'Cerrar comparación' : 'Comparar con v' + (older.version ?? 1)}
        onPress={() => toggle(!show)}
      />
      {show && <Difference file={file} older={older} />}
    </>
  );
}
function Difference({ file, older }: { file: Attachment; older: Attachment }) {
  const [status, set] = useState('Comparando archivos…');
  useEffect(() => {
    let active = true;
    Promise.all([originalBytes(file.uri), originalBytes(older.uri)])
      .then(([a, b]) => {
        if (active) set(compareBytes(a, b));
      })
      .catch(() => {
        if (active) set('No se pudieron leer ambas versiones.');
      });
    return () => {
      active = false;
    };
  }, [file.uri, older.uri]);
  return (
    <Stack>
      <AppText accessibilityLiveRegion="polite" variant="heading">
        {status}
      </AppText>
      {file.image && (
        <Image
          source={{ uri: file.uri }}
          accessibilityLabel={'Actual · ' + file.name}
          resizeMode="contain"
          style={{ width: '100%', height: 176 }}
        />
      )}
      <AppText variant="label">
        Anterior · v{older.version ?? 1} ·{' '}
        {older.added && new Date(older.added).toLocaleString('es-MX')}
      </AppText>
      {older.image ? (
        <Image
          source={{ uri: older.uri }}
          accessibilityLabel={'Anterior · ' + older.name}
          resizeMode="contain"
          style={{ width: '100%', height: 176 }}
        />
      ) : (
        <Document file={older} />
      )}
    </Stack>
  );
}
function Edit({ file, close }: { file: Attachment; close: () => void }) {
  const { commit } = useWorkspace();
  const info = file.filing?.[0];
  const [title, name] = useState(info?.title ?? file.name);
  const [tags, tag] = useState(info?.tags ?? '');
  const [note, write] = useState(info?.note ?? '');
  const [open, show] = useState(false);
  function save() {
    if (
      commit((s) =>
        fileChange(s, file.uri, file.folder ?? '', {
          title: title.trim(),
          tags: tags.trim(),
          note: note.trim(),
        }),
      )
    )
      close();
  }
  if (!open) return <Button label="Organizar" variant="secondary" onPress={() => show(true)} />;
  return (
    <Stack>
      <Input label="Nombre visible" value={title} onChangeText={name} />
      <Input label="Etiquetas" value={tags} onChangeText={tag} />
      <Input label="Anotación" multiline value={note} onChangeText={write} />
      <Button disabled={!title.trim()} label="Guardar ficha" onPress={save} />
    </Stack>
  );
}
function AttachmentView({ file }: { file: Attachment }) {
  if (!file.image) return <Document file={file} />;
  return (
    <Stack>
      <AppText variant="heading">{file.name}</AppText>
      <Image
        accessibilityLabel={file.name}
        resizeMode="contain"
        style={{ height: 248, width: '100%' }}
        source={{ uri: file.uri }}
      />
    </Stack>
  );
}
