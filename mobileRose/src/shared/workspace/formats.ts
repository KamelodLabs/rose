export const technicalTypes =
  'xlsx xls csv docx mpp xml xer dwg dxf ifc rvt bcf bcfzip bc3 zip mp3 wav m4a mp4 mov webm'.split(
    ' ',
  );
export function technical(name: string) {
  const suffix = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  return name.includes('.') && technicalTypes.includes(suffix) ? suffix : '';
}
