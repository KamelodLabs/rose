import { useState } from 'react';
import { outcomes, review } from '@rose/plan-review/inspection';
import { recordCheck, canReview, type Thread } from '@/shared/workspace/coordination';
import { useWorkspace } from '@/shared/workspace/provider';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';
import { Stack } from '@/shared/ui/screen';
export function Inspection({ thread }: { thread: Thread }) {
  const { state, commit } = useWorkspace();
  const points = review(thread);
  const [active, open] = useState<number>();
  const [note, set] = useState('');
  if (!points.length) return null;
  const editable = state.actor === undefined || canReview(state);
  return (
    <Stack>
      <AppText variant="heading">{thread.events[0]?.note}</AppText>
      <AppText>
        Revisión · {points.filter((r) => r.result).length} de {points.length}
      </AppText>
      {points.map(({ label, index, result, locked }) => (
        <Stack key={index}>
          {locked || !editable ? (
            <AppText>
              {label} · {result ?? 'Pendiente'}
            </AppText>
          ) : (
            <Button
              variant="secondary"
              label={label + ' · ' + (result ?? 'Pendiente')}
              onPress={() => {
                set('');
                open(active === index ? undefined : index);
              }}
            />
          )}
          {active === index && !locked && editable && (
            <>
              <Input label="Motivo para Falla o No aplica" value={note} onChangeText={set} />
              {outcomes.map((o) => (
                <Button
                  key={o}
                  label={o}
                  variant={o === result ? 'primary' : 'secondary'}
                  disabled={o === result || (o !== 'Cumple' && !note.trim())}
                  onPress={() => {
                    if (commit((s) => recordCheck(s, thread.id, { index, result: o }, note))) {
                      set('');
                      open(undefined);
                    }
                  }}
                />
              ))}
            </>
          )}
        </Stack>
      ))}
    </Stack>
  );
}
