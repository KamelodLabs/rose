import { describe, expect, it } from 'vitest';
import { COMMENTS_MAX } from '../model/issue';
import { fixOf, parseChange, parseReport, sentPhotos } from '../model/report-form';

const ID = '7d4f9a8e-1c2b-4e5f-8a9b-0c1d2e3f4a5b';
const ISSUE = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const NOW = new Date('2026-12-10T15:41:22.000Z');

function photo(name = 'grieta.jpg', type = 'image/jpeg', size = 3): File {
  return new File([new Uint8Array(size)], name, { type });
}

function form(fields: Record<string, string>, photos: File[] = [photo()]): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  for (const file of photos) {
    data.append('photo', file);
    data.append('mini', new File([new Uint8Array(2)], 'mini.jpg', { type: 'image/jpeg' }));
    data.append('photoModifiedAt', '1765381282000');
  }
  return data;
}

const REPORT = {
  id: ID,
  title: '  Grieta en la columna C-4  ',
  place: 'Nivel 3',
  kind: 'quality',
  capturedAt: '2026-12-10T15:40:00.000Z',
};

describe('parseReport', () => {
  it('reads the incidencia, its photos and the device stamp', () => {
    const parsed = parseReport(
      form({
        ...REPORT,
        priority: 'critical',
        activityProgram: 'Programa general',
        activityName: 'Colado de losa N3',
        assignee: 'Ing. Ramírez',
        dueOn: '2026-12-12',
        note: '  Se avisó al residente.\nYa tenía fisuras.  ',
        latitude: '21.0213',
        longitude: '-89.62371',
        accuracy: '12.4',
        model: 'Pixel 8',
      }),
      NOW,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value).toMatchObject({
      id: ID,
      title: 'Grieta en la columna C-4',
      place: 'Nivel 3',
      kind: 'quality',
      priority: 'critical',
      activity: { program: 'Programa general', name: 'Colado de losa N3' },
      assignee: 'Ing. Ramírez',
      dueOn: '2026-12-12',
      note: 'Se avisó al residente.\nYa tenía fisuras.',
      capturedAt: '2026-12-10T15:40:00.000Z',
      fix: { latitude: 21.0213, longitude: -89.62371, accuracy: 12 },
      model: 'Pixel 8',
    });
    expect(parsed.value.photos).toHaveLength(1);
    expect(parsed.value.photos[0]?.mini?.size).toBe(2);
    expect(parsed.value.photos[0]?.modifiedAt).toBe('2025-12-10T15:41:22.000Z');
  });

  it('defaults to a normal priority and takes the server clock without the device one', () => {
    const parsed = parseReport(form({ ...REPORT, capturedAt: 'ayer' }), NOW);
    expect(parsed.ok && parsed.value.priority).toBe('normal');
    expect(parsed.ok && parsed.value.note).toBeNull();
    expect(parsed.ok && parsed.value.capturedAt).toBe(NOW.toISOString());
    expect(parsed.ok && parsed.value.fix).toBeNull();
  });

  it('keeps comments up to their limit', () => {
    const parsed = parseReport(form({ ...REPORT, note: 'a'.repeat(COMMENTS_MAX + 50) }), NOW);
    expect(parsed.ok && parsed.value.note).toHaveLength(COMMENTS_MAX);
  });

  it('says what is missing, one thing at a time', () => {
    expect(parseReport(form(REPORT, []), NOW)).toEqual({
      ok: false,
      message: 'Agrega al menos una foto de la incidencia.',
    });
    expect(parseReport(form({ ...REPORT, title: ' ' }), NOW)).toEqual({
      ok: false,
      message: 'Escribe qué pasó.',
    });
    expect(parseReport(form({ ...REPORT, place: '' }), NOW)).toEqual({
      ok: false,
      message: 'Escribe dónde pasó: frente, nivel o zona.',
    });
    expect(parseReport(form({ ...REPORT, kind: 'otro' }), NOW)).toEqual({
      ok: false,
      message: 'Elige el tipo de incidencia.',
    });
    expect(parseReport(form({ ...REPORT, id: 'no-es-folio' }), NOW)).toEqual({
      ok: false,
      message: 'Vuelve a intentarlo: faltó el folio.',
    });
  });
});

describe('sentPhotos', () => {
  it('refuses what is not a photo, too heavy, empty or too many', () => {
    expect(sentPhotos(form({}, [photo('plano.svg', 'image/svg+xml')]), 6)).toEqual({
      ok: false,
      message: 'plano.svg no es una foto.',
    });
    expect(sentPhotos(form({}, [photo('enorme.jpg', 'image/jpeg', 11 * 1024 * 1024)]), 6)).toEqual({
      ok: false,
      message: 'Cada foto puede pesar hasta 10 MB; enorme.jpg pesa más.',
    });
    expect(sentPhotos(form({}, [photo('vacia.jpg', 'image/jpeg', 0)]), 6)).toEqual({
      ok: false,
      message: 'vacia.jpg está vacía.',
    });
    expect(sentPhotos(form({}, [photo(), photo(), photo()]), 2)).toEqual({
      ok: false,
      message: 'Son 2 fotos como máximo.',
    });
  });

  it('keeps a photo whose small copy could not be made', () => {
    const data = new FormData();
    data.append('photo', photo());
    data.append('mini', new File([], 'mini.jpg'));
    const sent = sentPhotos(data, 6);
    expect(sent.ok && sent.value[0]?.mini).toBeNull();
  });
});

describe('fixOf', () => {
  it('takes all three numbers in range, or nothing', () => {
    const data = (fields: Record<string, string>) => form(fields, []);
    expect(fixOf(data({ latitude: '91', longitude: '0', accuracy: '5' }))).toBeNull();
    expect(fixOf(data({ latitude: '21', longitude: '-89' }))).toBeNull();
    expect(fixOf(data({ latitude: '21', longitude: '-89', accuracy: '-1' }))).toBeNull();
    expect(fixOf(data({ latitude: '21', longitude: '-89', accuracy: '7.6' }))).toEqual({
      latitude: 21,
      longitude: -89,
      accuracy: 8,
    });
  });
});

describe('parseChange', () => {
  const change = (fields: Record<string, string>, photos: File[] = []) =>
    parseChange(form({ issueId: ISSUE, eventId: ID, ...fields }, photos), NOW);

  it('attends with nothing else', () => {
    const parsed = change({ change: 'attend' });
    expect(parsed.ok && parsed.value).toMatchObject({ issueId: ISSUE, id: ID, change: 'attend' });
  });

  it('closes only with a photo of how it was left', () => {
    expect(change({ change: 'close' })).toEqual({
      ok: false,
      message: 'Para cerrarla, agrega una foto de cómo quedó.',
    });
    const parsed = change({ change: 'close', note: 'Se resanó' }, [photo('quedo.jpg')]);
    expect(parsed.ok && parsed.value.photos).toHaveLength(1);
    expect(parsed.ok && parsed.value.note).toBe('Se resanó');
  });

  it('reopens only saying why', () => {
    expect(change({ change: 'reopen' })).toEqual({
      ok: false,
      message: 'Escribe por qué se reabre.',
    });
    expect(change({ change: 'reopen', note: 'Volvió a aparecer' }).ok).toBe(true);
  });

  it('takes no photos where the change does not', () => {
    expect(change({ change: 'attend' }, [photo()])).toEqual({
      ok: false,
      message: 'Este cambio no lleva fotos.',
    });
  });

  it('leaves a note only with something written, longer than a reason and without photos', () => {
    expect(change({ change: 'note' })).toEqual({ ok: false, message: 'Escribe la nota.' });
    const blocks = '# Pendientes\n- Cotizar acero\n- Avisar al residente';
    const parsed = change({ change: 'note', note: blocks });
    expect(parsed.ok && parsed.value).toMatchObject({ change: 'note', note: blocks });
    const long = change({ change: 'note', note: 'a'.repeat(2500) });
    expect(long.ok && long.value.note).toHaveLength(2000);
    expect(change({ change: 'note', note: 'Foto' }, [photo()])).toEqual({
      ok: false,
      message: 'Este cambio no lleva fotos.',
    });
  });

  it('carries a note’s mark: its photo, ink, the photo’s shape and strokes kept on the photo', () => {
    const PHOTO = '00000000-0000-4000-8000-0000000000a1';
    const marked = (fields: Record<string, string>) =>
      change({
        change: 'note',
        note: 'Grieta de 2 mm',
        markPhoto: PHOTO,
        markInk: 'racing',
        markAspect: '1.333333',
        markStrokes: '[[[0.1,0.2],[0.3,1.4]],[[-1,0.5]]]',
        ...fields,
      });
    const parsed = marked({});
    expect(parsed.ok && parsed.value.mark).toEqual({
      photoId: PHOTO,
      ink: 'racing',
      aspect: 1.3333,
      strokes: [
        [
          [0.1, 0.2],
          [0.3, 1],
        ],
        [[0, 0.5]],
      ],
    });
    expect(marked({ note: '' })).toEqual({ ok: false, message: 'Escribe qué señalas.' });
    const unread = { ok: false, message: 'No se pudo leer lo que señalaste: vuelve a marcarlo.' };
    expect(marked({ markInk: 'verde' })).toEqual(unread);
    expect(marked({ markAspect: '0' })).toEqual(unread);
    expect(marked({ markStrokes: '[]' })).toEqual(unread);
    expect(marked({ markStrokes: '[[[0.1,"x"]]]' })).toEqual(unread);
    expect(marked({ markPhoto: 'foto' })).toEqual(unread);
    const plain = change({ change: 'note', note: 'Sin marca' });
    expect(plain.ok && plain.value.mark).toBeNull();
    const reopened = change({ change: 'reopen', note: 'Volvió', markPhoto: PHOTO });
    expect(reopened.ok && reopened.value.mark).toBeNull();
  });

  it('refuses an unknown incidencia or change', () => {
    expect(change({ change: 'delete' })).toEqual({
      ok: false,
      message: 'Esa incidencia no es de esta obra.',
    });
    expect(parseChange(form({ issueId: 'x', change: 'attend', eventId: ID }, []), NOW).ok).toBe(
      false,
    );
  });
});
