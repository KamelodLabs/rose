# Producto Duspine

Esta carpeta reúne qué vamos a construir y por qué. Sale del análisis del PRD original, del documento
de investigación del equipo ("Etapa 01: Investigación y fundamentos", v1.0) y de las respuestas del
encargado del proyecto. Estado: 2026-12-07.

## Qué manda sobre qué

1. [01-decisiones.md](./01-decisiones.md): decisiones aprobadas. Mandan sobre todo lo demás.
2. El documento de investigación Etapa 01. Vive fuera del repo; aquí solo se resume lo que afecta al
   producto y se cita por sección (por ejemplo, "Etapa 01 §4.2").
3. [prd-original.md](./prd-original.md): el PRD original, sin cambios. Donde choca con las
   decisiones, pierde.

## Archivos

| Archivo                                              | Léelo cuando quieras...                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [01-decisiones.md](./01-decisiones.md)               | Saber qué está decidido, qué corrige al PRD y qué sigue abierto                                  |
| [02-dominio.md](./02-dominio.md)                     | Usar los términos correctos y entender roles, cantidades, bitácora, trabajo sin señal y permisos |
| [03-hoja-de-ruta.md](./03-hoja-de-ruta.md)           | Saber en qué orden se construye y qué entra en el MVP                                            |
| [04-plataforma-fase-0.md](./04-plataforma-fase-0.md) | Construir la API y conectarla con web y móvil (propuesta pendiente de visto bueno)               |
| [05-programa-de-obra.md](./05-programa-de-obra.md)   | Saber cómo se lee el Excel del programa y qué recibe el Gantt                                    |
| [prd-original.md](./prd-original.md)                 | Leer el PRD tal como llegó                                                                       |

## Quién hace qué

| Área                                                | Responsable            |
| --------------------------------------------------- | ---------------------- |
| Producto y decisiones                               | Encargado del proyecto |
| Web, móvil y diseño (diseño aprobado el 2026-12-01) | Equipo de front        |
| API (`apiRose`) y su conexión con web y móvil       | Responsable de la API  |

## Para el agente del responsable de la API

1. Lee `AGENTS.md` en la raíz del repo; sus reglas aplican a todo lo que sigue.
2. Lee este README y después 01, 02 y 04, en ese orden. El 03 da el contexto de las fases.
3. Revisa los puntos de visto bueno P-01 a P-05 en
   [04-plataforma-fase-0.md](./04-plataforma-fase-0.md#puntos-de-visto-bueno). Para cada uno,
   apruébalo o propón un cambio con su razón. Nada de eso es definitivo hasta que el responsable de
   la API lo confirme.
4. Registra lo aprobado en [01-decisiones.md](./01-decisiones.md) antes de escribir código, para que
   el front sepa qué esperar.
5. Si una pregunta abierta (Q-xx) bloquea tu trabajo, llévala al encargado del proyecto. No la
   resuelvas suponiendo.

## Consultas de avance y fuentes de Dosp

En el espacio vinculado, «¿Cómo vamos con Acero?» busca la última medición por fecha de esa
actividad. No suma unidades ni toma una incidencia como avance. «¿De dónde sale?» vuelve al
identificador del reporte de la respuesta anterior en ese contexto, aunque hayan llegado reportes
nuevos. Si el reporte ya no está disponible, Dosp lo indica. El vínculo abre el registro actual,
no una copia histórica del valor.

Para ensayos locales, usa una carpeta nueva en `DUSPINE_LOCAL_DIR`, una ruta SQLite exclusiva
en `DUSPINE_DB_PATH` y un identificador alfanumérico único en `EXPO_PUBLIC_DUSPINE_SANDBOX`.
Este último separa los archivos de estado nativos. No sustituye el aislamiento del espacio web.
Sin esa variable, la aplicación conserva las rutas habituales.

### Buscar y organizar la jornada en una obra vinculada

En web, Ctrl K o ⌘ K abre la búsqueda de la obra activa. Elige un tipo para acotar los
resultados sin borrar la consulta. Las flechas recorren coincidencias y Enter abre la selección.
La búsqueda muestra tandas de 30 y cuenta todas las coincidencias de cada tipo.

En móvil, Jornada reúne los bloqueos abiertos, las actividades sin fecha y los vencimientos
hasta hoy. «7 días» anticipa los vencimientos de mañana a una semana, salvo los bloqueos,
que siguen en Pendientes. «Terminadas» abre el plan para consultar la actividad. Los cierres
quedan fuera de las recomendaciones de trabajo pendiente de Dosp en Inicio.

En Campo móvil, el botón de guardado indica qué falta y permanece junto al teclado.
Tras guardar, «Abrir en bitácora» recupera el reporte por su identificador. Escribir otro
avance permite guardar un registro nuevo. En ambas plataformas, la fuente de Dosp muestra
el estado actual de revisión del registro vinculado. Una medición pendiente puede aparecer
en el resumen antes de que la apruebe un revisor.

En Plan móvil, puedes asignar a un responsable al crear la actividad o desde su ficha.
El nombre de una persona existente conserva su perfil. Un nombre nuevo crea un perfil de
ejecución en la obra sin enviar mensajes. Si hay una invitación pendiente con ese nombre,
resuélvela en Dosp antes de asignar.

Las fotos de un reporte se pueden consultar desde el hilo de Dosp o la bitácora.
El visor conserva la actividad, la nota, el autor y la fecha del registro. En web, usa
las flechas para recorrer las fotos y Escape para volver al hilo. En móvil, usa los
controles de aumento, arrastra la toma y vuelve con «Cerrar foto». Los PDF se abren
por separado en la ficha del reporte.

### Agenda de obra

En Alertas, el perfil personal puede crear un aviso, vincularlo con una actividad y cambiar
su fecha, hora local o frecuencia. Si el aviso cambia mientras se edita, se conserva la
versión recibida y el formulario avisa antes de guardar. Completar un aviso recurrente
avanza una fecha de la serie. Los avisos futuros aparecen en Inicio móvil y Dosp puede
consultar hora y actividad. Estos avisos se consultan dentro de la aplicación.

### Evidencia de resolución en obra

Al atender una incidencia, el responsable puede vincular un registro con foto o PDF de la misma actividad. El motivo se conserva con la autoría y la referencia al registro original. Supervisión puede abrirlo desde el historial antes de verificar y cerrar. El vínculo no duplica el archivo ni aprueba el reporte. Una incidencia que vuelve a abrirse conserva los ciclos anteriores.

Dosp distingue el estado de una incidencia del cálculo hipotético de impacto. La consulta de estado cita primero los bloqueos vigentes, muestra la última decisión y separa la revisión del registro vinculado. Al reabrir, la evidencia del ciclo anterior permanece en el historial.

En Informes, una devolución permite crear una versión corregida del mismo período con una aclaración obligatoria. La nueva versión incorpora los registros actuales y conserva la referencia a la anterior, su decisión y sus fuentes. Cada versión se revisa por separado.

La navegación web reúne Operación y Gestión desde cualquier sección, incluido Dosp. En tableta usa una barra lateral compacta con etiquetas y en teléfonos ofrece el Menú de obra en el encabezado además de los accesos inferiores.

En la web, Mis obras busca por nombre o primera actividad sin distinguir acentos. Favoritas y las cinco últimas obras seleccionadas se guardan en el navegador. Una obra favorita no se repite en Recientes. Al cambiar de obra se conserva la sección y se descarta el enlace a la actividad o registro anterior.

En Android e iOS, Mis obras separa la selección del alta. Busca por nombre o primera actividad y ordena primero las favoritas del dispositivo y luego las recientes. La selección conserva la actividad de cada obra.

Campo web permite cancelar, repetir y corregir el dictado antes de incorporarlo a la nota. En desarrollo local compatible, usa el mismo reconocedor del equipo que Expo Go, con un límite de 30 segundos. Si se usa el reconocimiento del navegador, se advierte del posible procesamiento en línea antes de iniciar la captura. Añadir el texto no guarda el reporte.
