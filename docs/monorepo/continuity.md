# Duspine local workspace transport

For development on a trusted workstation with the dedicated **Duspine** Android emulator running, set
`$env:DUSPINE_EMULATOR` to its current serial from `adb devices` before `pnpm dev:start`.
The launcher verifies the AVD name, selects IPv4 loopback for Next and Expo, reverses only the two
selected ports, and passes the origin to each client. Use the exact web URL from `pnpm dev:status`.
Run `pnpm dev:stop` before closing the emulator, then clear the environment variable.
Metro has four minutes for a cold start, with another 30 seconds for its supervisor.
Readiness checks Metro's project root, the paired Expo URL and origin, and Next's workspace header.

This mock is not a public API or a production sync service. It is disabled by default and in production.
Local processes and apps on the chosen emulator can access the development workspace; use test data.
One Next development process owns the ledger in `webRose/.data/continuity.json`. Restarting it retains
revisioned projects and replay receipts. Do not run multiple writers against this file.

The private protocol checks the Duspine header and origin. GET returns the latest revision and
project snapshots; a matching `since` returns 204. POST requires the current project version and a
unique operation ID. An exact replay returns its original version, not another write. HTTP 409 means
retain the local edit and reconcile with the latest snapshot. Files travel inline for small local
workloads. Never identify projects by display name or silently reset an existing ledger.

The native bridge only runs with the launcher-provided development origin. It preserves drafts,
selected activity, original URIs and conversation history on the phone. Identifiers and last
acknowledged versions live in the local backup-protected snapshot. Changed tasks, reports, decisions,
confirmed reminders and attachments are published automatically after the origin handshake. Failed
writes retry from local state. A concurrent project revision suspends replacement of that project.

In paired development the web shell opens the connected workspace. Programa edits responsibility,
date and blocking status; Campo posts quantities and evidence. Evidence reviews and reminder status
return to the mobile workspace. The browser queues writes in IndexedDB for this exact origin. A transactional
revision check protects edits from other tabs on the same origin. Changes to different
projects can coexist. If two offline tabs edit the same project, the earlier local
snapshot remains in “Cambios de otra pestaña” for the personal profile. Creating
a separate copy requires an explicit action. In paired mode the copy then enters
the normal sync queue. This protects saved changes, not text still inside a form. Preserve a conflicting web edit as
a separate copy before recovering the shared version. Use the project selector to access previous
local web work without matching by name. Those previous records remain separate and unmodified.

Only the active project on the dedicated emulator publishes changes. A mobile conflict offers
a private local copy before recovering the shared project. Private copies never publish. Attachments
reuse an existing device file only when both the name and bytes match.

To begin without a schedule, enter only a project name. Both clients use **General de obra** as
the initial field context. Dosp shares questions and date proposals, not private working drafts,
and can cite a report across activities via **Resumen de toda la obra**. A confirmed date change
requires the original activity deadline to still match. Identity and source links are part of each
saved turn, not inferred later from the latest report.

On Android use Agenda to group activities by date and status. Mark a task complete from its
detail sheet or reopen it. Field incidents can be informational or block work. Resolving a
blocker requires a note and appends a separate dated record without replacing the original.

In Programa choose a row to edit dates, duration, predecessor links and milestones. The preview
shows dependent dates that would move. Finish-to-start links use successor working days
(Monday to Friday, Saturday or Sunday inclusive) and optional working-day waits; no holidays.
The critical chain follows binding predecessors from the latest scheduled finish.
Group activities by slash-delimited work front. Filter by front, assignee or status on mobile.
Set a baseline before rescheduling. Planned progress uses baseline dates if available and
the current calendar; actual progress counts approved matching-unit advances against a
planned quantity or budget target. Missing quantities are not treated as zero progress.
Web views retain the search, status and chart mode. Select rows to preview bulk edits.
Named date scenarios compare matching activities under current links and calendars, not historical
copies of budgets, assignments or structures. Undo/redo covers up to 30 same-size edits in the
current program view and resets on external task changes or activity creation.
Import accepts a two-column Tarea,Fecha CSV with ISO dates or a supported painted-bar Excel sheet.
Review the rows before appending them. Imports are not a replacement for existing activities.

Campo separates progress, incidents and evidence. Attachments can be inspected before saving.
Use Control to filter submissions by review state; decisions stay on the source report. Archivos
combines those attachments with standalone project files. Uploading the same document name to
the same activity and folder adds a new version rather than replacing the earlier file.

## Coordination in a connected workspace

Use Equipo to add a named local profile and assign work. Profiles are UI simulations, not
authentication or external invitations. Readers can inspect records and attachments. Reviewers
can respond to requests and decide submissions. Switch back to the personal profile for planning,
field capture, budget changes and team management. Restricted Dosp queries stay in memory on web.

The browser remembers the active profile per project in local storage; the mobile workspace
remembers it per local project slot. Company and trade identify the contractor responsible for
assignments. In Programa open an activity, or open a report in Evidencia, then Conversación.
Select a photo if applicable. Threads reference the report and original attachment position,
not another copy of the media. Mention a participant to direct a question. Alertas and mobile
Inicio → Coordinación y costos use the same event history, including replies saved offline.
Assigned execution profiles can respond, correct or report fulfillment but cannot verify.
Use Control for agreements, nonconformities, information requests and approvals. Try
“decisiones pendientes de la obra” with Dosp. Web follow-up proposals require confirmation
and retain a link to the created activity. These are deterministic suggestions, not AI inference.

Costos keeps the original value of each line and a dated reason for later revisions. Lines with
reserved quantities stay locked. Commitments are separate from approved estimates, not payments.
Physical progress uses approved matching-unit quantities. Financial progress uses approved
estimates divided by the current budget. Missing observations display as missing, not zero.
The Resumen activity feed includes new reports and recently updated threads, not an audit log
of every change. Notifications are in-app only.

Control stores questions, inspections and changes under an activity. Each discussion retains
the initial request, comments, resolution and any reason for reopening. The inbox shows each
responsible person and due date. Failed inspections require reinspection;
change requests require impact assessment before acceptance or rejection. Alertas links pending
reviews and unresolved requests to their records. On mobile open Coordinación y costos on Inicio
to read and respond to those requests and estimates, including when temporarily disconnected.

Costos uses one MXN rate per activity. Submitted quantities cannot exceed approved progress
in the same unit or the budget quantity. Outstanding and approved estimates reserve that quantity.
Returning an estimate requires a reason and releases it for resubmission. Rates are fixed while
an estimate is outstanding or approved; the historical estimate retains its own price.

## Field incident and report walkthrough

1. Add Ana with Ejecución in Equipo. On the phone, select Plan → Equipo → Actual → Ana.
   Select the activity, open Campo and save an Incidencia. Only choose Bloquea if it stops work.
2. In web Control, enter a responsible person, priority, deadline and reason. Choose Revisar y
   asignar. Dosp's impact preview models a delay against linked successors in calendar days;
   it does not assert an actual delay or estimate a schedule with missing dates.
3. Open the record in Drive → Bitácora as Ana, enter the remedy and submit it for verification.
   Verify and close on web. Each decision is visible on both devices. Reopening a blocking
   incident restores the hold; closing one never releases another outstanding linked hold.
4. Choose an inclusive UTC date range in Resumen → Informes de obra or Drive → Informes.
   Each generation snapshots all records in that period, retaining links to the originals.
   Each revision can receive one reasoned decision. Generate a new version to revise it.

The mobile outbox persists an immutable pending snapshot and operation ID before transmission.
After a lost reply, the client replays the same operation. Acknowledging that version does not
discard newer local edits. Concurrent changes from another writer still require conflict recovery.

## Finding and verifying work

In Dosp, ask “¿Cómo vamos?” and narrow the result with “¿Y cómo va mi frente?”.
With a team profile, check that only its assignments contribute. Without a profile,
select an activity. Ask “¿En qué te basas?” and open the cited entries. The source
IDs must match the earlier answer even if a newer report arrived in the meantime.
A missing record must never be replaced by an unrelated recent one.

In the paired web shell, open **Buscar en la obra** or press Ctrl+K (Cmd+K on macOS).
The results are scoped to the active project and include actions, assignments, report notes,
attachments, decisions, team members and documents. Use arrows and Enter to navigate, or
Escape to return. Refine the query when more than 30 matches are available.

The latest measured advance is distinct from the latest journal entry. A later incident or
photograph does not replace an earlier measured quantity in an advance query. In Resumen,
incident state comes from its transition history, not from the separate progress approval.
On mobile, the home priority opens the affected task in Dosp instead of a previous conversation.

To exercise offline recovery without changing a real site, use a separate QA project. Disconnect
only the paired web origin while keeping Metro available. Save a uniquely identifiable quantity
as an execution profile, check the web list is unchanged, restore the connection, and reload
twice. Check the source ID, author and quantity, not just the report count.

## Field capture and large projects

- On mobile, open Campo → Tomar foto. Permission is requested only on demand.
  Camera switching, preview and retake do not attach a file. Usar foto copies
  the selected frame to the draft. Cancelar leaves the original draft intact.
- Dictar nota and the microphone in Dosp open a review sheet. Recording starts
  separately, lasts at most 30 seconds and stops on backgrounding. Only Insertar
  texto appends to the draft. A standalone build uses the system's on-device
  recognizer and requires a compatible Spanish speech pack. Web uses the
  browser speech API when available; the browser may process speech online.
- Expo Go lacks the native speech extension. In paired development only, the
  emulator can send one M4A recording (at most 1 MiB) over adb reverse to the
  Next loopback process. Prepare the local worker
  before starting the paired services. No cloud token or Go changes are needed.

From the repository root on Windows (Python 3.13):

```powershell
python -m venv .dev/voice/venv
.dev/voice/venv/Scripts/python.exe -m pip install vosk==0.3.45 av==19.1.0
$url = 'https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip'
Invoke-WebRequest $url -OutFile .dev/voice/spanish.zip
if ((Get-FileHash .dev/voice/spanish.zip).Hash -ne '09B239888F633EF2F0B4E09736E3D9936ACFD810BC65D53FAD45261762C6511F') { throw 'Unexpected model' }
Expand-Archive .dev/voice/spanish.zip .dev/voice
```

Run `.dev/voice/venv/Scripts/python.exe -B -m unittest discover -s webRose/scripts -p test_voice.py`
to exercise both M4A index layouts with synthetic audio.

The worker uses PyAV to seek in memory, never writes a transcript or audio file, and
rejects overlapping requests. Expo removes the temporary recording after
processing or cancellation. Missing tools do not disable typed notes.

Volume regressions use isolated data: the web test reverses a 5,000-activity
dependency chain, reschedules it, finds the critical path and closes a cycle.
The mobile test receives 5,000 activities and 10,000 reports twice, persists
and decodes a correction at the tail. Run each with the corresponding app's
test runner and the volume.test.ts filter. Filtering precedes pagination.
A revision is only reused for the same immutable state; an edit, project
switch or pending upload invalidates that shortcut.
