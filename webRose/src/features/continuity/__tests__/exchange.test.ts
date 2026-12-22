import { expect, it } from 'vitest';
import { exchange, exchangeIndex } from '../exchange';
const bytes = (text: string) => new TextEncoder().encode(text);
const xml = (tasks: string) =>
  bytes(
    '<Project xmlns="http://schemas.microsoft.com/project"><Tasks>' + tasks + '</Tasks></Project>',
  );
function item(id: string, link = '', date = '2026-12-21') {
  return (
    '<Task><UID>' +
    id +
    '</UID><Name>Colado</Name><Start>2026-12-20T20:00:00-06:00</Start><Finish>' +
    date +
    'T18:00:00-06:00</Finish>' +
    link +
    '</Task>'
  );
}
it('mantiene fechas civiles, distingue nombres repetidos y remapea las predecesoras de Project', () => {
  const link =
    '<PredecessorLink><PredecessorUID>1</PredecessorUID><Type>1</Type><LinkLag>0</LinkLag></PredecessorLink>';
  const parsed = exchange(
    xml(item('1') + item('2', link) + item('3', link.replace('LinkLag>0', 'LinkLag>10'))),
    'xml',
  );
  expect(parsed.rows[0]).toMatchObject({ title: 'Colado · 1', due: '2026-12-21', duration: 2 });
  expect(parsed.rows[1]?.after).toEqual([parsed.rows[0]?.id]);
  expect(parsed.issues).toHaveLength(1);
  expect(parsed.rows[2]?.after).toBeUndefined();
});
it('evita aceptar identificadores repetidos, fechas imposibles, archivos truncados o entidades externas', () => {
  expect(() => exchange(xml(item('a') + item('a')), 'xml')).toThrow(/repetido/);
  expect(exchange(xml(item('a', '', '2026-02-30')), 'xml').rows).toHaveLength(0);
  expect(() => exchange(bytes('<!DOCTYPE Project><Project/>'), 'xml')).toThrow(/entidades/);
  expect(() => exchange(bytes('ERMHDR\t8.2'), 'xer')).toThrow(/incompleto/);
});
it('usa las fechas planificadas de P6 y permite consultar la ficha original', () => {
  const source = bytes(
    '<APIBusinessObjects><Project><Activity><Name>Patio</Name><ObjectId>8</ObjectId><PlannedStartDate>2026-01-01</PlannedStartDate><PlannedFinishDate>2026-01-06</PlannedFinishDate><ActualFinishDate>2026-01-10</ActualFinishDate></Activity></Project></APIBusinessObjects>',
  );
  expect(exchange(source, 'xml').rows[0]?.due).toBe('2026-01-06');
  expect(exchangeIndex(source, 'xml').sections[0]?.detail).toBe('8');
});
it('lee columnas reordenadas de XER por su nombre y rechaza archivos de varias obras', () => {
  const header =
    'ERMHDR\t8.4\n%T\tTASK\n%F\ttask_name\ttask_id\ttarget_end_date\ttarget_start_date\tproj_id\n';
  const line = '%R\tAcero\t1\t2026-05-18 17:00\t2026-05-15 09:00\t10\n';
  expect(exchange(bytes(header + line + '%E'), 'xer').rows[0]?.duration).toBe(4);
  expect(() => exchange(bytes(header + line + line.replace('10', '20') + '%E'), 'xer')).toThrow(
    /único proyecto/,
  );
});

it('muestra la hora de origen en la cita sin convertirla a la zona del navegador', () => {
  const result = exchangeIndex(xml(item('1')), 'xml');
  expect(result.sections[0]?.body).toContain('20 dic 2026 20:00:00-06:00');
});
