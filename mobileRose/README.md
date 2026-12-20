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

Use Plan to create tasks, edit target dates and select the task used by Dosp and Campo. Drive keeps project documents separate from report evidence. Open the report detail to preview its files or hand off text with the system share sheet. Canceling that sheet does not change the report.
