import { Pressable, View } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { useState } from 'react';
import {
  compareRanges,
  displacement,
  reasons,
  type RangeRow,
  type Version,
} from '@rose/plan-review';
import { useWorkspace } from '@/shared/workspace/provider';
import { start } from '@/shared/workspace/planning';
import { today } from '@/shared/workspace/agent';
import { update, type Task } from '@/shared/workspace/model';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/picker';
import { Row, dateLabel } from '@/shared/ui/section';
import { Stack } from '@/shared/ui/screen';
import { usePage } from '@/shared/ui/pages';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';

function current(t: Task) {
  return {
    id: t.activityId ?? t.title,
    title: t.title,
    due: t.due,
    from: start(t),
    milestone: !!t.milestone,
    duration: t.milestone ? 0 : (t.duration ?? 1),
  };
}
export function riskLabels(t: Task) {
  return reasons({ ...t, id: t.activityId ?? t.title }, today(), 'all');
}
function span(r?: RangeRow) {
  if (!r) return 'No incluida';
  if (r.duration === undefined) return dateLabel(r.due) + ' · Solo fin';
  const begin = r.from && r.from !== r.due ? dateLabel(r.from) + ' – ' : '';
  return begin + dateLabel(r.due) + (r.milestone ? ' · Hito' : ' · ' + r.duration + ' d');
}
function changes(reference: Version | undefined, target: Version | undefined, rows: RangeRow[]) {
  return compareRanges(reference?.dates ?? rows, target?.dates ?? rows).filter((r) => r.changed);
}
function RangeChange({
  item,
  inspect,
  enabled,
}: {
  item: ReturnType<typeof changes>[number];
  inspect: (id: string) => void;
  enabled: boolean;
}) {
  const { colors } = useTheme();
  const pair = [item.before, item.after];
  const stamps = pair.flatMap((r) =>
    r?.due ? [Date.parse(r.from || r.due), Date.parse(r.due)] : [],
  );
  const from = Math.min(...stamps);
  const day = 86400000;
  const width = Math.max(...stamps) - from + day;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!enabled}
      onPress={() => inspect(item.id)}
      style={({ pressed }) => ({
        gap: 10,
        padding: 12,
        borderRadius: 12,
        borderColor: colors.line,
        borderWidth: 1,
        backgroundColor: pressed ? colors.context : colors.canvas,
      })}
    >
      <AppText variant="heading">
        {item.label} · {displacement(item.delta)}
      </AppText>
      {pair.map((r, i) => (
        <View key={i} style={{ gap: 5 }}>
          <AppText tone={i ? 'primary' : 'muted'}>
            {i ? 'B' : 'A'} · {span(r)}
          </AppText>
          {!!r?.due && (
            <View style={{ height: 7, borderRadius: 3, backgroundColor: colors.context }}>
              <View
                style={{
                  height: 7,
                  borderRadius: 3,
                  minWidth: 2,
                  backgroundColor: i ? colors.focus : colors.muted,
                  marginLeft: (((Date.parse(r.from || r.due) - from) / width) * 100 +
                    '%') as `${number}%`,
                  width: (((Date.parse(r.due) - Date.parse(r.from || r.due) + day) / width) * 100 +
                    '%') as `${number}%`,
                }}
              />
            </View>
          )}
        </View>
      ))}
      <AppText tone="muted">
        {enabled ? 'Ver actividad vigente →' : 'Ya no está en el programa'}
      </AppText>
    </Pressable>
  );
}
function initialVersion(list: Version[]) {
  return list[0]?.name ?? '';
}
function Versions({ list, open }: { list: Version[]; open: () => void }) {
  const { project, commit } = useWorkspace();
  const [a, first] = useState('');
  const [b, second] = useState(initialVersion(list));
  const [picker, choose] = useState('');
  const [name, set] = useState('');
  const [saving, show] = useState(false);
  const reference = list.find((v) => v.name === a);
  const target = list.find((v) => v.name === b);
  const rows = project.tasks.map(current);
  const diff = changes(reference, target, rows);
  const page = usePage(diff, JSON.stringify([a, b]));
  function save() {
    const version = { name: name.trim(), dates: rows, created: new Date().toISOString() };
    commit((s) => update(s, { planning: { ...project.planning, scenarios: [version, ...list] } }));
    second(version.name);
    set('');
    show(false);
  }
  function inspect(id: string) {
    const selected = rows.findIndex((r) => r.id === id);
    if (selected < 0) return;
    commit((s) => update(s, { selected }));
    open();
  }
  if (picker)
    return (
      <Stack>
        <AppText variant="heading">{picker}</AppText>
        {picker === 'Referencia' && (
          <Row
            label="Programa vigente"
            onPress={() => {
              first('');
              choose('');
            }}
          />
        )}
        {list.map((v) => (
          <Row
            key={v.name}
            label={v.name}
            detail={dateLabel(v.created)}
            onPress={() => {
              if (picker === 'Referencia') first(v.name);
              else second(v.name);
              choose('');
            }}
          />
        ))}
        <Button label="Cancelar" variant="quiet" onPress={() => choose('')} />
      </Stack>
    );
  return (
    <Stack>
      <AppText tone="muted">
        Puedes comparar y guardar fechas sin modificar el programa ni la agenda. Aplica los cambios
        desde la web.
      </AppText>
      {saving ? (
        <Stack>
          <Input
            label="Nombre de la versión"
            value={name}
            onChangeText={set}
            maxLength={100}
            placeholder="Ej. Cierre de semana"
          />
          <Button
            label="Guardar versión"
            disabled={
              !name.trim() || list.some((v) => v.name.toLowerCase() === name.trim().toLowerCase())
            }
            onPress={save}
          />
          <Button variant="quiet" label="Cancelar" onPress={() => show(false)} />
        </Stack>
      ) : (
        <Button variant="secondary" label="Guardar programa vigente" onPress={() => show(true)} />
      )}
      {!!target && (
        <>
          <Row
            label="A · Referencia"
            detail={reference?.name ?? 'Programa vigente'}
            onPress={() => choose('Referencia')}
          />
          <Row
            label="B · Comparar con"
            detail={target.name}
            onPress={() => choose('Comparar con')}
          />
          <AppText variant="heading">{diff.length} con cambios</AppText>
          {page.controls}
          {page.items.map((r) => (
            <RangeChange
              key={r.id}
              item={r}
              inspect={inspect}
              enabled={rows.some((t) => t.id === r.id)}
            />
          ))}
        </>
      )}
    </Stack>
  );
}
export function ReviewOptions({ open }: { open: () => void }) {
  const { state, project } = useWorkspace();
  const [shown, show] = useState(false);
  return (
    <Stack>
      <AppText tone="muted">
        Dosp · Bloqueos, vencimientos, retrasos frente a la línea base y actividades sin fecha o
        responsable.
      </AppText>
      {state.actor === undefined && (
        <Button label="Versiones del programa" variant="secondary" onPress={() => show(true)} />
      )}
      {shown && state.actor === undefined && (
        <Sheet title="Versiones del programa" close={() => show(false)}>
          <Versions
            list={project.planning?.scenarios ?? []}
            open={() => {
              show(false);
              open();
            }}
          />
        </Sheet>
      )}
    </Stack>
  );
}
