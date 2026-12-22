import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Change, Snapshot } from './project';

type Ledger = {
  revision: number;
  projects: Snapshot[];
  receipts: { id: string; digest: string; version: number }[];
};
function location() {
  return join(process.env.DUSPINE_LOCAL_DIR || '.data', 'continuity.json');
}
export function readLedger(): Ledger {
  const file = location();
  if (!existsSync(file)) return { revision: 0, projects: [], receipts: [] };
  return JSON.parse(readFileSync(file, 'utf8'));
}

// One local Next development process. Never await between read, comparison and rename.
export function publish(change: Change) {
  const ledger = readLedger();
  const digest = createHash('sha256').update(JSON.stringify(change)).digest('hex');
  const previous = ledger.receipts.find((r) => r.id === change.operation);
  if (previous) return previous.digest === digest ? previous.version : null;
  const project = change.project;
  const current = ledger.projects.find((p) => p.project.id === project.id);
  if ((current?.version ?? 0) !== change.base) return null;

  const version = change.base + 1;
  if (current) Object.assign(current, { version, project });
  else ledger.projects.push({ version, project });
  ledger.revision++;
  ledger.receipts.push({ id: change.operation, digest, version });
  mkdirSync(process.env.DUSPINE_LOCAL_DIR || '.data', { recursive: true });
  const temp = location() + '.' + randomUUID();
  writeFileSync(temp, JSON.stringify(ledger), { flag: 'wx', mode: 0o600 });
  renameSync(temp, location());
  return version;
}
