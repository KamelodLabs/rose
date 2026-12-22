import { describe, expect, it } from 'vitest';
import { applyTint } from '../xlsx/colors';
import { cellReference, createSheet, readWorkbook, XlsxFormatError } from '../xlsx';
import { buildXlsx, STYLES, THEME, worksheet } from './xlsx-fixture';

const ROWS = `
<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Día 1</t></is></c></row>
<row r="2"><c r="A2"><v>22663.5524</v></c><c r="B2" t="b"><v>1</v></c><c r="C2" t="str"><f>A1</f><v>texto</v></c></row>
<row r="3"><c r="A3" s="1"/><c r="B3" s="2"/><c r="C3" s="3"/><c r="D3" s="4"/><c r="E3" s="5"/></row>
<row r="4"><c><v>7</v></c><c><v>8</v></c></row>`;

function sampleWorkbook() {
  return readWorkbook(
    buildXlsx({
      sheets: [
        { name: 'Programa', xml: worksheet(ROWS, ['A1:B1', 'C2:D3']) },
        { name: 'Vacía', xml: worksheet('') },
      ],
      sharedStrings: [
        '<t>INSTALACIONES  ELÉCTRICAS &amp; HIDRÁULICAS</t>',
        '<r><t>Cimen</t></r><r><t>tación</t></r><rPh sb="0" eb="1"><t>ignorar</t></rPh>',
      ],
      styles: STYLES,
      theme: THEME,
    }),
  );
}

describe('readWorkbook', () => {
  it('reads every sheet in workbook order', () => {
    expect(sampleWorkbook().sheets.map((sheet) => sheet.name)).toEqual(['Programa', 'Vacía']);
  });

  it('reads shared, rich, inline and formula strings, numbers and booleans', () => {
    const [sheet] = sampleWorkbook().sheets;
    expect(sheet?.cell(1, 1)?.value).toBe('INSTALACIONES  ELÉCTRICAS & HIDRÁULICAS');
    expect(sheet?.cell(1, 2)?.value).toBe('Cimentación');
    expect(sheet?.cell(1, 3)?.value).toBe('Día 1');
    expect(sheet?.cell(2, 1)?.value).toBe(22663.5524);
    expect(sheet?.cell(2, 2)?.value).toBe(true);
    expect(sheet?.cell(2, 3)?.value).toBe('texto');
  });

  it('places cells that carry no reference after the previous one in the row', () => {
    const [sheet] = sampleWorkbook().sheets;
    expect(sheet?.cell(4, 1)?.value).toBe(7);
    expect(sheet?.cell(4, 2)?.value).toBe(8);
  });

  it('resolves solid fills and treats white and the theme background as no fill', () => {
    const [sheet] = sampleWorkbook().sheets;
    const green = sheet?.cell(3, 1)?.fill;
    const purple = sheet?.cell(3, 2)?.fill;
    expect(green?.key).not.toBe(purple?.key);
    expect(green?.color).toMatch(/^#[0-9A-F]{6}$/);
    expect(green?.color).not.toBe('#4EA72E');
    expect(sheet?.cell(3, 3)?.fill).toBeNull();
    expect(sheet?.cell(3, 4)?.fill).toBeNull();
    expect(sheet?.cell(3, 5)?.fill).toEqual({ key: 'rgb:#E4002B', color: '#E4002B' });
  });

  it('reads merged ranges', () => {
    const [sheet] = sampleWorkbook().sheets;
    expect(sheet?.merges).toEqual([
      { top: 1, left: 1, bottom: 1, right: 2 },
      { top: 2, left: 3, bottom: 3, right: 4 },
    ]);
    expect(sheet?.mergeAt(2, 3)).toEqual({ top: 2, left: 3, bottom: 3, right: 4 });
    expect(sheet?.mergeAt(2, 4)).toBeUndefined();
  });

  it('refuses files that are not workbooks', () => {
    expect(() => readWorkbook(new TextEncoder().encode('ACTIVIDAD,DURACION'))).toThrow(
      XlsxFormatError,
    );
    expect(() => readWorkbook(new Uint8Array(0))).toThrow(XlsxFormatError);
  });

  it('stops before inflating more than the archive allows', () => {
    const bytes = buildXlsx({ sheets: [{ name: 'Hoja1', xml: worksheet('') }] });
    // Forge the declared size of the first entry in the central directory: 200 MB.
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const directory = view.getUint32(bytes.byteLength - 22 + 16, true);
    view.setUint32(directory + 24, 200 * 1024 * 1024, true);
    expect(() => readWorkbook(bytes)).toThrow(XlsxFormatError);
  });
});

describe('xlsx helpers', () => {
  it('names cells like Excel', () => {
    expect(cellReference(6, 5)).toBe('E6');
    expect(cellReference(39, 104)).toBe('CZ39');
    expect(cellReference(1, 27)).toBe('AA1');
  });

  it('shades colours with Excel tints', () => {
    expect(applyTint('#000000', 0.5)).toBe('#808080');
    expect(applyTint('#FFFFFF', -0.5)).toBe('#808080');
    expect(applyTint('#4EA72E', 0)).toBe('#4EA72E');
  });

  it('looks cells up by position', () => {
    const sheet = createSheet('Hoja', [{ row: 2, col: 3, value: 'x', fill: null }]);
    expect(sheet.cell(2, 3)?.value).toBe('x');
    expect(sheet.cell(3, 2)).toBeUndefined();
  });
});
