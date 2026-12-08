// The subset of `node:sqlite` (Node 22.5+) that webRose uses. webRose still pins @types/node 20,
// which predates the module; delete this file when it moves to @types/node 24 like the runtime.
declare module 'node:sqlite' {
  type SQLValue = null | number | bigint | string | Uint8Array;

  interface StatementResultingChanges {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  }

  class StatementSync {
    run(...parameters: SQLValue[]): StatementResultingChanges;
    get(...parameters: SQLValue[]): Record<string, SQLValue> | undefined;
    all(...parameters: SQLValue[]): Record<string, SQLValue>[];
  }

  class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
