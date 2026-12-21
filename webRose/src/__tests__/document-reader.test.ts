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
