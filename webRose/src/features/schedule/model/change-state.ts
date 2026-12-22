/** A change to a program's life cycle (DEC-027), from the bar's panels. */
export type ChangeOp = 'activate' | 'discard' | 'delete' | 'close';

/**
 * State of a life-cycle change: the server action returns the next one. `programId` is the program
 * to show afterwards, `null` when the change deleted it.
 */
export type ChangeState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'done'; op: ChangeOp; programId: string | null };

export type ChangeAction = (previous: ChangeState, formData: FormData) => Promise<ChangeState>;

export const idleChange: ChangeState = { status: 'idle' };
