/**
 * Collection types for the git-based workspace format.
 *
 * Collections organize Requests (or Rules) into a folder hierarchy.
 * On disk, a collection is a directory containing `_collection.yaml`:
 *
 *   requests/auth-a1b2c3d4/
 *     _collection.yaml           — schemaVersion, uid, name, variables, order
 *     login-x7k2abcd/            — request item folder
 *     tokens/                    — grouping folder (has _folder.yaml)
 *       _folder.yaml             — schemaVersion, uid, name, order
 *       refresh-m9p1qwer/        — request item folder
 *
 * Identity is the 8-char uid embedded inside each YAML (`_collection.yaml`,
 * `_folder.yaml`, `request.yaml`, `rule.yaml`). The folder-name suffix
 * mirrors the uid for grep/git-diff readability but is not authoritative.
 * Child ordering is explicit via `order: string[]` (list of child folder
 * names) — absent = alphabetical.
 *
 * `Collection` is derived from `CollectionSchema`. Tree-node types
 * (`FolderNode`, `RequestNode`, `RuleNode`, `TemplateNode`, `TreeNode`,
 * `CollectionTree`) are runtime UI shapes, not persisted, and stay
 * hand-written.
 */

import type * as v from 'valibot';
import type {
  AuthPoolEntrySchema,
  CollectionSchema,
  FolderSchema,
  SpecGenerationChoicesSchema,
  SpecLinkSchema,
} from '../schemas/collection';
import type { ContainerSettingsSchema, InheritableSettingsSchema } from '../schemas/inheritable-settings';
import type { HttpMethod } from './request';
import type { RuleType } from './rule';

// ── Collection ─────────────────────────────────────────────────────

export type Collection = v.InferOutput<typeof CollectionSchema>;

/** Generation bookkeeping on a spec-generated collection (per link). */
export type SpecLink = v.InferOutput<typeof SpecLinkSchema>;

/** How a spec-generated collection was shaped; an absent member is the baseline. */
export type SpecGenerationChoices = v.InferOutput<typeof SpecGenerationChoicesSchema>;

/** One named, concrete auth config in a container's pool. */
export type AuthPoolEntry = v.InferOutput<typeof AuthPoolEntrySchema>;

/**
 * The inheritable settings VOCABULARY — the union of the four request
 * kinds' Settings-tab knobs under their own names, every key optional:
 * one name, one value type wherever a knob is typed. See
 * `InheritableSettingsSchema`.
 */
export type InheritableSettings = v.InferOutput<typeof InheritableSettingsSchema>;

/** One knob's name. */
export type InheritableSettingKey = keyof InheritableSettings;

/**
 * The record a container carries — one slice of the vocabulary per
 * request kind, each optional; a knob set under one kind is that
 * kind's alone. See `ContainerSettingsSchema`.
 */
export type ContainerSettings = v.InferOutput<typeof ContainerSettingsSchema>;

/**
 * `_folder.yaml` — the lightweight grouping folder inside a collection.
 * Does not carry variables (the collection is the variable-scoping
 * unit). `path` is populated by the caller at parse time and stripped
 * from the persisted YAML.
 */
export type Folder = v.InferOutput<typeof FolderSchema>;

// ── Tree nodes (sidebar, runtime-only) ─────────────────────────────

export interface FolderNode {
  type: 'folder';
  uid: string;
  name: string;
  path: string;
  children: TreeNode[];
}

export interface RequestNode {
  type: 'request';
  uid: string;
  name: string;
  path: string;
  method: HttpMethod;
}

export interface GraphqlRequestNode {
  type: 'graphql-request';
  uid: string;
  name: string;
  path: string;
}

export interface GrpcRequestNode {
  type: 'grpc-request';
  uid: string;
  name: string;
  path: string;
}

export interface WebSocketRequestNode {
  type: 'websocket-request';
  uid: string;
  name: string;
  path: string;
  /** Wire-family discriminant — drives the leaf tag (WS vs Socket.IO). */
  flavor: 'raw' | 'socketio';
}

export interface MqttRequestNode {
  type: 'mqtt-request';
  uid: string;
  name: string;
  path: string;
}

export interface RuleNode {
  type: 'rule';
  uid: string;
  name: string;
  path: string;
  ruleType: RuleType;
  enabled: boolean;
}

export interface TemplateNode {
  type: 'template';
  uid: string;
  name: string;
  path: string;
  ruleType: RuleType;
  icon: string;
}

export type TreeNode =
  | FolderNode
  | RequestNode
  | GraphqlRequestNode
  | GrpcRequestNode
  | WebSocketRequestNode
  | MqttRequestNode
  | RuleNode
  | TemplateNode;

/** Collection with its full sidebar tree loaded. */
export interface CollectionTree extends Collection {
  tree: TreeNode[];
}
