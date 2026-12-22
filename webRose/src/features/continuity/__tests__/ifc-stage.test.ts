import { expect, it } from 'vitest';
import { frame } from '../ifc-stage';
import { revit } from '../drawing';
const house = {
  id: 1,
  name: 'origin',
  kind: 'IfcWall',
  guid: '',
  points: new Float32Array([0, 0, 0, 4, 6, 8]),
  indices: new Uint32Array(),
  color: [],
};
const proxy = {
  ...house,
  id: 2,
  kind: 'IfcBuildingElementProxy',
  points: new Float32Array([100, 0, 0]),
};
it('encuadra muros y permite recuperar referencias de coordinación', () => {
  expect(frame([proxy, house]).center).toEqual([2, 3, 4]);
  expect(frame([proxy, house], true).center).toEqual([50, 3, 4]);
  expect(frame([proxy]).center).toEqual([100, 0, 0]);
  expect(frame([{ ...proxy, name: 'Equipo' }, house]).center).toEqual([50, 3, 4]);
});
it('requiere contenedor y sello de vista de Revit', () => {
  const signature = String.fromCharCode(208, 207, 17, 224, 161, 177, 26, 225);
  const tag = 'RevitPreview'.split('').join('\0');
  expect(revit(btoa(tag))).toBeUndefined();
  expect(revit(btoa(signature))).toBeUndefined();
  expect(revit(btoa(signature + tag))).toEqual({ version: 'Revit', preview: undefined });
});
