export type TaskStatus = 'pending' | 'progress' | 'blocked' | 'validated';
export type EvidenceKind = 'photo' | 'audio' | 'geo';

export type FieldTask = {
  id: string;
  title: string;
  detail: string;
  area: string;
  assignee: string;
  due: string;
  evidence: EvidenceKind[];
  status: TaskStatus;
};

export const taskStatusLabel: Record<TaskStatus, string> = {
  pending: 'Pendiente',
  progress: 'En curso',
  blocked: 'Bloqueada',
  validated: 'Validada',
};

export const evidenceLabel: Record<EvidenceKind, string> = {
  photo: 'Foto',
  audio: 'Audio',
  geo: 'Geo',
};

/** Tasks that carry the given evidence; `all` keeps every task. */
export function filterByEvidence(tasks: FieldTask[], kind: EvidenceKind | 'all'): FieldTask[] {
  return kind === 'all' ? tasks : tasks.filter((task) => task.evidence.includes(kind));
}
