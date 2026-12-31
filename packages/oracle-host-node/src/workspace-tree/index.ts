/**
 * Workspace-tree host layer — filesystem side of the pure planner /
 * reader in `@openheaders/core/workspace-tree` (the git-sync plan Phase 2).
 * Node hosts only (desktop main, daemon); the extension has no
 * filesystem and consumes tree-borne changes over the wire.
 */

export type {
  BindWorkspaceTreeOptions,
  BindWorkspaceTreeResult,
  ProbeWorkspaceTreeResult,
  ReserveWorkspaceTreeForAdoptOptions,
  ReserveWorkspaceTreeForAdoptResult,
  WorkspaceTreeIdentity,
} from './bind';
export { bindWorkspaceTree, probeWorkspaceTree, reserveWorkspaceTreeForAdopt, unbindWorkspaceTree } from './bind';
export type { ApplyCommitResolution, ApplyCommitResolve } from './change-answers';
export { COMMIT_CONFLICT_MAX_CHARS } from './change-answers';
export type { TreeFolderAsker } from './folder-ground';
export type { ForcePushChoice, ResolveForcePushOptions, ResolveForcePushResult } from './force-push';
export { resolveForcePushWorkspaceTree } from './force-push';
export type { GitDirWatcherOptions } from './git-dir-watcher';
export { GitDirWatcher } from './git-dir-watcher';
export type { MaterializeResult, MaterializeSnapshot, WorkspaceTreeMaterializerOptions } from './materializer';
export { WorkspaceTreeMaterializer } from './materializer';
export type { MergeWorkspaceBranchOptions, MergeWorkspaceBranchResult } from './merge';
export { mergeWorkspaceBranch } from './merge';
export type { ApplyCommitMode, ApplyWorkspaceCommitOptions, ApplyWorkspaceCommitResult } from './pick';
export { applyWorkspaceCommit } from './pick';
export type {
  IntegrateForeignDeps,
  IntegrateForeignHeadResult,
  PullWorkspaceTreeOptions,
  PullWorkspaceTreeResult,
} from './pull';
export { integrateForeignHead, pullWorkspaceTree, writeForeignQuarantine } from './pull';
export type { TreeListing } from './reader';
export { listWorkspaceTree, readWorkspaceTreeFromDisk } from './reader';
export { dispatchWorkspaceTreeRpc, ownsWorkspaceTreeRpc, parseCommitCadence } from './rpc-dispatch';
export type {
  AdoptWorkspaceTreeRpcResult,
  ApplyCommitRpcResult,
  BindWorkspaceTreeRpcResult,
  CommitWorkspaceTreeRpcResult,
  CompareRefsRpcResult,
  CreateBranchOptions,
  CreateBranchRpcResult,
  DeleteBranchRpcResult,
  FetchWorkspaceTreeRpcResult,
  MergeBranchRpcResult,
  PullWorkspaceTreeRpcResult,
  PushWorkspaceTreeRpcResult,
  ResolveForcePushRpcResult,
  SwitchBranchRpcResult,
  UpdateBranchRpcResult,
  WorkspaceTreeCommitCadence,
  WorkspaceTreeFileDiffRpcResult,
  WorkspaceTreeGitStatusRpcResult,
  WorkspaceTreeLogRpcResult,
  WorkspaceTreeRefsRpcResult,
  WorkspaceTreeRuntime,
  WorkspaceTreeRuntimeOptions,
} from './runtime';
export { createWorkspaceTreeRuntime } from './runtime';
export type { MaterializedIndex, TreeLockHolder, TreeLockResult } from './sidecar';
export {
  acquireTreeLock,
  hashTreeContent,
  readMaterializedIndex,
  readTreeUnknownFields,
  releaseTreeLock,
  sidecarDir,
  writeMaterializedIndex,
  writeTreeUnknownFields,
} from './sidecar';
export type { SweepWorkspaceTreeOptions, SweepWorkspaceTreeResult } from './sweep';
export { sweepWorkspaceTree } from './sweep';
export type { SwitchDirtyAction, SwitchWorkspaceBranchOptions, SwitchWorkspaceBranchResult } from './switch';
export { switchWorkspaceBranch } from './switch';
export type { WorkspaceTreeWatcherOptions } from './watcher';
export { WorkspaceTreeWatcher } from './watcher';
