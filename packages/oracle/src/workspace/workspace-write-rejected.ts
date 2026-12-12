/**
 * A write of the workspace list the engine did not take, with the
 * engine's own word for why — so a caller that answers a person can tell
 * the door's refusal from any other.
 */

import type { MutatorStatus } from '@openheaders/core/sync';

export class WorkspaceWriteRejected extends Error {
  readonly status: MutatorStatus | undefined;

  constructor(op: string, status: MutatorStatus | undefined, detail: string | undefined) {
    super(`WorkspaceStore.${op}: oracle rejected batch (${status} — ${detail ?? 'no detail'})`);
    this.name = 'WorkspaceWriteRejected';
    this.status = status;
  }
}
