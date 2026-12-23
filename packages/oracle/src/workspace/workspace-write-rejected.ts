/**
 * A write of the workspace list the engine did not take, with the
 * engine's own word for why — so a caller that answers a person can tell
 * the door's refusal from any other, and say it in the door's sentence.
 */

import type { MutatorStatus } from '@openheaders/core/sync';

export class WorkspaceWriteRejected extends Error {
  readonly status: MutatorStatus | undefined;
  readonly detail: string | undefined;

  constructor(op: string, status: MutatorStatus | undefined, detail: string | undefined) {
    super(`WorkspaceStore.${op}: oracle rejected batch (${status} — ${detail ?? 'no detail'})`);
    this.name = 'WorkspaceWriteRejected';
    this.status = status;
    this.detail = detail;
  }
}
