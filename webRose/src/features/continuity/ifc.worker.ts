import { IfcAPI, IFCRELDEFINESBYPROPERTIES, type PlacedGeometry } from 'web-ifc';

export type Part = {
  id: number;
  kind: string;
  name: string;
  guid: string;
  properties?: { label: string; value: string }[];
  points: Float32Array;
  indices: Uint32Array;
  color: number[];
};
export type Model = { schema: string; parts: Part[]; skipped: number };
type Source = { api: IfcAPI; model: number; total: number };
function transformed(vertices: Float32Array, m: number[]) {
  const points = new Float32Array(vertices.length / 2);
  for (let j = 0; j < vertices.length; j += 6) {
    for (let d = 0; d < 3; d++) {
      const v =
        m[d]! * vertices[j]! +
        m[d + 4]! * vertices[j + 1]! +
        m[d + 8]! * vertices[j + 2]! +
        m[d + 12]!;
      if (!Number.isFinite(v)) throw Error();
      points[j / 2 + d] = v;
    }
  }
  return points;
}
function readPart(source: Source, shape: PlacedGeometry, id: number): Part {
  const { api, model } = source;
  const geom = api.GetGeometry(model, shape.geometryExpressID);
  try {
    const count = geom.GetIndexDataSize();
    source.total += count;
    if (source.total > 3000000 || geom.GetVertexDataSize() > 12000000) throw Error();
    const points = transformed(
      api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize()),
      shape.flatTransformation,
    );
    const indices = api.GetIndexArray(geom.GetIndexData(), count).slice();
    const row = api.GetLine(model, id);
    const { x, y, z } = shape.color;
    return {
      id,
      kind: api.GetNameFromTypeCode(api.GetLineType(model, id)),
      name: String(row.Name?.value ?? ''),
      guid: String(row.GlobalId?.value ?? ''),
      color: shape.hasColor ? [x, y, z] : [0.59, 0.7, 0.76],
      points,
      indices,
    };
  } finally {
    geom.delete();
  }
}
type Ref = { value: number };
function values(api: IfcAPI, model: number, set: Ref) {
  const row = api.GetLine(model, set.value);
  const links: Ref[] = row?.HasProperties ?? [];
  return links.slice(0, 50).flatMap((link) => {
    const item = api.GetLine(model, link.value);
    const value = item?.NominalValue?.value;
    if (!['number', 'boolean', 'string'].includes(typeof value)) return [];
    return [
      {
        label: String(item.Name?.value ?? link.value).slice(0, 100),
        value: String(value).slice(0, 250),
      },
    ];
  });
}
function annotate(api: IfcAPI, model: number, parts: Part[]) {
  const fields = new Map(parts.map((p) => [p.id, [] as NonNullable<Part['properties']>]));
  const ids = api.GetLineIDsWithType(model, IFCRELDEFINESBYPROPERTIES);
  for (let i = 0; i < Math.min(20000, ids.size()); i++) {
    try {
      const row = api.GetLine(model, ids.get(i));
      const props = values(api, model, row.RelatingPropertyDefinition);
      for (const ref of row.RelatedObjects as Ref[]) {
        const list = fields.get(ref.value);
        if (list && list.length < 50) list.push(...props.slice(0, 50 - list.length));
      }
    } catch {
      continue;
    }
  }
  for (const part of parts) part.properties = fields.get(part.id) ?? [];
}
function extract(api: IfcAPI, bytes: Uint8Array): Model {
  const model = api.OpenModel(bytes, { COORDINATE_TO_ORIGIN: true });
  if (model < 0) throw Error();
  const state = { api, model, total: 0 };
  const result: Model = { schema: api.GetModelSchema(model), parts: [], skipped: 0 };
  api.StreamAllMeshes(model, (mesh) => {
    for (let i = 0; i < mesh.geometries.size(); i++) {
      const shape = mesh.geometries.get(i);
      if (shape.geomType !== 0) {
        result.skipped++;
        continue;
      }
      if (result.parts.length >= 15000) throw Error();
      const part = readPart(state, shape, mesh.expressID);
      if (part.indices.length) result.parts.push(part);
    }
  });
  annotate(api, model, result.parts);
  return result;
}
self.onmessage = async ({ data }: MessageEvent<string>) => {
  const api = new IfcAPI();
  try {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    if (!new TextDecoder().decode(bytes.slice(0, 64)).trimStart().startsWith('ISO-10303-21;'))
      throw Error();
    const wasm = new URL('web-ifc/web-ifc.wasm', import.meta.url);
    await api.Init(() => wasm.href, true);
    const model = extract(api, bytes);
    self.postMessage(model, {
      transfer: model.parts.flatMap((p) => [p.points.buffer, p.indices.buffer]),
    });
  } catch {
    self.postMessage(null);
  } finally {
    api.Dispose();
  }
};
