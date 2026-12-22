import { Assignment } from './assignment';
import { zones, zoneName } from '@/shared/workspace/zones';
import { usePage } from '@/shared/ui/pages';
import { previewDate } from '@/shared/workspace/date-proposal';
import { DayPicker, Sheet } from '@/shared/ui/picker';
import { TimePicker } from '@/shared/ui/time-picker';
import { Choices, dateLabel, Row } from '@/shared/ui/section';
import { Badge } from '@/shared/ui/badge';
import { useState } from 'react';
import { Share } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/shared/workspace/provider';
import { conversationLog } from '@/shared/workspace/model';
import {
  changeMemory,
  kinds,
  toggleReminder,
  transition,
  type Entry,
} from '@/shared/workspace/agent';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Card } from '@/shared/ui/card';
import { Stack } from '@/shared/ui/screen';
import { Input } from '@/shared/ui/input';

const labels = {
  review: 'En revisión',
  paused: 'En pausa',
  confirmed: 'Confirmado',
  undone: 'Deshecho',
  canceled: 'Cancelado',
  done: 'Completado',
};
type Item = { entry: Entry; index: number };
type Preview = ReturnType<typeof previewDate>;
type ReviewItem = Item & { preview?: Preview };
function Impact({ entry, preview }: { entry: Entry; preview: Preview }) {
  const [expanded, set] = useState(false);
  const { result, reason } = preview;
  if (!result)
    return (
      <AppText tone="danger" accessibilityRole="alert">
        {entry.original === entry.body ? 'Elige una fecha diferente.' : reason}
      </AppText>
    );
  return (
    <Stack>
      <AppText variant="heading">
        {result.changes.length === 1
          ? 'Una actividad cambia de fecha'
          : result.changes.length + ' actividades cambian de fecha'}
      </AppText>
      {result.changes.slice(0, expanded ? undefined : 4).map((c) => (
        <Stack key={c.id}>
          <AppText variant="heading">{c.title}</AppText>
          <AppText>
            {c.before ? dateLabel(c.before) : 'Sin fecha'} → {dateLabel(c.after)}
          </AppText>
        </Stack>
      ))}
      {result.changes.length > 4 && (
        <Button
          label={expanded ? 'Ver menos' : 'Ver todas'}
          variant="quiet"
          onPress={() => set(!expanded)}
        />
      )}
    </Stack>
  );
}
function ZonePicker({ value, choose }: { value?: string; choose: (zone?: string) => void }) {
  const [open, set] = useState(false);
  return (
    <>
      <Row label="Zona horaria" detail={zoneName(value)} onPress={() => set(true)} />
      {open && (
        <Sheet title="Zona horaria" close={() => set(false)}>
          {['', ...zones].map((z) => (
            <Row
              key={z}
              label={zoneName(z)!}
              selected={z === (value ?? '')}
              onPress={() => {
                choose(z || undefined);
                set(false);
              }}
            />
          ))}
        </Sheet>
      )}
    </>
  );
}
function Editor({ entry, index, preview }: ReviewItem) {
  const { commit } = useWorkspace();
  const patch = (data: Partial<Entry>) => commit((s) => transition(s, index, 'review', data));
  return (
    <Stack>
      {entry.kind === 'fecha' ? (
        <>
          <AppText tone="muted">Fecha anterior: {dateLabel(entry.original)}</AppText>
          <DayPicker label="Nueva fecha" value={entry.body} onChange={(body) => patch({ body })} />
          {preview && <Impact entry={entry} preview={preview} />}
        </>
      ) : (
        <Input
          label={entry.kind === 'equipo' ? 'Nombre de la persona' : 'Propuesta'}
          value={entry.body}
          placeholder="Escribe los detalles"
          multiline={entry.kind !== 'equipo'}
          maxLength={8000}
          onChangeText={(body) => patch({ body })}
        />
      )}
      {entry.kind === 'aviso' && (
        <>
          <DayPicker
            label="Fecha del aviso"
            value={entry.date}
            onChange={(date) => patch({ date })}
          />
          <ZonePicker value={entry.timeZone} choose={(timeZone) => patch({ timeZone })} />
          <TimePicker
            label={entry.timeZone ? 'Hora de ' + zoneName(entry.timeZone) : undefined}
            value={entry.time ?? ''}
            onChange={(time) => patch({ time })}
          />
          <Choices
            options={['Una vez', 'Diario', 'Semanal']}
            value={entry.interval === 1 ? 'Diario' : entry.interval === 7 ? 'Semanal' : 'Una vez'}
            select={(v) => patch({ interval: v === 'Diario' ? 1 : v === 'Semanal' ? 7 : 0 })}
          />
          <AppText variant="small" tone="muted">
            Visible en Inicio, sin notificaciones externas.
          </AppText>
        </>
      )}
    </Stack>
  );
}

function Options({ entry, apply }: { entry: Entry; apply: (status: Entry['status']) => void }) {
  const [options, show] = useState(false);
  const active = entry.status === 'confirmed';
  const review = entry.status === 'review';
  return (
    <>
      {['review', 'confirmed', 'paused'].includes(entry.status) && (
        <Button variant="quiet" label="Opciones de propuesta" onPress={() => show(true)} />
      )}
      {options && (
        <Sheet title={kinds[entry.kind]} close={() => show(false)}>
          {review && <Row label="Pausar" onPress={() => apply('paused')} />}
          {active ? (
            <Row label="Deshacer" onPress={() => apply('undone')} />
          ) : (
            <Row label="Cancelar" onPress={() => apply('canceled')} />
          )}
        </Sheet>
      )}
    </>
  );
}
function ReminderActions({ entry, done }: { entry: Entry; done: () => void }) {
  const { commit } = useWorkspace();
  const caption = () =>
    entry.kind === 'equipo' ? 'Aceptar invitación local' : 'Marcar como hecho';
  return (
    <>
      {entry.kind === 'aviso' && <Assignment entry={entry} />}
      {entry.kind === 'aviso' && (
        <Button
          variant="quiet"
          label={entry.suspended ? 'Reactivar aviso' : 'Pausar aviso'}
          onPress={() => commit((s) => toggleReminder(s, entry))}
        />
      )}
      {!entry.suspended && ['meta', 'aviso', 'equipo'].includes(entry.kind) && (
        <Button label={caption()} onPress={done} />
      )}
    </>
  );
}
function Controls({ entry, index, preview }: ReviewItem) {
  const { commit } = useWorkspace();
  const [error, setError] = useState('');

  function apply(status: Entry['status']) {
    const ok = commit((s) => transition(s, index, status));
    setError(ok ? '' : 'Revisa el contenido, la fecha y los cambios recientes en el plan.');
  }
  const review = entry.status === 'review';

  const active = entry.status === 'confirmed';
  return (
    <Stack>
      {!!error && (
        <AppText accessibilityRole="alert" tone="danger">
          {error}
        </AppText>
      )}
      {review && (
        <Button
          label={entry.kind === 'aviso' ? 'Crear recordatorio' : 'Confirmar'}
          disabled={preview ? !preview.result : !entry.body.trim()}
          onPress={() => apply('confirmed')}
        />
      )}
      {entry.status === 'paused' && <Button label="Retomar" onPress={() => apply('review')} />}
      {active && <ReminderActions entry={entry} done={() => apply('done')} />}
      {active && entry.kind === 'informe' && (
        <Button
          label="Compartir informe"
          onPress={() =>
            Share.share({ message: entry.body }).catch(() => setError('No se pudo compartir.'))
          }
        />
      )}
      {!entry.suspended && <Options key={entry.status} entry={entry} apply={apply} />}
    </Stack>
  );
}

function Completed({ entry }: { entry: Entry }) {
  const { project } = useWorkspace();
  const [all, show] = useState(false);
  if (entry.kind !== 'fecha') return <AppText>{entry.body}</AppText>;
  const restored = entry.status === 'undone';
  const changes = entry.dateChanges ?? [];
  if (!changes.length)
    return <AppText>{dateLabel(restored ? entry.original : entry.body)}</AppText>;
  const titles = new Map(project.tasks.map((t) => [t.activityId ?? t.title, t.title]));
  return (
    <Stack>
      <AppText variant="heading">{restored ? 'Fechas restauradas' : 'Fechas confirmadas'}</AppText>
      {changes.slice(0, all ? undefined : 4).map((row) => {
        const due = restored ? row.before : row.after;
        return (
          <AppText key={row.id}>
            {titles.get(row.id) ?? 'Actividad retirada'} · {due ? dateLabel(due) : 'Sin fecha'}
          </AppText>
        );
      })}
      {changes.length > 4 && (
        <Button
          label={all ? 'Ver menos' : 'Ver todas'}
          variant="quiet"
          onPress={() => show(!all)}
        />
      )}
    </Stack>
  );
}
function NoteActions({ entry, index }: Item) {
  const { commit } = useWorkspace();
  const [mode, set] = useState<'read' | 'edit' | 'delete'>('read');
  const [draft, edit] = useState(entry.body);
  function save(value: string | null) {
    commit((s) => changeMemory(s, entry, value));
    set('read');
  }
  if (mode === 'edit')
    return (
      <Stack>
        <Input label="Nota privada" value={draft} multiline maxLength={8000} onChangeText={edit} />
        <Button label="Guardar nota" disabled={!draft.trim()} onPress={() => save(draft)} />
        <Button label="Cancelar" variant="quiet" onPress={() => set('read')} />
      </Stack>
    );
  if (mode === 'delete')
    return (
      <Stack>
        <AppText>Se borrarán el texto y la petición original de este dispositivo.</AppText>
        <Button label="Confirmar borrado" onPress={() => save(null)} />
        <Button label="Cancelar" variant="quiet" onPress={() => set('read')} />
      </Stack>
    );
  return (
    <Stack>
      <AppText tone="muted">
        Solo en este dispositivo. Las notas confirmadas aparecen junto al resumen de la actividad.
      </AppText>
      {entry.status === 'confirmed' ? (
        <Button
          label="Editar nota"
          onPress={() => {
            edit(entry.body);
            set('edit');
          }}
        />
      ) : (
        <Controls entry={entry} index={index} />
      )}
      {(!!entry.prompt || entry.body !== 'Nota borrada') && (
        <Button label="Borrar nota" variant="quiet" onPress={() => set('delete')} />
      )}
    </Stack>
  );
}
function useDatePreview(entry: Entry) {
  const { project } = useWorkspace();
  return entry.kind === 'fecha' && entry.status === 'review'
    ? previewDate(project.tasks, entry)
    : undefined;
}
export function Review({ entry, index }: Item) {
  const { project } = useWorkspace();
  const router = useRouter();
  const preview = useDatePreview(entry);
  const source = ['informe', 'control'].includes(entry.kind);
  return (
    <Card>
      <Stack>
        <AppText variant="label" tone="muted">
          {kinds[entry.kind]} · {project.tasks[entry.task]?.title}
        </AppText>
        <Badge>{entry.suspended ? 'En pausa' : labels[entry.status]}</Badge>
        {entry.kind === 'equipo' && (
          <AppText>Solo en este dispositivo. No se envía una invitación externa.</AppText>
        )}
        {entry.status === 'review' ? (
          <Editor entry={entry} index={index} preview={preview} />
        ) : (
          <Completed entry={entry} />
        )}
        {entry.kind === 'aviso' && entry.status === 'confirmed' && (
          <AppText>
            {entry.suspended ? 'Fecha programada' : 'Próximo aviso'} · {dateLabel(entry.date)}{' '}
            {entry.time} · {zoneName(entry.timeZone)}
          </AppText>
        )}
        {entry.kind === 'memoria' ? (
          <NoteActions key={entry.created} entry={entry} index={index} />
        ) : (
          <Controls entry={entry} index={index} preview={preview} />
        )}
        <Button
          variant="quiet"
          label={source ? 'Abrir bitácora' : 'Ver plan de obra'}
          onPress={() => router.push(source ? '/drive' : '/programa')}
        />
      </Stack>
    </Card>
  );
}

export function History({
  select,
  current,
}: {
  select: (index: number) => void;
  current?: number;
}) {
  const { project } = useWorkspace();
  const [query, search] = useState('');
  const [scope, filter] = useState('Historial completo');
  const term = query.trim().toLocaleLowerCase();
  const history = conversationLog(project);
  const pending = history.filter(
    ({ item }) => item.status === 'paused' || item.status === 'review',
  );
  const sources = scope === 'Historial completo' ? history : pending;
  const log = sources.filter(({ item }) =>
    [
      project.tasks[item.task]!.title,
      item.prompt,
      item.body,
      kinds[item.kind],
      item.suspended ? 'En pausa' : labels[item.status],
    ]
      .join(' ')
      .toLocaleLowerCase()
      .includes(term),
  );

  const page = usePage(log.reverse(), scope + term);
  return (
    <Stack>
      <Choices
        options={['Historial completo', 'Pendientes · ' + pending.length]}
        value={scope === 'Historial completo' ? scope : 'Pendientes · ' + pending.length}
        select={filter}
      />
      <Input
        label="Buscar en el historial"
        value={query}
        onChangeText={search}
        placeholder="Tarea, mensaje o estado"
      />
      <AppText variant="label" tone="muted">
        {log.length ? 'Resultados · ' + log.length : 'Sin coincidencias'}
      </AppText>
      {page.controls}
      {page.items.map(({ item, index }) => (
        <Row
          key={item.created + ':' + index}
          selected={current === index}
          label={
            item.kind === 'fecha'
              ? 'Reprogramar · ' + project.tasks[item.task]!.title
              : kinds[item.kind] +
                ' · ' +
                (item.prompt || item.body || project.tasks[item.task]!.title).slice(0, 80)
          }
          detail={[
            project.tasks[item.task]!.title,
            kinds[item.kind],
            item.suspended ? 'En pausa' : labels[item.status],
            dateLabel(item.created),
          ].join(' · ')}
          onPress={() => select(index)}
        />
      ))}
    </Stack>
  );
}
