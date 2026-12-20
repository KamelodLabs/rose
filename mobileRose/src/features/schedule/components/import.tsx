import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';
import { Stack } from '@/shared/ui/screen';
import { useWorkspace } from '@/shared/workspace/provider';
import { parseSchedule } from '@/shared/workspace/handoff';
import { addTask } from '@/shared/workspace/model';

export function ImportSchedule() {
  const { project, commit } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  function inspect() {
    try {
      setPreview(
        parseSchedule(csv, project)
          .map((t) => t.due + ' · ' + t.title)
          .join('\n'),
      );
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function apply() {
    try {
      const rows = parseSchedule(csv, project);
      if (commit((s) => rows.reduce((state, t) => addTask(state, t.title, t.due), s))) {
        setOpen(false);
        setCsv('');
        setPreview('');
      }
    } catch (e) {
      setError((e as Error).message);
      setPreview('');
    }
  }
  return (
    <Stack>
      <Button
        label={open ? 'Cerrar importación' : 'Importar CSV'}
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Input
            label="Pega las filas: Tarea,Fecha"
            multiline
            maxLength={12000}
            value={csv}
            onChangeText={(v) => {
              setCsv(v);
              setPreview('');
              setError('');
            }}
            placeholder={'Tarea,Fecha\nAcero,2027-02-04'}
          />
          {!!error && <AppText tone="danger">{error}</AppText>}
          {preview ? (
            <>
              <AppText>{preview}</AppText>
              <Button label="Confirmar importación" onPress={apply} />
            </>
          ) : (
            <Button label="Revisar fechas" onPress={inspect} />
          )}
        </>
      )}
    </Stack>
  );
}
