# Dominio

Cómo funciona una obra en Duspine: términos, roles, cantidades, bitácora, trabajo sin señal y
aislamiento entre constructoras. La fuente principal es la Etapa 01 (§3 a §10), junto con
[01-decisiones.md](./01-decisiones.md).

## Glosario

Los términos se usan igual en la interfaz, los documentos y la base de datos (Etapa 01 §4.1). La
columna "Identificador" es una propuesta para el código, en inglés como el resto del repo; la confirma
el responsable de la API (P-02). Los términos marcados con \* se agregaron en este análisis.

| Término              | Definición operativa                                                        | Identificador          |
| -------------------- | --------------------------------------------------------------------------- | ---------------------- |
| Constructora\*       | Empresa cliente de Duspine; dueña de sus datos                              | `organization`         |
| Proyecto (obra)      | Unidad principal de gestión de una obra                                     | `project`              |
| Frente               | Área o segmento de ejecución de la obra                                     | `work_front`           |
| Partida              | Agrupación de conceptos relacionados                                        | `budget_section`       |
| Concepto de obra     | Trabajo medible con descripción, unidad y cantidad                          | `work_item`            |
| Precio unitario      | Importe de una unidad del concepto                                          | `unit_price`           |
| APU                  | Análisis de precio unitario                                                 | `unit_price_analysis`  |
| Insumo               | Material, mano de obra, equipo u otro recurso necesario                     | `resource`             |
| Explosión de insumos | Desglose agregado de recursos requeridos                                    | `resource_breakdown`   |
| Actividad            | Trabajo incorporado al programa de ejecución                                | `activity`             |
| Tarea                | Acción concreta asignada a un responsable                                   | `task`                 |
| Cuadrilla\*          | Grupo de obreros a cargo de un cabo                                         | `crew`                 |
| Obrero\*             | Persona registrada sin cuenta obligatoria                                   | `worker`               |
| Generador de obra    | Registro que sustenta cantidades ejecutadas                                 | `quantity_record`      |
| Línea base           | Versión aprobada del programa o del presupuesto                             | `baseline`             |
| Ruta crítica         | Secuencia de actividades que determina la fecha de terminación              | `critical_path`        |
| Holgura              | Margen disponible sin afectar un hito o plazo                               | `total_float`          |
| Curva S              | Avance acumulado a través del tiempo                                        | `s_curve`              |
| Estimación           | Valuación de trabajos ejecutados conforme al contrato. No es un presupuesto | `progress_billing`     |
| Anticipo             | Importe entregado antes para financiar trabajos                             | `advance_payment`      |
| Amortización         | Aplicación progresiva del anticipo conforme al contrato                     | `advance_amortization` |
| Bitácora             | Registro de acontecimientos y comunicaciones relevantes                     | `log_entry`            |
| Incidencia           | Evento que requiere seguimiento, corrección o decisión                      | `issue`                |
| Orden de cambio      | Modificación autorizada del alcance, costo o plazo                          | `change_order`         |
| Finiquito            | Conciliación final de obligaciones y saldos contractuales                   | `closeout`             |
| Anuncio\*            | Aviso de gerencia hacia campo, con confirmación de "enterado"               | `announcement`         |
| Alerta de riesgo\*   | Aviso que genera el sistema o Dosp al detectar un riesgo                    | `risk_alert`           |

"Estimación" no se traduce como `estimate`: en inglés esa palabra significa presupuesto y causaría
confusión con el catálogo contratado.

## Roles

| Rol                                | Ámbito                                     | Usa la app     | Necesidad principal (Etapa 01 §3.2)                           | Identificador               |
| ---------------------------------- | ------------------------------------------ | -------------- | ------------------------------------------------------------- | --------------------------- |
| Dueño o gerencia                   | Constructora, todas sus obras              | Web            | Ver qué obras se desvían en costo u operación sin desplazarse | `owner`                     |
| Administrador de la constructora\* | Constructora                               | Web            | Dar de alta obras, invitar personas y asignar roles           | `admin`                     |
| Superintendente                    | Una o varias obras                         | Web y móvil    | Ver qué requiere autorización y qué está bloqueado            | `superintendent`            |
| Residente                          | Obra; puede haber varios, por especialidad | Móvil y web    | Preparar la semana: actividades, materiales y recursos        | `resident`                  |
| Cabo de oficio                     | Obra                                       | Móvil          | Registrar lo ejecutado y enviarlo a revisión                  | `foreman`                   |
| Bodeguero                          | Obra                                       | Móvil          | Registrar entradas, salidas y diferencias de material         | `warehouse`                 |
| Compras                            | Constructora u obra                        | Web            | Recibir solicitudes autorizadas y confirmar la recepción      | `purchasing`                |
| Responsable de costos              | Constructora u obra                        | Web            | Reutilizar el presupuesto existente sin volver a capturarlo   | `cost_control`              |
| Obrero                             | Obra                                       | No; sin cuenta | Queda registrado en su cuadrilla                              | `worker` (registro, no rol) |

Reglas:

- Una persona puede tener roles distintos en constructoras y obras distintas, con una sola identidad.
- Las membresías tienen fecha de inicio y de fin. Al vencer, o cuando la persona sale, pierde los
  permisos; sus registros se quedan en la obra (Etapa 01 §10.2).
- Los permisos responden a necesidades operativas, a la seguridad y a las políticas de cada
  constructora (Etapa 01 §2.2).
- Los documentos personales (INE, RFC, NSS) nunca son obligatorios (Etapa 01 §9.2).

## Modelo de cantidades

Es el núcleo del producto: une el presupuesto, el campo y el cobro. Por cada concepto se separan cinco
cantidades (Etapa 01 §4.2):

| Cantidad              | Ejemplo: 1,000 m² de muro | Quién la produce                                         |
| --------------------- | ------------------------- | -------------------------------------------------------- |
| Contratada            | 1,000 m²                  | Presupuesto importado, más órdenes de cambio autorizadas |
| Programada a la fecha | 700 m²                    | Programa de obra                                         |
| Ejecutada reportada   | 620 m²                    | Cabo o residente, desde campo                            |
| Ejecutada aprobada    | 580 m²                    | Residente o superintendente, al revisar                  |
| Estimada              | 550 m²                    | Estimación presentada al cliente                         |

Cálculos:

- Avance físico aprobado = aprobada ÷ contratada = 58 %.
- Avance programado = programada ÷ contratada = 70 %.
- Desviación contra programa = 58 % − 70 % = −12 puntos porcentuales. Es el indicador principal de
  avance.
- Propuesta: con varios conceptos, el avance de la obra se pondera por importe (cantidad × precio
  unitario).

Reglas propuestas (control de límites, Etapa 01 H-011):

- Estimada ≤ aprobada ≤ contratada, más los cambios autorizados. Pasar ese límite exige una orden de
  cambio.
- La reportada puede diferir de la aprobada; la diferencia queda registrada con su motivo.

El dinero se lleva aparte (DEC-009). Los pagos son dinero y nunca se confunden con cantidades:

| Importe            | De dónde sale                                                |
| ------------------ | ------------------------------------------------------------ |
| Contratado         | Cantidades contratadas × precio unitario                     |
| Costo ejercido     | Lo que gasta la constructora: compras, mano de obra y equipo |
| Estimado (cobrado) | Estimaciones presentadas o aprobadas por el cliente          |
| Pagado             | Lo que pagó el cliente, considerando anticipo y amortización |

Nota para el front: hoy `Project.deviation` y `describeGap`
(`webRose/src/features/overview/model/overview.ts`) comparan el avance físico contra el financiero. El
indicador principal debe ser físico aprobado contra programado; las comparaciones con dinero se
muestran aparte. Se corrige al conectar datos reales.

## Bitácora y evidencia

- Primero la bitácora operativa. La contractual, con autenticación y conservación formales, es
  expansión futura (Etapa 01 §9.4). No se vende como sustituto de BESOP.
- En la bitácora solo se agregan registros. Una corrección es un registro nuevo que apunta al anterior
  y dice el motivo; el original no se edita ni se borra.
- Cada registro conserva (Etapa 01 §9.5): identificador único generado en el dispositivo, autor, fecha
  de captura del dispositivo, fecha de recepción del servidor, archivo original, hash SHA-256 del
  archivo, historial de correcciones, estado de aprobación, motivo de cambio y ubicación opcional.
- Propuesta: cada registro guarda también el hash del registro anterior de la misma obra, formando
  una cadena. Así se detecta si alguien alteró o quitó un registro después de recibido.
- Límites: un hash demuestra que el archivo no cambió desde que se calculó. No demuestra que la foto
  sea auténtica, que su contenido sea verdadero ni que la fecha del dispositivo sea correcta. Si algún
  día se necesita valor legal fuerte, la vía ligera en México es la constancia de conservación
  NOM-151 (Etapa 01 §9.1).

## Incidencias (DEC-031 a DEC-035)

- Una incidencia es algo de la obra que hay que resolver: una grieta, un material que no llegó, un
  riesgo. Se numera por obra (INC-001) y tiene tipo (calidad, seguridad, retraso, material o diseño) y
  prioridad (normal, alta o crítica).
- Su estado sale de su historia, que sigue la regla de la bitácora: solo se agregan registros. Cada
  registro es reportada, en atención, cerrada, reabierta o una nota. Cerrar pide una foto de cómo
  quedó; reabrir pide el motivo. Una nota se deja en cualquier estado y no lo cambia.
- Cada registro guarda: identificador generado en el dispositivo (enviarlo dos veces lo guarda una
  vez), hora del dispositivo, hora de recepción, nombre del dispositivo, ubicación del dispositivo si
  el navegador la dio (latitud, longitud y precisión) y su nota: los comentarios del reporte, cómo se
  resolvió, por qué se reabre o la nota misma. Una nota se guarda como texto, un bloque por línea:
  `# ` título, `- ` lista, `1. ` lista numerada, `> ` cita; una línea que empieza con una de esas
  marcas sin serlo lleva `\` antes. Cada foto guarda el archivo original,
  su SHA-256, una copia chica para las listas, la hora y el lugar de su EXIF si los trae, y su fecha
  de recepción.
- Una nota puede llevar una marca hecha con el pincel sobre una de las fotos de la incidencia
  (DEC-035): la foto, la tinta (Racing, Glacial o Polar), la forma de la foto (ancho entre alto) y
  sus trazos, cada punto en fracciones de la foto (de 0 a 1, cuatro decimales), para que caiga en el
  mismo lugar a cualquier tamaño. Hasta 24 trazos y 2000 puntos; una nota con marca pide texto. La
  marca se guarda junto con su nota y, como ella, no se edita ni se borra. Se numeran por incidencia,
  en el orden de sus notas.
- Aún no hay autor: llega con el login (Etapa 01 §9.5). Mientras tanto, el dispositivo dice desde
  dónde se registró.
- Por resolver son las que no están cerradas; vencidas, las que no están cerradas y ya pasaron su
  fecha límite. La lista ordena primero por prioridad y luego por la más reciente; las cerradas, por
  su último cambio de estado, el más reciente primero (una nota no las mueve).

## Trabajo sin señal (DEC-004)

| Operación                                        | Sin señal         |
| ------------------------------------------------ | ----------------- |
| Consultar proyectos previamente sincronizados    | Sí                |
| Consultar tareas descargadas                     | Sí                |
| Registrar avances                                | Sí                |
| Capturar fotografías                             | Sí                |
| Grabar audios                                    | Sí                |
| Crear reportes en borrador                       | Sí                |
| Consultar planos descargados                     | Sí                |
| Preparar solicitudes de materiales               | Sí                |
| Confirmar autorizaciones financieras             | Requiere conexión |
| Modificar permisos                               | Requiere conexión |
| Consultar información actualizada de otras obras | Requiere conexión |
| Transcribir audio con IA                         | Requiere conexión |

Fuente: Etapa 01 §10.1. Implicaciones técnicas:

- El dispositivo genera los IDs (UUID) de lo que crea; así un reintento no duplica registros.
- Lo capturado sin señal va a una cola local y se envía al recuperar la conexión. Como en la bitácora
  solo se agregan registros, casi no hay choques.
- Lo que se consulta sin señal (proyectos, tareas, planos) se descarga antes al dispositivo. La app
  muestra qué está al día y cuándo fue la última sincronización.
- Propuesta: donde sí puede haber choques, por ejemplo dos personas moviendo la misma tarea, gana el
  último cambio y queda el historial.
- La transcripción ocurre en el servidor cuando llega el audio.

## Aislamiento entre constructoras

- Una persona, una identidad; puede pertenecer a varias constructoras y obras (Etapa 01 §10.2).
- Todo dato de una constructora lleva su identificador y solo lo ve quien tenga una membresía vigente.
- Propuesta: una solicitud a datos de otra constructora responde como si no existieran (404), para no
  revelar que existen.
- Compartir archivos por enlace o correo (PRD §4.3) cruza esa frontera. Propuesta para la fase 2: el
  enlace vence y queda en el registro de auditoría.

## Datos personales

- Pedir solo lo necesario para la función que se usa (Etapa 01 §9.2).
- Considerar desde el diseño el aviso de privacidad, las finalidades, los derechos ARCO y las
  políticas de conservación y eliminación.
- Los proveedores de IA (DEC-013) reciben datos; el aviso de privacidad debe nombrarlos (Q-07).

## Consultas de avance con Dosp

«¿Cómo vamos?» agrupa los avances registrados por actividad, unidad y estado de revisión.
Cada cantidad representa lo ejecutado en ese registro. Los porcentajes son lecturas y se usa
solo la más reciente de cada grupo. «Último avance» consulta un único registro.
«Solo mi frente» usa las actividades asignadas al perfil activo o la actividad seleccionada
en el espacio personal. Sin selección ni perfil, la web pide precisar el frente.
«¿De dónde sale?» recupera los identificadores citados aunque entren nuevos partes.
Los enlaces abren los registros actuales, cuyo estado de revisión puede haber cambiado.

## Drive y consultas de archivos

La consulta de archivos de Dosp usa el catálogo actual de la obra o actividad. Permite
buscar por nombres, etiquetas, carpeta y autor, filtrar PDF y volver al reporte de origen.
La búsqueda no inspecciona el interior de los adjuntos.

Drive conserva originales de hasta 10 MB por archivo. La captura en Campo mantiene su
selector de fotos y PDF. En web, el visor XLSX permite buscar valores guardados sin ejecutar
fórmulas ni macros. Omite las filas y columnas sin valores y conserva las coordenadas.
Para DWG se inspecciona la cabecera y se busca una miniatura PNG incrustada sin extraer geometría.
El visor DXF admite líneas, círculos y polilíneas rectas en planta del bloque ENTITIES en texto.
Se puede filtrar por capa, ampliar, desplazar y encuadrar. La vista parcial omite otros objetos
y requiere comprobar las cotas en el original. CSV, XER, BC3, IFC y XML
tienen una lectura inicial de texto en UTF-8 de hasta 48 KiB, sin ejecutar contenido.
La descarga conserva los bytes originales. En móvil, los formatos técnicos se recuperan
como copias en una carpeta elegida por el usuario.

## Reprogramar con Dosp

Una propuesta permite revisar las fechas de la actividad y las sucesoras afectadas antes de
confirmar. Se conservan los calendarios laborales, la duración y las esperas de los vínculos.
Al pausar se conserva la fecha editada. Al confirmar se registra cada fecha anterior y nueva
con el identificador de su actividad. Deshacer requiere que todas las fechas afectadas sigan
vigentes y que el programa resultante respete sus dependencias.

### Cantidades disponibles por partida

Costos separa el avance aprobado del pendiente por actividad y unidad. Las lecturas de porcentaje sustituyen la lectura anterior del mismo estado según la fecha del reporte. Las demás cantidades se suman. Una observación, una incidencia o una fotografía sin avance no incrementan la cantidad estimable.

El importe por estimar se limita al avance aprobado en la unidad presupuestada y al volumen contratado. Se descuentan las estimaciones en revisión y aprobadas. Una devolución libera su reserva. Dosp consulta los mismos datos por actividad o para toda la obra. La aprobación de la estimación no acredita un pago.

### Cola de revisión

Control prioriza incidencias abiertas y reportes pendientes. En web, la selección enlaza al reporte y conserva el comentario de revisión por reporte mientras se cambia de fila o filtro en la misma obra y perfil. En Bitácora móvil, Por revisar agrupa los avances y evidencias pendientes u observados y las incidencias abiertas. Cerrados reúne aprobados e incidencias cerradas. Las visitas permanecen en Todo. La revisión móvil requiere un perfil revisor distinto del autor. Las incidencias conservan su propio flujo de verificación.

### Consulta local de documentos en web

Desde Archivos y las respuestas de Dosp, DOCX permite consultar párrafos del cuerpo, BCF los temas y comentarios y ZIP los nombres y tamaños declarados de entradas. Dosp devuelve la primera sección coincidente de cada archivo del alcance seleccionado. Los fragmentos dependen del catálogo disponible al consultar. No equivalen a una copia histórica de la respuesta.

El lector limita las partes XML a 2 MiB en total por documento y los paquetes BCF a 500 temas. No reproduce el formato de Word ni reconstruye el modelo BIM. No ejecuta macros ni solicita vínculos externos. La descarga conserva el archivo original incluso cuando la vista previa falla.

### Precios de catálogos BC3

La consulta en Drive muestra conceptos y precios declarados. En Costos se puede elegir un concepto con una tarifa única en MXN y unidad compatible, revisar la cantidad y guardar la partida. Cambiar una partida existente requiere justificación. Se conserva la referencia al archivo, versión y código en los movimientos. El flujo no convierte divisas, descompone conceptos ni importa mediciones. Los capítulos, tarifas múltiples, precios ambiguos y cantidades con precisión monetaria superior a centavos requieren revisión.

### Marcas sobre fotos de reporte

Cada marca se guarda en una capa independiente del original. Tocar dibuja un círculo y arrastrar crea un trazo. Se almacenan hasta 48 trazos por foto, con autor, fecha y hasta 512 puntos normalizados respecto de la imagen sin márgenes. Cada autor puede deshacer su último trazo si sigue al final de la lista. La descarga original no contiene marcas. El perfil de lectura puede ocultar la capa sin modificarla.

### Volver al contexto de trabajo

La entrada de historial del navegador conserva la consulta, vista, escala y filtro de Programa y las consultas de Evidencia, Control, Campo, Archivos y Costos. Se separan por obra y destino. Los vínculos directos a objetos abren su propia selección, incluso fuera de las primeras 40 filas. La búsqueda global ignora mayúsculas y acentos y reconstruye el índice cuando cambia la obra.
