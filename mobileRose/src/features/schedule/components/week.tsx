import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { dateLabel } from '@/shared/ui/section';
import { today, nextDate } from '@/shared/workspace/agent';
import { start } from '@/shared/workspace/planning';
import type { Task } from '@/shared/workspace/model';

function monday(day: string) {
  return nextDate(day, -((new Date(day).getUTCDay() + 6) % 7));
}
export function useWeek() {
  const [first, set] = useState(() => monday(today()));
  return { days: Array.from({ length: 7 }, (_, i) => nextDate(first, i)), set };
}
type Week = ReturnType<typeof useWeek>;
export function WeekHeader({ week }: { week: Week }) {
  const { days, set } = week;
  const { colors } = useTheme();
  return (
    <View
      style={{
        gap: 6,
        backgroundColor: colors.canvas,
        paddingBottom: 6,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
        }}
      >
        <Button
          variant="quiet"
          label="Semana anterior"
          onPress={() => set(nextDate(days[0]!, -7))}
        />
        <Button variant="secondary" label="Hoy" onPress={() => set(monday(today()))} />
        <Button
          variant="quiet"
          label="Semana siguiente"
          onPress={() => set(nextDate(days[0]!, 7))}
        />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
        <AppText variant="label" style={{ flex: 1 }}>
          {dateLabel(days[0]!)} – {dateLabel(days[6]!)}
        </AppText>
        <View style={{ width: '54%', flexDirection: 'row' }}>
          {days.map((day, i) => (
            <AppText
              key={day}
              variant="label"
              tone={day === today() ? 'accent' : 'muted'}
              style={{ flex: 1, textAlign: 'center' }}
            >
              {'LMXJVSD'[i]}
              {'\n'}
              {day.slice(-2)}
            </AppText>
          ))}
        </View>
      </View>
    </View>
  );
}
function bounds(task: Task) {
  try {
    return start(task);
  } catch {
    return task.due;
  }
}
function rowLabel(task: Task, detail: string, from: string) {
  return [
    task.title,
    detail,
    from && 'Inicio ' + dateLabel(from),
    task.blocked && 'Bloqueada',
    task.done && 'Terminada',
  ]
    .filter(Boolean)
    .join(', ');
}
export function WeekRow({
  task,
  week,
  selected,
  open,
}: {
  task: Task;
  week: Week;
  selected: boolean;
  open: () => void;
}) {
  const { colors } = useTheme();
  const { days } = week;
  const from = bounds(task);
  const off = task.due && (task.due < days[0]! || from > days[6]!);
  const detail = [task.owner, task.due ? dateLabel(task.due) : 'Sin fecha']
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={rowLabel(task, detail, from)}
      onPress={() => {
        if (off) week.set(monday(task.due));
        open();
      }}
      style={({ pressed }) => ({
        minHeight: 60,
        flexDirection: 'row',
        paddingHorizontal: 8,
        alignItems: 'center',
        backgroundColor: selected || pressed ? colors.context : colors.canvas,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      })}
    >
      <View style={{ flex: 1, paddingVertical: 8, paddingRight: 6 }}>
        <AppText variant="heading">{task.title}</AppText>
        <AppText variant="small" tone={task.blocked ? 'danger' : 'muted'}>
          {task.blocked ? 'Bloqueada · ' : task.done ? 'Terminada · ' : ''}
          {detail}
        </AppText>
      </View>
      <View style={{ width: '54%', flexDirection: 'row', alignSelf: 'stretch' }}>
        {off ? (
          <AppText variant="small" tone="primary" style={{ alignSelf: 'center' }}>
            {task.due < days[0]! ? '← Ver semana de entrega' : 'Ver semana de entrega →'}
          </AppText>
        ) : (
          days.map((day) => <Day key={day} day={day} from={from} task={task} />)
        )}
      </View>
    </Pressable>
  );
}
function Day({ day, from, task }: { day: string; from: string; task: Task }) {
  const { colors } = useTheme();
  const left = day === from ? 5 : 0;
  const right = day === task.due ? 5 : 0;
  const active = day >= from && day <= task.due;
  const color = task.blocked ? colors.danger : task.done ? colors.muted : colors.focus;
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        borderLeftWidth: 1,
        borderLeftColor: day === today() ? colors.focus : colors.line,
      }}
    >
      {active && (
        <View
          style={{
            height: 14,
            backgroundColor: color,
            borderTopLeftRadius: left,
            borderBottomLeftRadius: left,
            borderTopRightRadius: right,
            borderBottomRightRadius: right,
          }}
        />
      )}
      {task.baseline === day && (
        <View style={{ marginTop: 4, height: 3, backgroundColor: colors.muted }} />
      )}
    </View>
  );
}
