import type { BadgeTone } from '@/shared/ui/badge';

type Permission = 'Privado' | 'Lectura' | 'Editable';

export type Folder = {
  id: string;
  name: string;
  detail: string;
  files: string;
  permission: Permission;
  updated: string;
};

export type DocumentItem = {
  id: string;
  name: string;
  kind: string;
  version: string;
  owner: string;
  permission: Permission;
  updated: string;
};

export type ActivityItem = {
  id: string;
  actor: string;
  action: string;
  target: string;
  time: string;
};

/** Folders, recent documents and activity of the active project's drive. */
export type DriveIndex = {
  folders: Folder[];
  documents: DocumentItem[];
  activity: ActivityItem[];
};

export const permissionTone: Record<Permission, BadgeTone> = {
  Privado: 'neutral',
  Lectura: 'info',
  Editable: 'warning',
};
