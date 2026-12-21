import { useState } from 'react';
import { useWorkspace } from '@/shared/workspace/provider';
import { Sheet } from '@/shared/ui/picker';
import { Item } from '@/shared/ui/control-item';
import { AppText } from '@/shared/ui/text';
import { Row } from '@/shared/ui/section';
export function InspectionSources({ ids, body }: { ids: string[]; body: string }) {
  const { project } = useWorkspace();
  const [selected, pick] = useState('');
  const items = new Map(project.threads?.map((t) => [t.id, t]));
  const item = items.get(selected);
  return (
    <>
      <AppText>{body}</AppText>
      {ids.map((id) =>
        items.has(id) ? (
          <Row
            key={id}
            label={'Abrir inspección · ' + items.get(id)?.events[0]?.note}
            onPress={() => pick(id)}
          />
        ) : (
          <AppText key={id}>Inspección no disponible</AppText>
        ),
      )}
      {item && (
        <Sheet title="Inspección" close={() => pick('')}>
          <Item item={item} />
        </Sheet>
      )}
    </>
  );
}
