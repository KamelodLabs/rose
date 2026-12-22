const element =
  /^#(\d+)\s*=\s*IFC(WALL(?:STANDARDCASE)?|SLAB|DOOR|WINDOW|ROOF|BEAM|COLUMN|STAIR|RAILING|CHIMNEY|FOOTING|PLATE|SPACE|BUILDINGSTOREY|BUILDINGELEMENTPROXY|DISCRETEACCESSORY)\s*\(\s*'([0-9a-zA-Z_$]{22})'\s*,\s*(?:#\d+|\$)\s*,\s*(?:'((?:[^']|'')*)'|\$)\s*,/i;
function title(value = '') {
  return value
    .replaceAll("''", "'")
    .replace(/\\X2\\((?:[\da-fA-F]{4})+)\\X0\\/g, (_, hex: string) =>
      hex.replace(/.{4}/g, (v) => String.fromCharCode(parseInt(v, 16))),
    );
}
export function ifcIndex(bytes: Uint8Array) {
  if (bytes.length > 4 * 1024 * 1024) throw Error();
  const text = new TextDecoder().decode(bytes).trim();
  if (!text.startsWith('ISO-10303-21;') || !text.endsWith('END-ISO-10303-21;')) throw Error();
  const schema = /FILE_SCHEMA\s*\(\s*\(\s*'(IFC\w+)'/i.exec(text)?.[1];
  if (!schema) throw Error();
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const match = element.exec(line.trimStart());
    if (!match) continue;
    const [, id, kind, guid, name] = match;
    rows.push({
      code: '#' + id,
      kind: 'Ifc' + kind!.slice(0, 1) + kind!.slice(1).toLowerCase(),
      guid: guid!,
      name: title(name),
    });
    if (rows.length > 5000) throw Error();
  }
  if (!rows.length) throw Error();
  return { schema, rows };
}
