import { expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { readPackage } from '@/features/continuity';
it('reads split Word runs and lists ZIP entries without interpreting other parts', () => {
  const bytes = zipSync({
    'word/document.xml': strToU8(
      '<w:document xmlns:w="urn:test"><w:body><w:p><w:r><w:t>Obra </w:t></w:r><w:r><w:t>Sur</w:t></w:r></w:p></w:body></w:document>',
    ),
    'extra.txt': strToU8('ignored'),
  });
  expect(readPackage('docx', bytes).sections.map((s) => s.body)).toEqual(['Obra Sur']);
  expect(readPackage('zip', bytes).sections).toHaveLength(2);
});
it('keeps BCF comments with their topic, including without viewpoint', () => {
  const bytes = strToU8(
    '<Markup><Topic Guid="id" TopicStatus="Open"><Title>Viga</Title><Description>Interferencia</Description></Topic><Comment Guid="c"><Comment>Revisar</Comment></Comment></Markup>',
  );
  const topic = { title: 'Viga', detail: 'Open · id', body: 'Interferencia\n\nRevisar' };
  expect(readPackage('bcf', bytes).sections).toEqual([topic]);
  expect(readPackage('bcfzip', zipSync({ 'id/markup.bcf': bytes })).sections).toEqual([topic]);
});
it('rejects a document type declaration, corrupt files and unknown content', () => {
  expect(() => readPackage('bcf', strToU8('<!DOCTYPE Markup><Markup><Topic/></Markup>'))).toThrow();
  expect(() => readPackage('docx', strToU8('Incomplete'))).toThrow();
  expect(() => readPackage('bcfzip', zipSync({ 'missing.txt': strToU8('none') }))).toThrow();
});

it.each([
  ['USD', '55', 'Se requiere precio en MXN'],
  ['', '55', 'Se requiere precio en MXN'],
  ['MXN', '35\\42', 'Hay varias tarifas'],
  ['MXN', '\\42', 'Hay varias tarifas'],
  ['MXN', '23,90', 'Precio no válido'],
  ['MXN', '25.501', 'Revisar precisión del precio'],
  ['MXN', '25.500\\', ''],
])(
  'validates BC3 currency %s and unit price %s before assigning it',
  (currency, amount, message) => {
    const data = strToU8(
      '~V|Obra|FIEBDC-3/2020|Obra|Torre|ANSI|~K|2\\2\\2\\2\\2\\2\\2\\2\\' +
        currency +
        '\\|~C|A01|kg|Acero|' +
        amount +
        '|||',
    );
    expect(readPackage('bc3', data).sections[0]?.body).toBe(message);
  },
);
