# Programa de obra: del Excel al Gantt

Por [DEC-017](./01-decisiones.md), al subir el Excel del programa Duspine dibuja el Gantt y la curva S
sin capturar nada a mano. Por [DEC-018](./01-decisiones.md), mientras `apiRose` no tenga el endpoint,
webRose guarda cada programa en un SQLite local. Estado: 2026-12-07.

## Cómo funciona hoy

1. En `/programa` alguien sube el `.xlsx` (hasta 8 MB) o lo arrastra a la tarjeta.
2. El servidor de webRose lo lee y responde con una vista previa: actividades, días, periodos, costo
   total, avisos por celda, los colores que leyó como ejecución y holgura, y si las sumas por periodo
   cuadran con las de la hoja.
3. Quien sube revisa, pone la fecha de inicio si la sabe y guarda. Cada archivo guardado es una
   revisión nueva (1, 2, 3…) con el archivo original y su SHA-256.
4. La página dibuja la última revisión: Gantt, curva S programada y la misma información en tablas.

El Gantt nunca recibe el Excel: recibe el programa normalizado de abajo. Por eso el mismo componente
servirá cuando el programa venga de la API, de una plantilla Duspine, de MS Project o de Dosp.

## El formato que se lee: barras pintadas por periodo

Es el formato de la muestra (práctica de CETIS 112, Módulo V: 15 partidas, 200 días en 10 periodos de
20). El lector está en `webRose/src/features/schedule/lib/painted-bars.ts`.

| Pieza        | Cómo se reconoce                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| Encabezado   | Una celda ACTIVIDAD, CONCEPTO, PARTIDA o DESCRIPCIÓN con DURACIÓN, COSTO, IMPORTE o MONTO en la misma fila      |
| Calendario   | En esa fila, periodos en días ("1-20", "21-40", "1 a 20"); cada periodo abarca sus celdas combinadas            |
| Actividad    | Cada nombre bajo el encabezado, hasta la fila SUMAS o TOTAL; ocupa las filas que combina su nombre              |
| Barra        | Celdas con relleno sólido. El color con el que empiezan casi todas es ejecución; el que suele seguirle, holgura |
| Avance       | Números sobre la barra (0.6 o 60): avance acumulado al cierre del periodo donde están, o al fin de la actividad |
| Comprobación | La fila SUMAS: el importe de cada periodo se recalcula con costo × avance y se compara                          |

Con la muestra, las diez sumas por periodo cuadran (la mayor diferencia es de $0.0003) y la curva da
6.23 % → 100 %, igual que el archivo.

Lo que este formato no trae, y cómo se resuelve:

- **Fechas.** Solo días 1 a 200. La vista previa pide la fecha de inicio (opcional); sin ella el Gantt
  se muestra en días. Se cuentan días naturales (ver Q-10).
- **Predecesoras.** La holgura pintada dice cuánto puede moverse una actividad, no de cuál depende.
  Una actividad sin holgura, en un archivo que sí pinta holguras, se marca como ruta crítica. Recalcular
  la ruta crítica cuando algo se atrase necesita predecesoras (fase 2).
- **Precisión.** Con columnas de 2 días, una duración impar no cabe en la barra. Manda DURACIÓN y se
  avisa en la celda (aviso informativo si la diferencia es menor que una columna).
- **Estructura.** Es plano: partidas sin claves, conceptos ni cantidades. Para el "programado a la
  fecha" del [modelo de cantidades](./02-dominio.md#modelo-de-cantidades) habrá que ligar cada partida
  con el catálogo del presupuesto.

## El programa normalizado

La fuente es `webRose/src/features/schedule/model/program.ts`. Resumen:

| Campo                                   | Qué es                                                                        |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| `calendar.totalDays`                    | Días del calendario (200 en la muestra)                                       |
| `calendar.startsOn`                     | Fecha ISO del día 1, o `null`                                                 |
| `calendar.dayKind`                      | `natural` por ahora                                                           |
| `calendar.periods[]`                    | `label`, `fromDay`, `toDay` de cada periodo                                   |
| `activities[].startDay`, `durationDays` | Día de inicio (1 = primer día) y duración en días                             |
| `activities[].floatDays`                | Holgura en días; `null` si el archivo no la dice                              |
| `activities[].predecessors[]`           | `activityId`, `type` (`FS`, `SS`, `FF`, `SF`), `lagDays`; vacío en la muestra |
| `activities[].cost`                     | Importe de la actividad, o `null`                                             |
| `activities[].plannedProgress[]`        | `day` y `cumulative` (0 a 1); vacío significa avance parejo                   |
| `activities[].code`, `parentId`         | Clave y partida padre, cuando el archivo las trae                             |
| `warnings[]`                            | `level` (`info` o `warning`), `code`, `cell` y `message`                      |

La curva S programada se calcula: en cada cierre de periodo, la suma de importe × avance acumulado,
entre el importe total. Si falta algún importe, se pondera por duración.

## Para la API

Tablas temporales en SQLite (`webRose/src/features/schedule/api/program-repository.ts`):
`schedule_program_revisions` (obra, número de revisión, archivo original, SHA-256, calendario, avisos y
comprobación) y `schedule_program_activities` (una fila por actividad, en orden). Son una propuesta
para el esquema de Postgres, no una decisión: el responsable de la API decide nombres y endpoints.
Cuando exista el endpoint, solo cambian `getProgram` y `submitProgramFile` del feature `schedule`.

Pendiente por [DEC-020](./01-decisiones.md): una obra puede tener varios programas independientes, cada
uno con sus revisiones. Hoy el front guarda uno solo por obra, así que el esquema necesitará una tabla
de programas entre la obra y sus revisiones.
