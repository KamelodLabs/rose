# Duspine mobile

Projects are local to this installation. Each task owns its draft and evidence. Reports
snapshot the task, quantity, unit, field note and attachments when saved. Dosp answers
from this local journal, without sending prompts to a service.

Native storage uses Expo FileSystem's app document directory. A validated previous
snapshot is retained for recovery. The system picker accepts existing photos and PDFs;
it does not operate the camera. Files are copied before their references are persisted.
Uninstalling the app may remove local data. No cloud synchronization is implied.

Run `pnpm --filter @rose/mobileRose test --runInBand` from the repository root.
