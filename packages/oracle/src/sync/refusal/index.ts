/**
 * The refusal (the Permissions plan, section 5): what a host does with a
 * write a gate on the person refused, and with what it kept of one when
 * the person applies it again.
 */
export { keepAndUndoRefusedWrites, type RefusalReason, type RefusedWritesKept } from './keep-and-undo';
export {
  type KeepWorkspaceCreateDeps,
  keepRefusedWorkspaceCreate,
  type RefusedWorkspaceCreateKept,
} from './keep-workspace-create';
export { applyNotAcceptedEntriesAgain } from './not-accepted/apply-again';
export { readNotAcceptedVersion } from './not-accepted/version';
export type { NotAcceptedKept } from './not-accepted/writer';
export type { RefusedWrites, RefusedWritesSink } from './refused-writes';
export { createRefusedWritesSink, type RefusedWritesSinkDeps } from './refused-writes-sink';
export {
  type RefusedWritesTaking,
  type RefusedWritesUndo,
  type UndoneItem,
  undoRefusedWrites,
  type WriteLeftAlone,
} from './undo';
export type { WorkspaceListHold } from './workspace-list-holds';
export type { QueuedWritesDrop } from './workspace-off-host';
