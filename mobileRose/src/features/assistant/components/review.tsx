import { useState } from 'react';
import { Share, View } from 'react-native';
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
      <Input
        label="Propuesta"
        value={entry.body}
        placeholder={entry.kind === 'fecha' ? 'AAAA-MM-DD' : 'Escribe los detalles'}
        multiline={entry.kind !== 'fecha'}
        maxLength={8000}
        onChangeText={(body) => patch({ body })}
      />
      {entry.kind === 'fecha' && (
        <AppText tone="muted">Fecha anterior: {entry.original || 'sin fecha'} · AAAA-MM-DD</AppText>
      )}
      {entry.kind === 'aviso' && (
        <>
          <Input
            label="Hora local"
            placeholder="HH:MM · opcional"
            value={entry.time ?? ''}
            maxLength={5}
            onChangeText={(time) => patch({ time })}
          />
          <Input
            label="Fecha del aviso"
            value={entry.date}
            onChangeText={(date) => patch({ date })}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {[0, 1, 7].map((interval, i) => (
              <Button
                key={interval}
                label={['Una vez', 'Diario', 'Semanal'][i]!}
                variant={entry.interval === interval ? 'primary' : 'quiet'}
                onPress={() => patch({ interval })}
              />
            ))}
          </View>
          <AppText variant="small" tone="muted">
            Aparecerá en Inicio al abrir la obra. No genera notificaciones externas.
          </AppText>
        </>
      )}
    </Stack>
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
  const pause = () => (review ? ('paused' as const) : ('review' as const));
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
          label="Confirmar"
          disabled={!entry.body.trim()}
          onPress={() => apply('confirmed')}
        />
      )}
      {['review', 'paused'].includes(entry.status) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Button
            label={review ? 'Pausar' : 'Retomar'}
            variant="quiet"
            onPress={() => apply(pause())}
          />
          <Button label="Cancelar" variant="quiet" onPress={() => apply('canceled')} />
        </View>
      )}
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
      {active && <Button label="Deshacer" variant="secondary" onPress={() => apply('undone')} />}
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
        <AppText variant="heading" accessibilityLiveRegion="polite">
          {labels[entry.status]}
        </AppText>
        {entry.kind === 'equipo' && (
          <AppText>
            Registro local sin envío ni acceso remoto. Incluye organización y persona.
          </AppText>
        )}
        {entry.status === 'review' ? (
          <Editor entry={entry} index={index} />
        ) : (
          <AppText>{entry.body}</AppText>
        )}
        {entry.kind === 'aviso' && (
          <AppText>
            Próximo aviso · {entry.date} {entry.time}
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
  const log = entries(project);
  if (!log.length) return null;
  return (
    <Stack>
      <AppText variant="heading">Historial · {log.length}</AppText>
      {[...log]
        .reverse()
        .slice(0, expanded ? undefined : 4)
        .map((item, i) => (
          <Button
            key={item.created}
            variant="secondary"
            label={
              kinds[item.kind] +
              ' · ' +
              labels[item.status] +
              ' · ' +
              (item.prompt || item.body || project.tasks[item.task]!.title).slice(0, 46)
            }
            onPress={() => select(log.length - 1 - i)}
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
