import { ifcIndex } from '@/shared/workspace/ifc-index';
function sample(line: string) {
  return new TextEncoder().encode(
    "ISO-10303-21;\nFILE_SCHEMA(('IFC4'));\nDATA;\n" + line + '\nENDSEC;\nEND-ISO-10303-21;',
  );
}
it('conserva el GUID y decodifica nombres STEP', () => {
  expect(
    ifcIndex(sample("#53=IFCSLAB('12UVOn4wvAJPMUExKdZLb8',#1,'Losa ''\\X2\\00D1\\X0\\''',$);"))
      .rows,
  ).toEqual([{ code: '#53', kind: 'IfcSlab', name: "Losa 'Ñ'", guid: '12UVOn4wvAJPMUExKdZLb8' }]);
});
it('rechaza archivos sin entidades legibles o de tamaño excesivo', () => {
  expect(() => ifcIndex(sample('#2=IFCPOINT();'))).toThrow();
  expect(() => ifcIndex(new Uint8Array(4194305))).toThrow();
});
