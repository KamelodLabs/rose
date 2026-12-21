import { photoReport } from '../photo-report';
const file = { name: 'acero.jpg', image: true, uri: 'local' };
const item = {
  file,
  date: '',
  owners: [],
  terms: '',
  cited: [],
  report: undefined,
  task: undefined,
};
it('keeps report text inert and local image bytes embedded', () => {
  const html = photoReport('A&B', '<b>Acta</b>', [item], () => 'YQ==');
  expect(html).toContain('A&amp;B');
  expect(html).toContain('&lt;b&gt;Acta');
  expect(html).toContain('data:image/jpeg;base64,YQ==');
  expect(html).not.toContain('local');
});
it('refuses empty media and unsupported embedded formats', () => {
  expect(() => photoReport('A', 'B', [item], () => '')).toThrow();
  expect(() =>
    photoReport('A', 'B', [{ ...item, file: { ...file, name: 'x.svg' } }], () => 'YQ=='),
  ).toThrow();
});
