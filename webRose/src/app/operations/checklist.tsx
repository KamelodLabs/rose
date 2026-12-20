import { useState } from 'react';
const templates = {
  Concreto: ['Cimbra y apuntalamiento', 'Acero y recubrimientos', 'Revenimiento y muestras'],
  Seguridad: ['Accesos y señalización', 'Equipo de protección', 'Resguardo de aberturas'],
  Acabados: ['Niveles y plomos', 'Juntas y sellos', 'Limpieza y entrega'],
};
export function Checklist() {
  const [points, set] = useState(['']);
  return (
    <fieldset className="grid gap-2">
      <legend>Puntos de revisión</legend>
      <div className="flex gap-2 flex-wrap">
        {Object.entries(templates).map(([name, items]) => (
          <button
            key={name}
            type="button"
            onClick={() => set([...new Set([...points.filter(Boolean), ...items])])}
          >
            {name}
          </button>
        ))}
      </div>
      {points.map((point, i) => (
        <div className="flex items-center gap-2" key={i}>
          <span className="font-mono text-muted">{String(i + 1).padStart(2, '0')}</span>
          <input
            name="checks"
            aria-label={'Punto ' + (i + 1)}
            required
            maxLength={220}
            placeholder="Qué comprobar"
            value={point}
            onChange={(e) => set(points.map((p, j) => (j === i ? e.target.value : p)))}
          />
          {points.length > 1 && (
            <button
              aria-label={'Quitar punto ' + (i + 1)}
              type="button"
              onClick={() => set(points.filter((_, j) => i !== j))}
            >
              ×
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={() => set([...points, ''])}>
        Añadir punto
      </button>
    </fieldset>
  );
}
