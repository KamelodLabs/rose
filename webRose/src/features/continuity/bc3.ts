import type { DocumentIndex } from './package-reader';
const dos: Record<string, string> = {
  '850':
    'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\xad±‗¾¶§÷¸°¨·¹³²■\xa0',
  '437':
    'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\xa0',
};
function decode(bytes: Uint8Array) {
  const western = new TextDecoder('windows-1252').decode(bytes);
  const encoding =
    western
      .split('~', 3)
      .find((row) => row.startsWith('V|'))
      ?.split('|')[5]
      ?.trim()
      .toUpperCase() || '850';
  if (encoding === 'ANSI') return western;
  if (encoding === 'UTF-8') return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const lookup = dos[encoding];
  if (!lookup) throw new Error();
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(
      Array.from(bytes.subarray(offset, offset + 8192), (b) =>
        b < 128 ? String.fromCharCode(b) : lookup[b - 128],
      ).join(''),
    );
  }
  return chunks.join('');
}
function currency(row: string[]) {
  const first = row[1]?.split('\\')[8]?.trim();
  const second = row[3]?.split('\\')[12]?.trim();
  if (first && second && first !== second) return '';
  return second || first || '';
}
function concept(row: string[], currency: string) {
  const code = row[1]?.split('\\')[0]?.trim() ?? '';
  const unit = row[2]?.trim() ?? '';
  const title = row[3]?.trim() ?? '';
  const prices = (row[4] ?? '')
    .trim()
    .replace(/\\$/, '')
    .split('\\')
    .map((value) => value.trim());
  const raw = String(prices[0]);
  const price = /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : 0;
  return { code, unit, title, prices, price, currency };
}
export type Concept = ReturnType<typeof concept>;
export function reason(c: Concept) {
  if (!c.code || !c.unit || !c.title || c.code.endsWith('#')) return 'Sin partida unitaria';
  if (c.currency !== 'MXN') return 'Se requiere precio en MXN';
  if (c.prices.length > 1) return 'Hay varias tarifas';
  if (!Number.isFinite(c.price) || c.price <= 0) return 'Precio no válido';
  if (!/^\d+(?:\.\d{1,2}0*)?$/.test(c.prices[0]!)) return 'Revisar precisión del precio';
  return '';
}
export function concepts(bytes: Uint8Array) {
  const records = decode(bytes)
    .split('~')
    .filter((row) => /^[VCK]\|/.test(row))
    .map((row) => row.split('|'));
  const version = records.find((r) => r[0] === 'V')?.[2]?.split('\\')[0] ?? '';
  const money = records.filter((r) => r[0] === 'K');
  const code = money.length === 1 ? currency(money[0]!) : '';
  const rows = records.filter((row) => row[0] === 'C').map((row) => concept(row, code));
  if (!rows.length || !version.startsWith('FIEBDC-3')) throw new Error();
  return { version, rows };
}
export function priceBook(bytes: Uint8Array): DocumentIndex {
  const { version, rows } = concepts(bytes);
  return {
    caption: version + ' · Conceptos sin descomposición ni mediciones',
    sections: rows.map((c) => ({
      title: [c.code, c.title].join(' · '),
      detail: [c.unit, c.prices.join(' / '), c.currency || 'Divisa sin confirmar']
        .filter(Boolean)
        .join(' · '),
      body: reason(c),
    })),
  };
}
