import { planFile } from '@/shared/workspace/plan-file';
const bytes = (s: string) => new TextEncoder().encode(s);
it('consulta las fechas objetivo por columna en Primavera XER', () => {
  const file = bytes(
    'ERMHDR\t8.2\n%T\tTASK\n%F\ttask_name\ttask_id\ttarget_start_date\ttarget_end_date\n%R\tTrazo\t11\t2026-01-12\t2026-02-03\n%E',
  );
  expect(planFile(file, 'xer').rows).toEqual([
    { code: '11', title: 'Trazo', from: '2026-01-12', due: '2026-02-03' },
  ]);
});
it('omite resúmenes de Project e ignora nombres anidados', () => {
  const file = bytes(
    '<Project xmlns="http://schemas.microsoft.com/project"><Tasks><Task><UID>0</UID></Task><Task><UID>3</UID><Name>A &amp; B</Name><Calendar><Name>Noche</Name></Calendar></Task></Tasks></Project>',
  );
  expect(planFile(file, 'xml').rows).toEqual([{ code: '3', title: 'A & B', from: '', due: '' }]);
});
it('distingue fechas planificadas en P6 y descarta referencias externas y archivos dañados', () => {
  const file = bytes(
    '<APIBusinessObjects><Project><Activity><Name>Losa</Name><ObjectId>18</ObjectId><PlannedFinishDate>2026-03-04</PlannedFinishDate><ActualFinishDate>2026-05-05</ActualFinishDate></Activity></Project></APIBusinessObjects>',
  );
  expect(planFile(file, 'xml').rows[0]?.due).toBe('2026-03-04');
  expect(() => planFile(bytes('<!DOCTYPE Project><Project/>'), 'xml')).toThrow();
  expect(() => planFile(bytes('ERMHDR\t8.2'), 'xer')).toThrow();
  expect(() => planFile(new Uint8Array(2097153), 'xml')).toThrow();
});

it('tolera símbolos monetarios dañados fuera de TASK y evita mostrar títulos dañados', () => {
  const content =
    'ERMHDR\t8.2\n%T\tCURRTYPE\n%R\t�\n%T\tTASK\n%F\ttask_name\ttask_id\n%R\tPatio\t99\n%E';
  expect(planFile(bytes(content), 'xer').rows[0]?.title).toBe('Patio');
  expect(() => planFile(bytes(content.replace('Patio', 'P�tio')), 'xer')).toThrow();
});
