import { photoReport } from '../photo-report';
const file = { name: 'acero.jpg', image: true, uri: 'local' };
const item = {
  file,
  label: file.name,
  date: '',
  owners: [],
  terms: '',
  cited: [],
  report: undefined,
  task: undefined,
};
it('keeps report text inert and local image bytes embedded', () => {
  const html = photoReport('A&B', '<b>Acta</b>', [item], { read: () => 'YQ==' });
  expect(html).toContain('A&amp;B');
  expect(html).toContain('&lt;b&gt;Acta');
  expect(html).toContain('data:image/jpeg;base64,YQ==');
  expect(html).not.toContain('local');
});
it('refuses empty media and unsupported embedded formats', () => {
  expect(() => photoReport('A', 'B', [item], { read: () => '' })).toThrow();
  expect(() =>
    photoReport('A', 'B', [{ ...item, file: { ...file, name: 'x.svg' } }], { read: () => 'YQ==' }),
  ).toThrow();
});

it('prints normalized strokes only on request and requires the original aspect ratio', () => {
  const marked = {
    ...item,
    file: {
      ...file,
      marks: [
        { author: 'A<B', date: '2026-12-21', points: [[5000, 5000]] as [number, number][] },
        {
          author: 'C',
          date: '2026-12-22',
          points: [
            [0, 0],
            [10000, 10000],
          ] as [number, number][],
        },
      ],
    },
  };
  const read = () => 'YQ==';
  expect(photoReport('A', 'B', [marked], { read })).not.toContain('<svg');
  expect(() => photoReport('A', 'B', [marked], { read, ratios: new Map() })).toThrow();
  for (const ratio of [0.75, 1.5]) {
    const html = photoReport('A', 'B', [marked], { read, ratios: new Map([['local', ratio]]) });
    expect(html).toContain('Marcas de A&lt;B, C');
    expect(html).toContain('viewBox="0 0 ' + ratio * 10000 + ' 10000"');
    expect(html).toContain('cx="' + 5000 * ratio + '" cy="5000"');
    expect(html).toContain('points="0,0 ' + 10000 * ratio + ',10000"');
  }
});
