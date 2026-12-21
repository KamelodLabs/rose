# webRose

Web front end of Duspine (Next 16 + React 19 + Tailwind 4). The standalone workspace and
the paired development workspace run without apiRose (Go).

## Paired development workspace

When the local launcher sets `DUSPINE_LOCAL_ORIGIN` in development, each page renders the
shared workspace instead of the standalone controls. The project switcher can still open
**Obras locales anteriores**. Neither surface is mounted behind the other. Switching modes
does not import or merge projects.

Dosp opens on the latest dated field record in scope. The record links to its evidence.
Use **Historial** to search older exchanges or finish a pending date proposal. Only new
questions enter the live conversation. Paired replies use project data and local rules, not a
remote model. Add images and PDFs in **Campo** or **Archivos**, not in the paired composer.

On narrow screens, management links appear above module headings. Programa keeps each
activity, date, owner, field action and timeline together in one row group. Open the activity
to edit its dates and dependencies; Escape cancels. **Evidencia** puts attachments first;
**Control** prioritizes requests and report decisions. Profiles are local previews, not
authenticated accounts. The remaining standalone feature notes do not imply paired parity.

## Turn on the front end

From the repository root:

```bash
pnpm install                          # first time only
pnpm --filter @rose/webRose dev       # http://localhost:3000, hot reload
```

Open <http://localhost:3000>. If port 3000 is busy, Next picks the next free one and prints it in the
terminal. Stop the server with `Ctrl+C`.

| Task                     | Command (from the repo root)                           |
| ------------------------ | ------------------------------------------------------ |
| Dev server (hot reload)  | `pnpm --filter @rose/webRose dev`                      |
| Dev server, other port   | `pnpm --filter @rose/webRose exec next dev -p 3001`    |
| Tests                    | `pnpm --filter @rose/webRose test`                     |
| Tests in watch mode      | `pnpm --filter @rose/webRose test:watch`               |
| Lint and types           | `pnpm --filter @rose/webRose lint` / `... check-types` |
| Production build         | `pnpm exec turbo run build --filter=@rose/webRose`     |
| Run the production build | `pnpm --filter @rose/webRose start` (after the build)  |

`pnpm dev:start` starts api, web **and** mobile together and stops all of them if one fails (for
example without Go installed). For front-end-only work, use the commands above.

## Routes

| Route        | Screen    | Feature                  |
| ------------ | --------- | ------------------------ |
| `/`          | Dosp      | `src/features/assistant` |
| `/resumen`   | Resumen   | `src/features/overview`  |
| `/programa`  | Programa  | `src/features/schedule`  |
| `/campo`     | Campo     | `src/features/field`     |
| `/evidencia` | Evidencia | `src/features/evidence`  |
| `/alertas`   | Alertas   | `src/features/alerts`    |
| `/asistente` | Asistente | `src/features/assistant` |

`/` is the assistant conversation (orb, opening reading, prepared replies). Its top bar floats
without a bar, so the project switcher and the open alerts stay at the top. `/resumen` and `/asistente` are linked
from it and are not in the main navigation.

## Where to change things

- Screen UI: `src/features/<feature>/components`. Demo data: `src/features/<feature>/api/fixtures.ts`.
- Primitives (button, card, badge, table…): `src/shared/ui`. Colors and type: `src/app/globals.css`.
- Icons: inline glyphs in `src/shared/ui/glyphs.tsx`, rendered by `Icon`; their motions live in
  `globals.css`. Draw new ones with the `svg-animations` skill, see DESIGN.md §4.6.
- Data flow, structure and tests: [docs/monorepo/04-web.md](../docs/monorepo/04-web.md). Design rules:
  [docs/design-system/DESIGN.md](../docs/design-system/DESIGN.md).

## Project workspace

Dosp reads the selected project, activities in force and issue status. It routes local queries by intent, without calling a model. Field and alert records are scoped by project in this browser. They are not synchronized or sent externally.

Resumen shows reports per activity, not an inferred global percentage. Descargar reporte exports the selected local snapshot as plain text.

Review relative finish-day differences below a saved timeline. Crew assignments are browser-local and scoped to the program revision.

Campo records cumulative progress (0–100) for an activity, or a named entry without a program. Alertas supports local resolution and reopening. Drafts survive reload in the same browser and are isolated by project. No outgoing delivery is implied.

Ask Dosp by incident number (INC-001), activity name, or request a report. Actions link directly to the selected incident or a field form; updates require explicit confirmation in that destination.

Use the print action in Resumen for a paper or PDF summary, or download the full text ledger. Select an activity to open Campo or a folio to open its evidence.

Dosp stores local project conversations separately from field entries. Reports cover the last seven calendar days and list current unresolved issues. Reminders use the browser's local clock.

Approved reminders run locally while the selected workspace is open. Missed weekly reports coalesce on next visit. Approval projects alerts into the same journal; undo retracts that local projection.

Dosp's side panel and home share the active project's timeline. Approvals are explicit. Cancelling preserves the draft, and undo does not retract a file already downloaded.

Dosp tools open in the conversation. A field draft needs a note and cumulative progress before entering Campo. The history menu links to unfinished reviews. Current evidence and schedule comparisons reflect the latest loaded workspace, while report text remains an editable snapshot. Connector previews export a local JSON payload only. No transmission, background worker or model is involved.

Use Resumen for project operations. Equipo switches local member simulations; permissions affect team settings, inspection decisions, and estimate reviews, not server security. Control publishes pending items to Alertas. Costos distinguishes approved quantities and costs from pending estimates. The cost catalogue is maintained separately from imported allowance amounts.

Archivos keeps original Files in IndexedDB per project, including Dosp attachments. Reusing a name within a folder appends a version. Browser-supported image, video, audio and PDF files can be previewed. Text including CSV, XER, XML, BC3, IFC and DXF shows a bounded plain-text excerpt only. Other binaries (including DWG, RVT, MPP, XLS, DOCX and archives) support storage, annotations and download only. Upload XLSX through Programa for structured review; vault storage alone does not execute content or interpret a schedule.

Planificar con Dosp (in Programa or the conversation) creates browser-local working editions for the default program revision. Each change previews dates, propagating zero-lag finish-to-start constraints only; milestones occupy one day. The imported baseline remains unchanged. Local editions flow into Dosp, Campo and Resumen; they do not replace the XLSX or recompute the source file’s critical path. Restoring an edition appends a new one.

The current working edition also drives the next-fortnight reading. The original Gantt and source revision comparison stay labeled as the baseline. Consultation mode restricts project edits locally; project selection, personal preferences and the return-to-admin control remain available. This is a UI simulation, not access control or identity verification. Inspection decisions retain unsent comment text with the decision.

In Consulta, Dosp drafts are scoped to the simulated viewer in this browser. They can be downloaded, cancelled and discarded, never approved. Read-only schedule views retain search and filtering. Descargar vista exports all matches, including rows beyond the visible page. The Archivos view shows search and original downloads, not a drop target.

Campo → Importar del móvil and Dosp → Herramientas → Importar del móvil review the same Duspine mobile v1 JSON package. Choose an activity for each mobile task or leave it unlinked. Confirm the destination even if project names match. The journal writes the reviewed batch in one browser storage operation, retaining reported quantities, blocked state, confirmed visits and attachment names, not original files. A task with the same source project and title, or a visit/report with the same project, title and instant, is skipped and flagged if its content differs. There is no automatic synchronization.

Programa → Plan de trabajo → Enviar fechas al móvil exports filtered activity names and due dates, not the entire schedule. Copy the compatible CSV into Importar CSV in the mobile schedule. Use 1–100 distinct task names that do not already exist on the receiving device.

Duspine Section extends the Kamelod product layer with a neutral graphite index and the Glacial signal (#1F4B61 / #9CC6E0). Dosp opens on actual priorities and working dates; the creation form replaces conversation until a project exists. The ledger retains source links instead of estimating progress from missing records.

The project directory separates device-local access previews from profile preferences. Active members and project fronts feed contextual suggestions; custom values remain valid.

Read-only Dosp priorities open the corresponding field search instead of a capture form. Control links select and focus their follow-up after hydration. Mobile incident and evidence counts are journal records, not percentages; their source key, note and attachment names stay intact on import.

Dosp uses the original Glacial grain assets in a bounded workspace. Native placeholder text remains crisp. File-operation signs follow IndexedDB open, read and write work; no minimum delay is added. History search is scoped to visible project messages. Counts open their exact source rows without navigating away; switching schedule views retains search and filters.

In a paired workspace, Archivos indexes document versions and field attachments in place.
Search spans the original name, display name, annotation, tags, source report, activity,
responsible person and Dosp references. Metadata changes do not rename the original file.
A document series uses its original filename, folder and activity; moving the series preserves
its earlier revisions. Comparison checks encoded content and exposes the two previews, not a
semantic diff. IndexedDB holds the last saved replica; this is not an offline app-shell guarantee.

Programa accepts single-project MSPDI XML, Primavera P6 XML and XER files up to 8 MB with
up to 5,000 activities and 10,000 links. Preview uses Project start and finish, P6 planned
dates or XER target dates. Imported spans use calendar days. Only zero-lag finish-to-start
links are mapped. Review omissions, repeated names and date adjustments before applying.
The most recent import can be undone in the same view while the project remains unchanged.
Drive stores original files separately. Dosp can search activity names, IDs and dates in
these exchange formats. Binary MPP is stored for download and needs XML export for analysis.

### Modelos de obra

Drive usa [web-ifc 0.0.81](https://github.com/ThatOpen/engine_web-ifc) bajo
[MPL 2.0](https://www.mozilla.org/MPL/2.0/) sin modificaciones. Un trabajador
local procesa IFC durante un máximo de 45 segundos. WebGL 2 representa hasta
15 000 mallas triangulares y tres millones de índices. Se leen hasta 20 000
relaciones directas y 50 propiedades simples por pieza, sin conversión de unidades.
El encuadre inicial omite los marcadores de coordinación origin y geo-reference.
Extensión completa permite verlos. Para RVT se muestra la miniatura PNG disponible.
La vista previa no sustituye la verificación del modelo en su aplicación de origen.

Drive reproduce grabaciones locales cuando el navegador admite su contenedor
y códec. El audio y el video comienzan en pausa. Permiten cambiar la velocidad
y saltar cinco segundos en ambos sentidos sin alterar el original.

La vista CSV admite UTF-8 de hasta 4 MB, 100 000 valores y 16 384 columnas. Infiere coma, punto y coma o tabulación de la primera línea. Conserva los valores como texto sin evaluar fórmulas.

El lector PDF web utiliza PDF.js (pdfjs-dist 6.5.438, Apache-2.0) con un
trabajador local. Muestra el lienzo y permite consultar texto por página.
Dosp busca en los archivos del alcance elegido y abre la primera página
coincidente por documento. Las páginas de imagen sin capa de texto requieren
lectura visual. No se ejecutan formularios, scripts ni enlaces de los documentos.

Evidencia agrupa las fotos por fecha local de registro. La selección se mantiene entre filtros y reportes de la misma obra. El informe de impresión usa los originales sin marcas en orden de selección, con autor, fecha, estado y referencia al reporte.

La lectura de XLS binario usa [SheetJS CE](https://docs.sheetjs.com/) 0.20.3
(Apache-2.0) desde la distribución oficial. El lector se ejecuta en un trabajador
local con un límite de 20 segundos y 100 000 valores para XLS. Se muestran valores
guardados, sin ejecutar macros ni fórmulas. Las fechas numéricas de XLS pueden
aparecer como números de serie. Dosp consulta las hojas visibles de XLS y XLSX y
las filas de CSV. Cita la primera fila coincidente por archivo.

En Archivos, selecciona varios documentos, arrástralos o pega archivos con el
foco en el área de carga. Revisa la carpeta y actividad antes de confirmar.
Se omiten archivos vacíos, incompatibles, mayores de 10 MB e idénticos a la
última versión del mismo nombre, carpeta y actividad.

## Parte de jornada

En Campo puedes anotar ubicación, turno, clima, especialidad, personas, horas, equipo y materiales junto al avance. Abre el reporte en la bitácora para consultar los datos. Pide a Dosp «Último parte de jornada de la obra» y abre la fuente para verificar el registro. La consulta toma el último reporte con datos de jornada dentro del alcance elegido.

Campo guarda el borrador y sus adjuntos en IndexedDB por obra, perfil, actividad y tipo. Selecciona de nuevo la misma actividad y tipo en el mismo navegador para retomarlo. Descártalo antes de dejar un equipo compartido. Al borrar los datos del navegador se pierden los borradores. Solo los registros enviados a bitácora se intercambian con otros dispositivos.

En Dosp, abre Historial y elige Pendientes para localizar propuestas en revisión o en pausa. Retomar abre la revisión. Antes de confirmar una fecha, revisa qué actividades cambian. El filtro se aplica al historial disponible en el contexto elegido.

Las propuestas de fecha que requieren revisión o quedaron en pausa se pueden abrir desde Alertas. Busca entre controles y reportes por actividad, persona o nota. Al abrir el resultado, Control muestra la página y la fila elegidas. Abrir una propuesta permite revisar su impacto antes de confirmar.

En Mis obras, el perfil personal puede editar la obra actual. La ficha permite cambiar el nombre, la organización, la ubicación y la etapa. Archivar clasifica la obra para todo el equipo sin borrar registros ni impedir la consulta. Para restaurarla, abre Archivadas, selecciona la obra y desmarca Archivar obra en su ficha. La organización de la ficha es un dato de clasificación, sin efectos en los permisos.

En Mis obras, Cerrar sesión permite elegir el perfil personal o una invitación por obra. Recuperar acceso vuelve a abrir el espacio local sin borrar los avances. Los perfiles simulan el acceso en este entorno. No introduzcas credenciales ni datos personales reales. La autenticación, la recuperación de identidad y la autorización del servidor siguen pendientes.

En Equipo, abre los permisos de un integrante para ver el alcance de su rol, suspender la invitación o reactivarla. Guardar permisos registra el cambio y el dispositivo de origen. Ver como conserva el permiso actual. Los cambios se aplican en los demás dispositivos cuando reciben la actualización local.
