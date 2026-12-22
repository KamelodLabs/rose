# Duspine mobile

Projects are local to this installation. Each task owns its draft and evidence. Reports
snapshot the task, quantity, unit, field note and attachments when saved. Dosp answers
from this local journal, without sending prompts to a service.

Native storage uses Expo FileSystem's app document directory. A validated previous
snapshot is retained for recovery. The system picker accepts existing photos and PDFs;
it does not operate the camera. Files are copied before their references are persisted.
Uninstalling the app may remove local data. No cloud synchronization is implied.

Run `pnpm --filter @rose/mobileRose test --runInBand` from the repository root.

Create an initial task on the first screen. Use Obras on Inicio to switch projects. Campo saves draft edits as you type. A zero quantity is allowed only for a blocked task. An unsaved-change warning means data is still in memory: retry before closing.

Use Plan to create tasks, edit target dates and select the task used by Dosp and Campo. In Campo, Cambiar finds an activity or responsible person in place. New incident drafts default to a nonblocking report; explicitly mark a blocker when work stops. Drive indexes documents and evidence from the same source files. Search includes report notes, tags, activity owners and related Dosp questions. Select a file to open its report. Management can rename the display label, move the version series and append metadata without altering original content. Same-name uploads in the same folder and activity form versions. The previous revision can be viewed alongside an image, or separately in the installed PDF viewer. In paired development, published files and metadata also appear in the connected web workspace; drafts remain on the device. Open the report detail to preview its files or hand off text with the system share sheet. Canceling that sheet does not change the report.

Expo Web keeps journal snapshots in browser local storage and documents in IndexedDB on the current origin. Each attachment is limited to 10 MiB. Browser and native stores are separate. If saving fails, keep the app open and check storage and other tabs before retrying. If both snapshots are unreadable, recovery can preserve their contents before starting a fresh journal. Clearing site data or removing the app can erase local copies.

Dosp reads the current task and project. Open the linked source or continue to Campo. Suggestions and tab changes are immediate, with no movement animation.

Dosp records proposals and their status within each project. Original journals remain readable. Date changes refuse to replace a newer date on confirmation or undo. Reminder dates use the local calendar; reminders are in-app only.

Select a Dosp action to edit a draft before confirming it. History lets you resume, cancel or undo eligible actions. Recurrence advances when you mark the reminder complete. Invitations remain local and do not grant external access.

Plan switches between fronts, target-date order and blocked tasks. Accept a local Dosp invitation before assigning a member. Drive supports folder labels and filename search. Each report decision includes a reason and remains in the local review log.

Inicio links to active goals, local memory, open proposals and due reminders. Select a row to return to its task. Dosp result transitions respect the system reduced motion setting.

Drive exports project JSON (version 1, source duspine-mobile), including visits and filenames but no attachment contents. Plan accepts up to 100 pasted two-column Tarea,Fecha CSV rows with ISO dates. Use accepted invitations to simulate a reader or independent reviewer in Plan. These local role checks are not authentication. If another tab saves, download your unsaved snapshot before confirming reload.
Dosp interprets local dates and times in Spanish for review before confirmation. History opens the original task and saved response; confirmed project memory informs new answers.
Glacial uses product aliases for both schemes. The halftone Dosp avatar is stationary at tab size and respects reduced motion. Search conversation history by task, status or message within the current project. Jornada surfaces active, blocked and due work before recent records.

Open the Dosp composer plus menu for task actions, or review a saved exchange in Historial. The date picker uses local calendar days. Time controls support minute-level changes without using the keyboard. Extra proposal actions live in Opciones de propuesta.

In Campo, Avance measures work. Incidencia records a blocking note; Evidencia requires an attachment. For compatibility with the web handoff, each non-measurement record counts as one incident or one evidence submission, never one physical work unit. Open a Plan row to change its owner or date, and Equipo for local role settings. Drive searches both journal entries and documents. Select a file before moving it.
Progress, incident and evidence drafts are isolated per task. Older notes stay in the last selected capture mode; hidden measurements return to progress. Saved Dosp answers use the original report timestamp; historical answers without a reference open the journal, not an unrelated latest report.

Jornada shows the first three activities in each period. Open the complete list to search by title or owner, including names with accents. Selecting a match opens Campo for pending work or Plan for completed work. Coordinación y costos paginates work items and supports searching large lists of cost items by title.

On Android and iOS, Campo saves quantity and note edits against the current local workspace revision. Changing activity, attaching a file or saving the report consolidates the draft into the workspace. Recovery uses the previous readable draft for that revision when available.

On wide screens Inicio keeps the journal beside today's priorities. Campo shows the three most recent reports for the selected activity alongside the active draft. Expand a report to read its note or open Dosp for the current activity.

Dosp keeps an in-session unsent message per activity for the personal profile. Wide screens show searchable project conversations alongside the selected answer. Ver estado actual returns to the live activity. The history is paginated on phones and tablets.

On wide screens Plan opens Semana with a Monday-to-Sunday grid and a detail pane. Semana retains program order when dates change. Tap a row outside the visible week to reach its due date. Agenda groups by status and due date.

Drive shows the newest journal entries first. On tablets the selected document or report stays beside the filtered list. Long activity and author filters have their own search and pagination.

Drive can inspect activities from a locally stored Project XML, Primavera P6 XML or XER file. Search by activity name or ID. This read-only native preview supports UTF-8 files up to 2 MB and 5,000 activities. It uses saxes to read XML events without executing referenced content.

Drive also searches a partial local IFC STEP index by name, type, number or GUID. It recognizes single-line records of common building elements up to 4 MB and 5,000 matches. Use the web viewer for geometry.

Drive groups photos by local date in a two-column phone or three-column tablet grid. Select JPEG, PNG or WebP files in report order to open the system print dialog with expo-print. The layout embeds local originals without marks and limits embedded data to 24 million base64 characters.

## Parte de jornada

En Campo puedes anotar ubicación, turno, clima, especialidad, personas, horas, equipo y materiales junto al avance. Abre el reporte en la bitácora para consultar los datos. Pide a Dosp «Último parte de jornada de la obra» y abre la fuente para verificar el registro. La consulta toma el último reporte con datos de jornada dentro del alcance elegido.

En un dispositivo compartido, cambia de perfil en Plan para separar los borradores de cada persona. Los adjuntos pendientes quedan en el dispositivo. Si cambia el identificador de un integrante, vuelve a elegir el perfil. El nuevo integrante no hereda el borrador del anterior por tener el mismo nombre. Esta separación local evita mezclar capturas y requiere autenticación y autorización del servidor para su uso en producción.

En Dosp, abre Historial y elige Pendientes para localizar propuestas en revisión o en pausa. Retomar abre la revisión. Antes de confirmar una fecha, revisa qué actividades cambian. El filtro se aplica al historial disponible en el contexto elegido.

Las propuestas de fecha que requieren revisión o quedaron en pausa se pueden abrir desde Inicio, en Propuestas de Dosp. La agenda separa los avisos futuros. Abrir una propuesta permite revisar su impacto antes de confirmar.

En Mis obras, el perfil personal puede editar la obra actual. La ficha permite cambiar el nombre, la organización, la ubicación y la etapa. Archivar clasifica la obra para todo el equipo sin borrar registros ni impedir la consulta. Para restaurarla, abre Archivadas, selecciona la obra y desmarca Archivar obra en su ficha. La organización de la ficha es un dato de clasificación, sin efectos en los permisos.

En Mis obras, Cerrar sesión permite elegir el perfil personal o una invitación por obra. Recuperar acceso vuelve a abrir el espacio local sin borrar los avances. Los perfiles simulan el acceso en este entorno. No introduzcas credenciales ni datos personales reales. La autenticación, la recuperación de identidad y la autorización del servidor siguen pendientes.

En Equipo, abre los permisos de un integrante para ver el alcance de su rol, suspender la invitación o reactivarla. Guardar permisos registra el cambio y el dispositivo de origen. Ver como conserva el permiso actual. Los cambios se aplican en los demás dispositivos cuando reciben la actualización local.
