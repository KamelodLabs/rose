# Decisiones

Registro vivo de lo que está decidido. Cada decisión tiene un ID permanente. Si una decisión cambia,
se agrega una nueva que la reemplaza y la anterior se marca como reemplazada; ninguna se borra.

## Registro

| ID      | Área              | Decisión                                                                                                                                                                                                                                                                     | Fuente                      |
| ------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| DEC-001 | Mercado           | Constructoras y contratistas privados en México; la obra pública es expansión futura                                                                                                                                                                                         | Etapa 01                    |
| DEC-002 | Usuarios          | Acceso operativo hasta el cabo: el cabo usa la app y envía lo ejecutado a revisión. Los obreros se registran sin cuenta obligatoria                                                                                                                                          | Etapa 01                    |
| DEC-003 | Costos            | Importar presupuestos existentes y controlar su ejecución, sin construir un motor propio de precios unitarios                                                                                                                                                                | Etapa 01                    |
| DEC-004 | Plataformas       | Web y móvil, con arquitectura offline-first                                                                                                                                                                                                                                  | Etapa 01                    |
| DEC-005 | Monetización      | SaaS por suscripción, con opciones empresariales                                                                                                                                                                                                                             | Etapa 01                    |
| DEC-006 | Diseño            | Profesional, minimalista, moderno y con identidad propia                                                                                                                                                                                                                     | Etapa 01                    |
| DEC-007 | Plataforma        | Supabase como base de datos (Postgres), login y almacenamiento de archivos, por costo y facilidad                                                                                                                                                                            | Encargado, 2026-12-03       |
| DEC-008 | Tipo de obra      | Obra pública y privada usan el mismo modelo de datos. Licitaciones y trámites externos no pasan por Duspine                                                                                                                                                                  | Encargado, 2026-12-03       |
| DEC-009 | Avance financiero | Se miden por separado el costo ejercido y el monto cobrado, porque son distintos                                                                                                                                                                                             | Encargado, 2026-12-03       |
| DEC-010 | Importación       | Dos formatos de presupuesto: el del programa de precios unitarios que usen (probablemente OPUS, ver Q-02) y Excel/CSV                                                                                                                                                        | Encargado, 2026-12-03       |
| DEC-011 | Alertas           | Llegan como notificación push normal de la app Duspine. Sin SMS y sin pantalla completa tipo "alerta sísmica"                                                                                                                                                                | Encargado, 2026-12-03       |
| DEC-012 | Externos          | Al salir de una obra, una persona elige borrar sus datos o conservar su cuenta. Borrar sus datos no borra lo que compartió con la constructora                                                                                                                               | Encargado, 2026-12-03       |
| DEC-013 | IA                | Transcripción y otras tareas con modelos especializados (Grok, GPT). Se acepta enviar datos a varios proveedores externos                                                                                                                                                    | Encargado, 2026-12-03       |
| DEC-014 | Equipo            | La API se desarrolla en este repo, en `apiRose` (Go), a cargo de otro integrante del equipo                                                                                                                                                                                  | Equipo de front, 2026-12-03 |
| DEC-015 | Diseño            | El diseño actual de web y móvil, con el inicio de Dosp, está aprobado. Las referencias visuales de la Etapa 01 (§11.1) sirven para patrones de uso, no de estilo                                                                                                             | Equipo de front, 2026-12-01 |
| DEC-016 | Navegación web    | Resumen sale del menú: el resumen de la obra lo da Dosp. Drive se llama Evidencia (`/evidencia`)                                                                                                                                                                             | Equipo de front, 2026-12-07 |
| DEC-017 | Programa de obra  | Al subir el Excel del programa, Duspine dibuja el Gantt y la curva S sin capturar nada a mano. Es la siguiente vista que se construye. Primer formato: barras pintadas por periodo; lo leído se revisa antes de guardar ([05-programa-de-obra.md](./05-programa-de-obra.md)) | Junta, 2026-12-07           |
| DEC-018 | Datos temporales  | Mientras `apiRose` no tenga los endpoints, los datos de webRose viven en un SQLite local (`webRose/.data/`), detrás del `api/` de cada feature, en lugar de datos de demostración. Empieza por el Programa; los demás módulos pasan conforme se trabajen                     | Equipo de front, 2026-12-07 |

## Cómo se leen juntas

- **DEC-001 y DEC-008 no chocan.** Primero se vende a obra privada, pero el modelo de datos no se
  separa por tipo de obra. La bitácora de Duspine es operativa: no sustituye a la bitácora
  electrónica oficial de obra pública, BESOP (Etapa 01 §9.4).
- **DEC-003 y DEC-010.** Los precios unitarios se importan y se consultan; Duspine no calcula
  matrices propias (P2 en la Etapa 01).
- **DEC-012 y Etapa 01 §10.2.** Una persona tiene una sola identidad para todas las constructoras, y
  los datos de cada constructora son de la constructora. Al salir de una obra, la persona pierde los
  permisos y sus registros se quedan en la obra.
- **DEC-013 y Etapa 01 §9.2.** El envío de datos a proveedores de IA está aceptado, pero el aviso de
  privacidad tendrá que nombrarlos (ver Q-07).

## Correcciones al PRD original

| El PRD decía                                                            | Ahora vale                                                                                                 | Por                                       |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Cabos y cuadrillas no usan la app; los supervisores registran por ellos | El cabo usa la app y reporta; los obreros quedan registrados sin cuenta                                    | DEC-002                                   |
| Avisos emergentes "estilo alerta sísmica"                               | Notificación push normal, con confirmación de "enterado" (propuesta)                                       | DEC-011                                   |
| Transcripción con Whisper                                               | Proveedores especializados intercambiables                                                                 | DEC-013                                   |
| Externos conservan "su cuenta e historial de datos"                     | Conservan su cuenta; los registros de la obra son de la constructora                                       | DEC-012                                   |
| Evidencia "inalterable" con "seguridad probatoria"                      | Bitácora operativa con evidencia íntegra y trazable; no se presenta como sustituto de BESOP                | Etapa 01 §9.4–§9.5                        |
| Avance financiero, sin definir                                          | Modelo de cantidades más dinero por separado: costo ejercido y monto cobrado                               | DEC-009, [02-dominio.md](./02-dominio.md) |
| Cuatro tipos de usuario                                                 | Se agregan bodeguero, compras y responsable de costos, más un administrador de la constructora (propuesta) | Etapa 01 §3.2                             |

## Preguntas abiertas

| ID   | Pregunta                                                                                                                                                                          | Qué bloquea                                         | Quién responde              |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------- |
| Q-01 | ¿Supabase en su nube o instalado en el servidor de Dokploy?                                                                                                                       | El despliegue; no el desarrollo local               | Encargado                   |
| Q-02 | ¿De qué programa es el formato propietario (¿OPUS?)? Hacen falta archivos exportados reales                                                                                       | El importador (fase 1)                              | Encargado                   |
| Q-03 | La Etapa 01 cita módulos M01–M28, pero no los lista                                                                                                                               | La trazabilidad de requisito a módulo               | Encargado                   |
| Q-04 | ¿Qué hace Dosp en el MVP? La IA es P1 en la Etapa 01, pero Dosp es la pantalla de inicio de la web                                                                                | Fase 1                                              | Encargado y equipo de front |
| Q-05 | ¿Se aprueba el MVP "del catálogo al campo" de [03-hoja-de-ruta.md](./03-hoja-de-ruta.md)?                                                                                         | Fase 1                                              | Encargado                   |
| Q-06 | `RUTA CRITICA.dwg` no se pudo leer; hace falta exportarlo a PDF o DXF                                                                                                             | Reglas del programa de obra (fase 2)                | Encargado                   |
| Q-07 | Revisión jurídica: datos personales enviados a proveedores de IA y aviso de privacidad                                                                                            | Lanzamiento con clientes reales                     | Encargado                   |
| Q-08 | Si alguien borra su cuenta, ¿su nombre sigue en los registros que firmó? Propuesta: sí; se borran sus datos de contacto, porque sin autor la bitácora pierde valor como evidencia | El esquema de personas (fase 0)                     | Encargado                   |
| Q-09 | Programas de obra reales de las constructoras (OPUS, Neodata, MS Project o Excel propio). La única muestra es una práctica escolar                                                | Lector de programas más allá de las barras pintadas | Encargado                   |
| Q-10 | ¿Los programas cuentan días naturales o hábiles (lunes a sábado)? Hoy se asumen naturales                                                                                         | Las fechas del Gantt                                | Encargado                   |

## Cómo agregar una decisión

1. Usa el siguiente ID libre, con fecha y fuente.
2. Si reemplaza otra, escribe "Reemplaza DEC-0xx" y marca la anterior como "Reemplazada por DEC-0yy".
3. Cuando se aprueba un punto de visto bueno (P-xx) de
   [04-plataforma-fase-0.md](./04-plataforma-fase-0.md), se registra aquí como decisión.
