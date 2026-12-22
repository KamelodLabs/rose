# Programa de obra: del Excel al Gantt

Por [DEC-017](./01-decisiones.md), al subir el Excel del programa Duspine dibuja el Gantt y la curva S
sin capturar nada a mano. Por [DEC-018](./01-decisiones.md), mientras `apiRose` no tenga el endpoint,
webRose guarda cada programa en un SQLite local. Estado: 2026-12-09.

## Cómo funciona hoy

Por [DEC-020](./01-decisiones.md) una obra puede tener varios programas, cada uno con sus revisiones.
En `/programa`, el programa en vista abre un menú con los de la obra activa (nombre, última revisión y
si es borrador o está cerrado) y, al pie, "Nuevo programa". Los cerrados van al final. La dirección
dice el programa y la revisión (`/programa?programa=<id>&revision=<n>`); sin programa se ve el primero
abierto de la obra; sin revisión, la vigente y, si no hay, el borrador.

### Alta en tres pasos

Por [DEC-028](./01-decisiones.md), un programa nuevo y una revisión nueva se dan de alta igual, dentro
de la tarjeta:

1. **Archivo.** Se suelta o se elige el `.xlsx` (hasta 8 MB). Mientras la obra no tiene programa, este
   paso es la tarjeta entera: una obra de grano donde grúas torre colocan las barras de un programa
   como vigas y luego se traza la curva S, mientras abajo una excavadora abre una zanja y una olla
   revolvedora llega, cuela y se va. Al arrastrar un archivo, el gancho más cercano baja hacia
   él; al soltarlo, lo sube mientras se lee; cuando el servidor termina de leer, las barras se
   acomodan como las del programa leído.
2. **Lectura.** El archivo y su hoja; las cifras de lo leído (actividades, cuántas en ruta crítica,
   día de término de los del calendario, periodos y costo total); si las sumas por periodo cuadran
   con las de la hoja; y el Gantt de lo que se leyó. Los colores que se leyeron como ejecución y
   holgura y las notas por celda van plegados ("6 notas de la lectura"); un aviso los abre. Si algo
   no está bien, se elige otro archivo.
3. **Datos.** En un programa nuevo, su nombre: propone el del archivo, admite hasta 80 caracteres y
   no se repite dentro de la obra, sin importar mayúsculas. Luego la fecha de inicio, el fin y, si la revisión
   reemplaza a una vigente, el motivo (se escribe o se parte de uno frecuente: atraso por lluvias,
   cambio de proyecto, falta de materiales, petición del cliente) y lo que cambia contra ella (día de
   término y actividades que terminan antes o después, que se agregan o que ya no están). Junto a
   los botones, mientras falte algo para activar (nombre, fecha de inicio, motivo), se ve qué falta
   y se va marcando conforme se llena; con todo listo, desaparece. Se guarda como borrador o se
   activa.

**Fecha de inicio.** Para activar hace falta. Se toma del archivo cuando la trae; si no, se propone la
de la revisión vigente; si tampoco hay, se elige sin teclear cualquier día en el calendario del
mes, siempre a la vista junto a los datos (semanas de lunes a domingo; se recorre con el teclado). Arriba, el calendario dice qué fecha elige (Inicio o
Fin) y el día bajo el puntero lo anuncia. Con la fecha se ven el día de inicio y el de término
del programa, con sus días entre ambos, y el calendario marca el periodo que abarca. Sin fecha se
puede guardar como borrador. Al activar un borrador desde la tarjeta se elige igual.

**Fin.** Sale de la fecha de inicio y de los días del programa (hasta el último día en que termina
una actividad). Por [DEC-029](./01-decisiones.md) se puede mover: al elegir «Fin» sobre el
calendario, este elige el último día y el programa se estira o se acorta en proporción (cada actividad con
su holgura y su avance, y los periodos) sin mover el inicio; si todavía no hay inicio, se calcula
hacia atrás con los días del programa. A un clic están los días del archivo y 7, 15 o 30 días más.
No baja de un día por periodo. Lo que cambia contra la vigente se cuenta con el programa ya estirado,
y el programa guardado lleva una nota que dice de cuántos a cuántos días pasó. El fin de una revisión
vigente se mueve subiendo una revisión nueva con su motivo (DEC-027); al activar un borrador desde
la tarjeta solo se elige el inicio.

Cada revisión se guarda con su número (1, 2, 3… por programa), el archivo original y su SHA-256.

### Ciclo de vida

Por [DEC-027](./01-decisiones.md), lo que ya se usó para medir no se borra: la desviación contra
programa sale del "programado a la fecha" de la revisión vigente.

| Revisión | Qué es                                                                      | Qué se puede hacer                                                  |
| -------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Borrador | Guardada, todavía no cuenta. Una por programa: subir otra la reemplaza      | Activarla (fecha de inicio y, si hay vigente, motivo) o descartarla |
| Vigente  | Contra la que se mide el campo. Una por programa; la primera es la original | Reemplazarla con una revisión nueva, con motivo; cerrar el programa |
| Anterior | Estuvo vigente y otra la reemplazó; la primera de ellas es la línea base    | Verla en el historial                                               |

- **Eliminar** un programa solo se puede si nunca tuvo una revisión vigente; se borra con sus
  archivos. Descartar el único borrador de un programa así también lo elimina.
- **Cerrar** un programa que ya estuvo vigente: "concluido" cuando su trabajo terminó o "sin efecto"
  cuando se canceló o lo sustituye otro. No debe tener un borrador pendiente. Queda de solo lectura:
  se ve su última revisión vigente y su historial, y ya no recibe revisiones.
- Mientras hay un borrador sobre una revisión vigente, la tarjeta lo avisa con un enlace para verlo;
  desde el borrador se activa o se descarta.
- El historial de revisiones lista número, estado, fecha, archivo, motivo y si cuadraron las sumas.

La página dibuja la revisión en vista: Gantt y curva S programada y, debajo, **Qué toca hoy**, la
lectura del programa contra el día de hoy para el residente. Arriba dice qué día del programa es y
cuánto debería llevar el programa a hoy (porcentaje y, con costos, importe). Luego, en dos columnas,
lo que está **en curso** (cuánto debería llevar cada actividad al cierre de hoy, en una barra, y
cuántos días le quedan) y lo que **arranca en los próximos 14 días** (en cuántos días, sus fechas, su
duración y su holgura), para preparar cuadrillas y material; primero las críticas. "Más adelante" y
"Terminadas según el programa" van plegadas. Cada actividad está en un solo grupo. Sin fecha de inicio
no hay "hoy" y la sección lo dice. "Hoy" es el día de la Ciudad de México, no el de UTC. Lo que
debería llevar no es lo que lleva: el avance real llegará con los reportes de campo. Esta sección
reemplaza la tabla plegada "Ver las actividades como tabla", que repetía el Gantt en texto.

Debajo del Gantt no hay tarjetas: hasta el 2026-12-09 había una de ruta crítica y otra de costo por
partida, pero repetían lo que ya dicen las barras rojas y la columna COSTO, así que se quitaron. Las
filas no llevan etiqueta "Crítica": la barra en rojo y la leyenda ("Ruta crítica (n)") lo dicen. "Hoy"
va en una franja propia bajo los periodos, sobre su línea, para no encimarse con los porcentajes de
las barras. Arriba, el programa dice cuándo termina y en cuántos días ("Termina el 20 ago 2027 · 254
días") y la línea de la revisión dice solo su número y desde cuándo; el archivo queda en el historial.
No hay botón de exportar mientras no genere un archivo de verdad.

Los programas se guardan por obra ([DEC-030](./01-decisiones.md)): la página lee la obra en vista del
selector de la barra. Sin ninguna obra, la página pide darla de alta antes de subir un programa.

Hasta el 2026-12-08 la página mostraba también tarjetas de demostración (ventana de fraguado y
curado, costos y precios unitarios, explosión de insumos) con cifras que no salían del programa y no
cuadraban con él. Se quitaron: los precios unitarios y los insumos llegan con el presupuesto
([DEC-003, DEC-010](./01-decisiones.md)), y el fraguado y curado con los colados registrados en
campo.

El Gantt nunca recibe el Excel: recibe el programa normalizado de abajo. Por eso el mismo componente
servirá cuando el programa venga de la API, de una plantilla Duspine, de MS Project o de Dosp.

## El formato que se lee: barras pintadas por periodo

Es el formato de la muestra (práctica de CETIS 112, Módulo V: 15 partidas, 200 días en 10 periodos de
20). El lector está en `webRose/src/features/schedule/lib/painted-bars.ts`.

| Pieza        | Cómo se reconoce                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| Encabezado   | Una celda ACTIVIDAD, CONCEPTO, PARTIDA o DESCRIPCIÓN con DURACIÓN, COSTO, IMPORTE o MONTO en la misma fila      |
| Calendario   | En esa fila, periodos en días ("1-20", "1 a 20"), en semanas ("S1", "Semana 2") o fechas a pasos iguales        |
| Actividad    | Cada nombre bajo el encabezado, hasta la fila SUMAS o TOTAL; ocupa las filas que combina su nombre              |
| Barra        | Celdas con relleno sólido. El color con el que empiezan casi todas es ejecución; el que suele seguirle, holgura |
| Avance       | Números sobre la barra (0.6 o 60): avance acumulado al cierre del periodo donde están, o al fin de la actividad |
| Comprobación | La fila SUMAS: el importe de cada periodo se recalcula con costo × avance y se compara                          |
| Fecha        | La primera de un calendario fechado; si no, FECHA DE INICIO o INICIO DE OBRA con la fecha a su lado o debajo    |

Cada periodo abarca sus celdas combinadas. Una semana son 7 días; un calendario fechado ("04/01/2027"
o fecha de Excel) toma el paso entre sus dos primeras fechas, y meses de largo distinto no se leen. La
etiqueta de la fecha también puede ser INICIO DE LOS TRABAJOS.

Con la muestra, las diez sumas por periodo cuadran (la mayor diferencia es de $0.0003) y la curva da
6.23 % → 100 %, igual que el archivo.

Lo que este formato no trae, y cómo se resuelve:

- **Fechas.** Solo días 1 a 200, y la muestra no trae fecha de inicio: se elige en el paso de datos.
  Cuando el archivo la trae, en una celda o como fechas del calendario, se reconoce como número de
  serie de Excel, `aaaa-mm-dd` o día/mes/año. Sin ella el Gantt se muestra en días y el programa solo
  se guarda como borrador. Se cuentan días naturales (ver Q-10).
- **Plantilla.** El paso del archivo ofrece `webRose/public/plantilla-programa-de-obra.xlsx`: siete
  partidas de ejemplo en 80 días, la celda de la fecha de inicio vacía y una hoja que explica cómo
  llenarla. El lector la lee tal cual (lo comprueba una prueba). Si un archivo no se puede leer, el
  aviso la vuelve a ofrecer.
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

| Tabla                         | Qué guarda                                                                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schedule_programs`           | Los programas de cada obra: obra, nombre (único dentro de la obra), fecha de alta y, si se cerró, cuándo y por qué (`closed_at`, `closed_reason`)                                 |
| `schedule_program_revisions`  | Las revisiones de cada programa: número, estado (`status`), cuándo quedó vigente (`activated_at`), motivo (`reason`), archivo original, SHA-256, calendario, avisos, comprobación |
| `schedule_program_activities` | Una fila por actividad de cada revisión, en orden                                                                                                                                 |

Una base guardada antes de DEC-020 (un solo programa por obra) se actualiza sola al abrirla: las
revisiones de cada obra quedan, con sus números, en un programa llamado «Programa general». Una
anterior a DEC-027 (sin estados) también: la última revisión de cada programa queda vigente si tiene
fecha de inicio y en borrador si no; las demás quedan como anteriores. Índices únicos parciales
cuidan que cada programa tenga a lo más una vigente y un borrador.

Son una propuesta para el esquema de Postgres, no una decisión: el responsable de la API decide nombres
y endpoints. Cuando exista el endpoint, solo cambian `getProgramView`, `submitProgramFile` y
`changeProgram` (activar, descartar, cerrar y eliminar) del feature `schedule`.

## Programa en el espacio vinculado

La escala del Gantt comparte fechas entre las filas. Ajustar muestra el intervalo completo.
Las ampliaciones 2× y 4× dan espacio para trabajar en periodos cortos. Arrastra una barra para
mover la actividad o su extremo derecho para cambiar la duración. Con la barra enfocada, usa
las flechas horizontales para moverla y Mayús con flechas para ajustar su duración. También se
puede abrir el editor directamente. Los hitos no tienen duración.

Antes de guardar, revisa las fechas propuestas, la repercusión sobre las sucesoras y el fin de
obra. Escape descarta el borrador. La consulta «Si Acero se retrasa dos días, ¿qué cambia?»
en Dosp estima el impacto sin publicar cambios.

La aplicación móvil abre la agenda por prioridad y fecha. En el detalle se puede revisar una
fecha objetivo, comprobar las dependencias inmediatas y aplicar o descartar. Si la nueva
fecha exige desplazar otras actividades, usa la vista previa del Gantt en la web.

### Vínculos y escenarios

Selecciona **Vincular actividades**, elige primero la predecesora y después la sucesora por
nombre o barra. Revisa el fin de obra, la ruta crítica y las fechas afectadas antes de confirmar.
Para quitar un vínculo elige el mismo par en el mismo orden. Escape cancela la selección.
Las flechas del Gantt conectan las barras visibles en escritorio. El editor conserva la lista
completa de predecesoras y los desfases aunque un filtro o la página oculte alguna barra.

Desde **Comparar fechas** puedes comparar una alternativa con las dependencias y los
calendarios vigentes. Selecciona **Salir** para volver sin sustituir las fechas del programa.

### Selección de actividades importadas

En el programa vinculado, revisa la fecha de cada fila y desmarca las actividades que no quieras
incorporar. Los nombres que ya existen se omiten. Si falta una predecesora, incluye su fila o
desmarca la sucesora antes de continuar. No se conectan actividades solo por coincidir el nombre.
Para Excel se conservan los vínculos fin a inicio con desfase entero entre −365 y 365 días.
La vista previa indica cuántas relaciones se omitieron y muestra los ajustes de fecha.
Cancelar la importación descarta la selección sin cambiar el programa.

### Trabajo en el programa vinculado

En **Gantt**, las barras y las actividades comparten fila. En tabletas estrechas, cambia a
**Tabla** para asignar responsables y entrar a Campo. La tabla incluye inicio, predecesoras,
avance y diferencia en días naturales respecto al fin de la línea base. El signo positivo indica
retraso. Al plegar un frente se ocultan sus filas sin cambiar la selección ni las dependencias.

Para capturar una serie, escribe en **Añadir actividad** y pulsa Intro. Se conservan responsable
y fecha para la siguiente fila. Los filtros siguen activos y pueden ocultar la actividad añadida.

Abre el nombre de una actividad con fecha y despliega **Dosp · Simular retraso**. El cálculo usa
las fechas guardadas, incluso si estás editando un borrador. Cambiar los días de simulación no
publica cambios. Escape cierra el panel y descarta el borrador.

### Programa local y revisiones

En la vista local, **Plan de trabajo** se abre al entrar al programa. Al consultar una revisión
anterior se pliega para priorizar el documento original. Arrastra una barra o usa las flechas
izquierda y derecha para proponer un cambio. Mayús con las flechas ajusta la duración.
Revisa el efecto en las sucesoras antes de confirmar una versión. Si no hay fecha de arranque,
la regla muestra días relativos. Los datos del plan local y del vinculado se mantienen separados.

### Programa en el navegador

El acceso normal a Programa usa el almacenamiento de este navegador para la obra. El archivo
Excel se procesa en el dispositivo. Si el libro no indica el comienzo, selecciona la fecha de
arranque antes de elegir el archivo. Revisa las filas y confirma la selección. La navegación entre
Gantt, Tabla, Tablero y Calendario conserva la obra y los filtros. El calendario agrupa por fecha
de fin y el tablero por estado. Una actividad programada no implica que haya avance aprobado.

**Guardar filtro** aparece tras buscar o filtrar. **Mis vistas** recupera esa combinación y la
vista utilizada. **Guardar fechas actuales** conserva los vencimientos. Al desplazar una selección
puedes guardar la propuesta sin aplicarla. **Comparar fechas** permite revisar el impacto antes de
cambiar la programación. Los escenarios no guardan responsables, cantidades ni calendarios.

El almacenamiento depende del perfil y origen web. No borres los datos del navegador si necesitas
conservar la obra. No hay sincronización entre dispositivos en esta modalidad. El selector
**Obras locales anteriores** da acceso al planificador anterior y sus versiones sin migrarlas.
La conexión de desarrollo con el emulador utiliza un almacén independiente.

Para llevar fechas a la app, filtra o selecciona actividades y abre **Copiar fechas para la app**.
Se exportan hasta 100 nombres con fecha de fin. En Plan → Crear tarea → Importar CSV revisa
las filas antes de agregarlas. Esta transferencia puntual no incluye responsables, vínculos,
avance ni adjuntos. Los duplicados requieren revisión.

### Revisión y trazado en el Gantt

La revisión de Dosp identifica actividades abiertas bloqueadas, vencidas, sin fecha o con fin
posterior a la línea base. Prioriza la ruta crítica y muestra hasta cinco accesos directos.
**Por revisar** reúne la lista completa. Una actividad terminada queda fuera de esta revisión.

**Ampliar cronograma** deja fijos los nombres y libera espacio para las barras. La línea vertical
marca el día local. La escala semanal comienza los lunes. Al arrastrar en una fila sin fecha
se propone un intervalo con los días laborables de su calendario. Revisa el inicio, el fin y
las sucesoras antes de guardar. También puedes abrir la actividad con el teclado y editar fechas.

### Decisiones desde la agenda móvil

En **Revisión**, Dosp reúne actividades abiertas sin fecha, bloqueadas, vencidas o posteriores
a la línea base. Al abrir una actividad programada puedes simular uno, tres o siete días de
retraso sin modificar la agenda. Para reprogramar, elige **Fecha objetivo**. La propuesta
muestra el fin anterior y nuevo de cada sucesora que debe moverse. Respeta los calendarios y las
esperas, conserva la holgura disponible y no mueve trabajo terminado. Solo quien administra la
obra puede aplicar la propuesta. **Descartar fecha** mantiene el programa anterior.

En el entorno de desarrollo vinculado, la confirmación se replica a la web. El estado **Al día**
indica que terminó el intercambio. Fuera de ese entorno los cambios permanecen en el dispositivo.

Al editar fechas en el inspector, Programa muestra el cambio en la entrega y compara el fin
actual y propuesto de cada sucesora afectada. Cancelar conserva las fechas compartidas.
Al guardar, el navegador inicia el envío sin esperar a la siguiente consulta periódica.
«Al día» indica que no quedan operaciones pendientes de envío en ese navegador.
