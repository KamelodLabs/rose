import { DayPicker, Sheet } from '@/shared/ui/picker';
import { TimePicker } from '@/shared/ui/time-picker';
import { Choices, dateLabel, Row } from '@/shared/ui/section';
import { Badge } from '@/shared/ui/badge';
import { useState } from 'react';
import { Share } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/shared/workspace/provider';
import { entries, kinds, transition, type Entry } from '@/shared/workspace/agent';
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
function Editor({ entry, index }: Item) {
  const { commit } = useWorkspace();
  const patch = (data: Partial<Entry>) => commit((s) => transition(s, index, 'review', data));
  return (
    <Stack>
      {entry.kind === 'fecha' ? (
        <>
          <AppText tone="muted">Fecha anterior: {dateLabel(entry.original)}</AppText>
          <DayPicker label="Nueva fecha" value={entry.body} onChange={(body) => patch({ body })} />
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
          <TimePicker value={entry.time ?? ''} onChange={(time) => patch({ time })} />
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
function Controls({ entry, index }: Item) {
  const { commit } = useWorkspace();
  const [error, setError] = useState('');

  function apply(status: Entry['status']) {
    const ok = commit((s) => transition(s, index, status));
    setError(ok ? '' : 'Revisa el contenido, la fecha y los cambios recientes en el plan.');
  }
  const review = entry.status === 'review';

  const caption = () =>
    entry.kind === 'equipo' ? 'Aceptar invitación local' : 'Marcar como hecho';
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
          disabled={!entry.body.trim()}
          onPress={() => apply('confirmed')}
        />
      )}
      {entry.status === 'paused' && <Button label="Retomar" onPress={() => apply('review')} />}
      {active && ['meta', 'aviso', 'equipo'].includes(entry.kind) && (
        <Button label={caption()} onPress={() => apply('done')} />
      )}
      {active && entry.kind === 'informe' && (
        <Button
          label="Compartir informe"
          onPress={() =>
            Share.share({ message: entry.body }).catch(() => setError('No se pudo compartir.'))
          }
        />
      )}
      <Options key={entry.status} entry={entry} apply={apply} />
    </Stack>
  );
}

export function Review({ entry, index }: Item) {
  const { project } = useWorkspace();
  const router = useRouter();
  const source = entry.kind === 'informe' || entry.kind === 'control';
  return (
    <Card>
      <Stack>
        <AppText variant="label" tone="muted">
          {kinds[entry.kind]} · {project.tasks[entry.task]?.title}
        </AppText>
        <Badge>{labels[entry.status]}</Badge>
        {entry.kind === 'equipo' && (
          <AppText>Solo en este dispositivo. No se envía una invitación externa.</AppText>
        )}
        {entry.status === 'review' ? (
          <Editor entry={entry} index={index} />
        ) : (
          <AppText>{entry.kind === 'fecha' ? dateLabel(entry.body) : entry.body}</AppText>
        )}
        {entry.kind === 'aviso' && entry.status === 'confirmed' && (
          <AppText>
            Próximo aviso · {dateLabel(entry.date)} {entry.time}
          </AppText>
        )}
        <Controls entry={entry} index={index} />
        <Button
          variant="quiet"
          label={source ? 'Abrir bitácora' : 'Ver plan de obra'}
          onPress={() => router.push(source ? '/drive' : '/programa')}
        />
      </Stack>
    </Card>
  );
}

export function History({ select }: { select: (index: number) => void }) {
  const { project } = useWorkspace();
  const [expanded, setExpanded] = useState(false);
  const [query, search] = useState('');
  const term = query.trim().toLocaleLowerCase();
  const log = entries(project)
    .map((item, index) => ({ item, index }))
    .filter(({ item }) =>
      [
        project.tasks[item.task]!.title,
        item.prompt,
        item.body,
        kinds[item.kind],
        labels[item.status],
      ]
        .join(' ')
        .toLocaleLowerCase()
        .includes(term),
    );

  return (
    <Stack>
      <Input
        label="Buscar en el historial"
        value={query}
        onChangeText={search}
        placeholder="Tarea, mensaje o estado"
      />
      <AppText variant="label" tone="muted">
        {log.length ? 'Resultados · ' + log.length : 'Sin coincidencias'}
      </AppText>
      {[...log]
        .reverse()
        .slice(0, expanded ? undefined : 4)
        .map(({ item, index }) => (
          <Row
            key={item.created}
            label={
              kinds[item.kind] +
              ' · ' +
              (item.prompt || item.body || project.tasks[item.task]!.title).slice(0, 80)
            }
            detail={[
              project.tasks[item.task]!.title,
              kinds[item.kind],
              labels[item.status],
              dateLabel(item.created),
            ].join(' · ')}
            onPress={() => select(index)}
          />
        ))}
      {log.length > 4 && (
        <Button
          variant="quiet"
          label={expanded ? 'Ver menos' : 'Ver todo'}
          onPress={() => setExpanded(!expanded)}
        />
      )}
    </Stack>
  );
}
