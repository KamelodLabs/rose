import { useState } from 'react';
import { View } from 'react-native';
import { validTime } from '@/shared/workspace/calendar';
import { Sheet } from './picker';
import { Row } from './section';
import { AppText } from './text';
import { Button } from './button';

function pad(value: number) {
  return String(value).padStart(2, '0');
}
function Dial({
  unit,
  value,
  change,
}: {
  unit: string;
  value: number;
  change: (n: number) => void;
}) {
  const max = unit === 'hora' ? 24 : 60;
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 12 }}>
      <Button label={'Sumar ' + unit} variant="quiet" onPress={() => change((value + 1) % max)} />
      <AppText accessibilityLiveRegion="polite" variant="metric" numeric>
        {pad(value)}
      </AppText>
      <Button
        label={'Restar ' + unit}
        variant="quiet"
        onPress={() => change((value - 1 + max) % max)}
      />
    </View>
  );
}
export function TimePicker({
  value,
  onChange,
  label = 'Hora local',
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, set] = useState(false);
  const [hour, h] = useState(9);
  const [minute, m] = useState(0);
  function start() {
    const time = value && validTime(value) ? value : '09:00';
    h(Number(time.slice(0, 2)));
    m(Number(time.slice(-2)));
    set(true);
  }
  function pick(v: string) {
    onChange(v);
    set(false);
  }
  return (
    <>
      <Row
        icon="clock"
        name={label}
        label={label}
        detail={validTime(value) ? value || 'Sin hora' : 'Revisar hora'}
        onPress={start}
      />
      {open && (
        <Sheet title={label} close={() => set(false)}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Dial unit="hora" value={hour} change={h} />
            <AppText variant="title">:</AppText>
            <Dial unit="minuto" value={minute} change={m} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', flexWrap: 'wrap' }}>
            {[0, 15, 30, 45].map((n) => (
              <Button
                key={n}
                label={':' + pad(n)}
                variant={minute === n ? 'primary' : 'quiet'}
                onPress={() => m(n)}
              />
            ))}
          </View>
          <Button label="Usar hora" onPress={() => pick(pad(hour) + ':' + pad(minute))} />
          <Button label="Quitar hora" variant="quiet" onPress={() => pick('')} />
        </Sheet>
      )}
    </>
  );
}
