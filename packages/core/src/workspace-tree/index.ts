/**
 * Workspace tree — pure planner + reader for the materialized YAML
 * working tree (the git-sync plan Phase 2). String-in / string-out like the
 * codec layer beneath it; Node hosts (`@openheaders/oracle-host-node`)
 * layer filesystem I/O, the `.oh/` sidecar, and bind exclusivity on top.
 */

export { readDocumentPaths } from './answered-paths';
export {
  applyCommitChange,
  type CommitChange,
  type CommitChangeArgs,
  type CommitChangeDocument,
  type CommitChangeResolved,
  type CommitChangeSide,
  type CommitChangeSkip,
  type CommitChangeSkipReason,
} from './commit-change';
export {
  type CommitConflictDocument,
  type CommitConflictDocumentsArgs,
  type CommitConflictFile,
  type CommitResolution,
  type CommitResolutionsRead,
  commitConflictDocuments,
  commitDocumentFiles,
  readCommitResolutions,
} from './commit-conflicts';
export { type CommitSecretRowsArgs, withCommitSecretRows } from './commit-secrets';
export { containTreeRead, type HeldContainers, type HeldTree } from './containment';
export { isDocumentByName, treeDocumentPaths } from './document-paths';
export {
  classifyTreePath,
  containerCandidatesAbove,
  entityRefOfManifest,
  type TreePathClass,
  type TreePathManifestCandidate,
  type WorkspaceTreeCollectionTree,
  type WorkspaceTreeEntityKind,
  type WorkspaceTreeEntityRef,
} from './entity-at-path';
export { DETACHED_HEAD_STAMP_PREFIX, detachedHeadStamp, type HeadStampReading, readHeadStamp } from './head-stamp';
export { REQUIRED_IGNORE_ENTRIES, withRequiredIgnoreEntries } from './hygiene';
export { type FoldedTreeIssue, foldTreeIssues } from './issue-fold';
export {
  COLLECTION_MANIFEST_FILE,
  ENTITY_MANIFEST_FILES,
  ENVIRONMENTS_DIR,
  environmentFilePath,
  environmentSecretFilePath,
  environmentSecretTemplateFilePath,
  FOLDER_MANIFEST_FILE,
  GITATTRIBUTES_FILE,
  GITIGNORE_FILE,
  GRPC_REQUEST_MANIFEST_FILE,
  LIVE_VARIABLE_MANIFEST_FILE,
  LIVE_WORKFLOW_MANIFEST_FILE,
  OH_SIDECAR_DIR,
  REQUEST_MANIFEST_FILE,
  RULE_MANIFEST_FILE,
  SECRET_FILE_SUFFIX,
  SECRET_TEMPLATE_FILE_SUFFIX,
  SPEC_MANIFEST_FILE,
  SPEC_RULES_DOC_KEY,
  SPEC_RULES_FILE,
  TEMPLATE_MANIFEST_FILE,
  TREE_FILE_MAX_BYTES,
  TRUSTED_ROOTS_DOC_KEY,
  TRUSTED_ROOTS_FILE,
  VAULT_DOC_KEY,
  VAULT_FILE,
  WEBSOCKET_REQUEST_MANIFEST_FILE,
  WORKSPACE_DOC_KEY,
  WORKSPACE_GITATTRIBUTES_CONTENT,
  WORKSPACE_GITIGNORE_CONTENT,
  WORKSPACE_MANIFEST_FILE,
  WORKSPACE_VARS_DOC_KEY,
  WORKSPACE_VARS_FILE,
} from './layout';
export { contractLog, contractLogSteps, LOG_JOIN_LIMIT } from './log/contract';
export {
  type LaneState,
  LOG_COLOR_UNKNOWN,
  LOG_LANE_COLOR_COUNT,
  type LogGraphEdge,
  type LogGraphInput,
  type LogGraphRow,
  type LogLane,
  openLaneState,
  sweepLogRow,
} from './log/lane-sweep';
export {
  advanceLogLayout,
  beginLogLayout,
  computeLogGraph,
  LOG_LAYOUT_CHECKPOINT_ROWS,
  type LogLayout,
  layoutLog,
  logGraphRows,
} from './log/layout';
export { firstParentReach, flaggedRows, reachFrom } from './log/reach';
export { foldRuns, type LogRuns, linearRuns, runAt } from './log/runs';
export {
  type DerivedLog,
  firstParentOnly,
  type LogSkeleton,
  type NamedLogEntry,
  type NumberedLog,
  numberLog,
  pickRows,
} from './log/skeleton';
export { type TopologicalOptions, topologicalRows } from './log/topological';
export { type LogTextFields, type LogTextMatcher, type LogTextRange, makeLogTextMatcher } from './log-text-match';
export { isNeverCommittedPath } from './never-committed';
export {
  applyTreeOrder,
  indexSegments,
  recordChildOrder,
  segmentsOf,
  type TreeSlotEntry,
  type TreeSlotReader,
  withOrder,
} from './order';
export {
  planWorkspaceDocuments,
  planWorkspaceTree,
  serializeWorkspaceManifest,
  type WorkspaceTreePlan,
} from './plan';
export { readWorkspaceTree } from './read';
export { isReservedTreeName, treePathIssue, treePathRefusal } from './tree-path';
export type {
  ForeignHistoryNote,
  TreeFile,
  TreeIssue,
  TreeReadResult,
  TreeUnknownFields,
  TreeUnread,
  TreeUnreadCause,
  WorkspaceTreeState,
} from './types';
export { treePathIsUnder } from './unread';
