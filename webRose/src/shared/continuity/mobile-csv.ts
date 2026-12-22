export function mobileCsv(rows: { title: string; due: string }[]) {
  if (!rows.length || rows.length > 100) throw Error('Filtra la vista entre 1 y 100 actividades.');
  const names = rows.map((t) => t.title.trim());
  const separator = names.some((n) => n.includes(',')) ? ';' : ',';
  const seen = new Set<string>();
  const lines = rows.map((t, i) => {
    const name = names[i]!;
    if (
      !name ||
      name.length > 100 ||
      name.includes(separator) ||
      /[\r\n]/.test(name) ||
      /^[=+@-]/.test(name) ||
      seen.has(name.toLowerCase())
    )
      throw Error('Fila ' + (i + 2) + ': nombre duplicado, inseguro o incompatible con CSV móvil.');
    seen.add(name.toLowerCase());
    return name + separator + t.due;
  });
  return ['Tarea' + separator + 'Fecha', ...lines].join('\n');
}
