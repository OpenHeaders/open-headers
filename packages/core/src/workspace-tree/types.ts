/**
 * Workspace-tree contracts — the pure interchange between an engine
 * snapshot and the on-disk YAML working tree (the git-sync plan §10 Phase 2).
 *
 * Core stays host-free: a tree is modeled as a flat list of
 * `{ path, content }` files. Node hosts walk the filesystem into that
 * shape for {@link readWorkspaceTree} and write {@link planWorkspaceTree}'s
 * output back out; nothing in this module touches I/O.
 */

import type { UnknownField } from '../codec/yaml/unknown-fields';
import type { Collection, Folder } from '../types/collection';
import type { GraphqlRequest } from '../types/graphql-request';
import type { GrpcRequest } from '../types/grpc-request';
import type { LiveVariable, LiveWorkflow } from '../types/live';
import type { Mock } from '../types/mock';
import type { MqttRequest } from '../types/mqtt-request';
import type { Request } from '../types/request';
import type { Rule } from '../types/rule';
import type { Spec } from '../types/spec';
import type { SpecRules } from '../types/spec-rules';
import type { Template } from '../types/template';
import type { TrustedRoots } from '../types/trusted-roots';
import type { Environment, Vault, WorkspaceVariables } from '../types/variable';
import type { WebSocketRequest } from '../types/websocket-request';
import type { WorkspaceManifest } from '../types/workspace';

/** One file of the materialized tree, path workspace-relative with `/` separators. */
export interface TreeFile {
  readonly path: string;
  readonly content: string;
}

/**
 * Why a host listed a path and did not read it: a file over
 * `TREE_FILE_MAX_BYTES`, a file that would not open or read, a
 * directory that would not list.
 */
export type TreeUnreadCause = 'too-large' | 'unreadable' | 'unlisted';

/**
 * One path of a tree a host listed and did not read. It stands on disk
 * — a reading concludes nothing of it, least of all that it is gone.
 */
export interface TreeUnread {
  /** Workspace-relative with `/` separators; a directory for `unlisted`, the root as `''`. */
  readonly path: string;
  readonly cause: TreeUnreadCause;
  /** The system's code where it gave one (`EACCES`, and on Windows `EPERM`, `EBUSY`). */
  readonly code?: string;
}

/**
 * The persisted entity catalogue of one workspace — the input to
 * {@link planWorkspaceTree} and the output of {@link readWorkspaceTree}.
 * Mirrors the `wsKeys` persisted slots that have a YAML codec; runtime
 * / UI-only slots (tab session, caches, examples) never materialize.
 */
export interface WorkspaceTreeState {
  /**
   * The manifest shape — no `orgId` (host-local tenancy never enters
   * committed YAML, the git-sync plan §5). A full runtime {@link Workspace}
   * is assignable; the planner simply never emits the org binding.
   */
  workspace: WorkspaceManifest;
  rules: Rule[];
  collections: Collection[];
  folders: Folder[];
  requests: Request[];
  grpcRequests: GrpcRequest[];
  websocketRequests: WebSocketRequest[];
  mqttRequests: MqttRequest[];
  graphqlRequests: GraphqlRequest[];
  requestCollections: Collection[];
  requestFolders: Folder[];
  templates: Template[];
  templateCollections: Collection[];
  templateFolders: Folder[];
  environments: Environment[];
  workspaceVariables: WorkspaceVariables | null;
  vault: Vault | null;
  trustedRoots: TrustedRoots | null;
  /** The workspace's rules file — null where the workspace has none. */
  specRules: SpecRules | null;
  specs: Spec[];
  mocks: Mock[];
  liveWorkflows: LiveWorkflow[];
  liveVariables: LiveVariable[];
}

/**
 * Captured unknown-field rows per document — entity uid (or a
 * `layout.ts` singleton doc key) → RFC 6901 rows. The serializable
 * carrier that lets hand-added / newer-client fields survive the
 * engine round-trip between a tree read and the next materialize
 * (S2 decision: unknowns are data, not an AST handle).
 */
export type TreeUnknownFields = Record<string, readonly UnknownField[]>;

/** One document the reader could not ingest — the quarantine seam (§13.3, later phases). */
export interface TreeIssue {
  /** Path of the offending file (the manifest path for multi-file entities). */
  readonly path: string;
  readonly message: string;
  /**
   * Set where the document was skipped for its place alone: the
   * directory it sits in, which holds no collection or folder the
   * workspace has. A document skipped for what it says carries none.
   */
  readonly uncontainedIn?: string;
  /** Set where the document was skipped for its uid alone: the uid, which another file holds. */
  readonly duplicateOf?: string;
}

/**
 * Why an integration found no merge base and classified EVERY foreign
 * file as changed (the git-sync plan §3.4): the histories genuinely
 * share no commit, or the local clone is shallow and the common
 * history sits behind its boundary. Absent when a base was found.
 */
export type ForeignHistoryNote = 'unrelated' | 'shallow';

/** The tree's leaf families — each held in a collection or folder of its tree. */
export type TreeLeafKey =
  | 'rules'
  | 'requests'
  | 'grpcRequests'
  | 'websocketRequests'
  | 'mqttRequests'
  | 'graphqlRequests'
  | 'templates';

/** The tree's container families — the collections and the folders of each tree. */
export type TreeContainerKey =
  | 'collections'
  | 'folders'
  | 'requestCollections'
  | 'requestFolders'
  | 'templateCollections'
  | 'templateFolders';

/** A document a reading read and did not take — for its uid, or for its directory. */
export interface TreeShadowed<T> {
  entity: T;
  unknowns: readonly UnknownField[];
}

/**
 * The leaves a reading skipped as duplicates, by family. The reader
 * gives a uid to the first file that claims it, by the files alone;
 * which of the files the workspace takes is settled where a read meets
 * the engine (`containment.ts`).
 */
export type TreeShadowedLeaves = { [K in TreeLeafKey]: TreeShadowed<WorkspaceTreeState[K][number]>[] };

/** The collections and folders a reading skipped as duplicates, by family — settled as the leaves are. */
export type TreeShadowedContainers = { [K in TreeContainerKey]: TreeShadowed<WorkspaceTreeState[K][number]>[] };

export interface TreeReadResult {
  /**
   * `workspace` is null when `workspace.yaml` is missing or invalid
   * (reported in `issues`). The parsed manifest carries no `orgId` —
   * committed YAML never does (the git-sync plan §5); the binding host
   * injects its own tenancy when it consumes the read.
   */
  state: Omit<WorkspaceTreeState, 'workspace'> & { workspace: WorkspaceManifest | null };
  unknowns: TreeUnknownFields;
  issues: TreeIssue[];
  shadowed: TreeShadowedLeaves & TreeShadowedContainers;
  /**
   * The leaves a reading skipped for a directory of their own tree that
   * holds no manifest, by family. The files alone cannot say whether
   * that directory is a container — one the engine holds, its manifest
   * removed — so that is asked where a read meets the engine
   * (`containment.ts`). A leaf kept here claims no uid.
   */
  uncontained: TreeShadowedLeaves;
}
