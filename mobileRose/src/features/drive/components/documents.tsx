import { usePage } from '@/shared/ui/pages';
import { Image } from 'react-native';
import { useMemo, useState } from 'react';
import { Row, Choices } from '@/shared/ui/section';
import { Sheet, DayPicker } from '@/shared/ui/picker';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { useWorkspace } from '@/shared/workspace/provider';
import {
  allFilters,
  indexFiles,
  matches,
  previous,
  fileChange,
  type Indexed,
} from '@/shared/workspace/library';
import type { Attachment } from '@/shared/workspace/model';
import { Folder } from './control';
import { Document } from '@/shared/ui/document';

type Filters = typeof allFilters;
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
        options={['Todo', 'Fotos', 'PDF']}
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
          <AppText variant="label">Responsable o autor</AppText>
          {owners.map((owner) => (
            <Row
              key={owner}
              label={owner}
              selected={filter.owner === owner}
              onPress={() => set({ ...filter, owner: filter.owner === owner ? '' : owner })}
            />
          ))}
          <AppText variant="label">Actividad</AppText>
          {tasks.map((activity) => (
            <Row
              key={activity}
              label={activity}
              selected={filter.activity === activity}
              onPress={() =>
                set({ ...filter, activity: filter.activity === activity ? '' : activity })
              }
            />
          ))}
          <Button label="Restablecer" variant="quiet" onPress={() => set(allFilters)} />
        </Sheet>
      )}
    </>
  );
}
function fileTitle({ file, task }: Indexed) {
  const camera = file.image && /^[a-f0-9-]{36}\.jpe?g$/i.test(file.name);
  return file.filing?.[0]?.title || (camera && task ? 'Foto de ' + task.title : file.name);
}
function Tile({ item, open }: { item: Indexed; open: () => void }) {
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
export function Documents({
  search,
  folder,
  select,
}: {
  search: string;
  folder: string;
  select: (v: string) => void;
}) {
  const { project } = useWorkspace();
  const [selected, inspect] = useState('');
  const [filter, set] = useState(allFilters);
  const all = useMemo(() => indexFiles(project), [project]);
  const active = selected ? all.find((i) => i.file.uri === selected) : undefined;
  const folders = useMemo(
    () => [...new Set(all.map((i) => i.file.folder).filter((f): f is string => !!f))],
    [all],
  );
  const global = !!search || filter !== allFilters;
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
  const close = () => inspect('');
  return (
    <Stack>
      <Narrow filter={filter} set={set} all={all} />
      {!global && folder ? (
        <Button variant="quiet" label={'Volver · ' + folder} onPress={() => select('')} />
      ) : null}
      {!global &&
        !folder &&
        folders.map((f) => <Row key={f} icon="folder" label={f} onPress={() => select(f)} />)}
      {page.controls}
      {page.items.map((item) => (
        <Tile key={item.file.uri} item={item} open={() => inspect(item.file.uri)} />
      ))}
      {!shown.length && <AppText tone="muted">Sin archivos en esta vista.</AppText>}
      {active && (
        <Sheet title="Documento" close={close}>
          <FileInfo item={active} close={close} />
        </Sheet>
      )}
    </Stack>
  );
}
function FileInfo({ item, close }: { item: Indexed; close: () => void }) {
  const { file, report, task, owners, cited } = item;
  const { state, project, openRecord } = useWorkspace();
  const older = report ? undefined : previous(project, file);
  return (
    <Stack>
      <Document file={file} />
      <AppText>{[task?.title, ...owners].filter(Boolean).join(' · ')}</AppText>
      <AppText tone="muted">
        Copia local · {file.image ? 'Vista previa' : 'Visor del dispositivo'}. No se interpreta ni
        se modifica el original.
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
      {cited.map((prompt, i) => (
        <AppText key={i}>Dosp · {prompt}</AppText>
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
      {show &&
        [file, older].map((f) => (
          <Stack key={f.uri}>
            <AppText>
              v{f.version ?? 1} · {f.added && new Date(f.added).toLocaleString('es-MX')}
            </AppText>
            {f.image ? (
              <Image
                source={{ uri: f.uri }}
                accessibilityLabel={f.name}
                resizeMode="contain"
                style={{ width: '100%', height: 176 }}
              />
            ) : (
              <Document file={f} />
            )}
          </Stack>
        ))}
    </>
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
