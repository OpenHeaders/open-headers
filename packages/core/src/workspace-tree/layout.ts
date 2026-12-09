/**
 * Workspace-tree layout constants — the single authority for where each
 * entity's files live inside a materialized workspace folder
 * (the sync-engine design §23.8, the git-sync plan §4).
 *
 * Placement of tree-resident entities (collections, folders, requests,
 * rules, templates, specs, mocks, live workflows/variables) comes from the
 * entity's own mutator-maintained `path` field; this module only names
 * the files inside each entity directory plus the root-level singleton
 * files. Environments have no `path` — their file name derives from
 * `toFolderName(name, uid)`.
 */

import type { Environment } from '../types/variable';
import { toFolderName } from '../utils/workspace';

/** Root identity manifest — the clone join key lives here. */
export const WORKSPACE_MANIFEST_FILE = 'workspace.yaml';

/** Workspace-scope non-secret variables. */
export const WORKSPACE_VARS_FILE = 'workspace-vars.yaml';

/** Vault — matched by the `*.secret.yaml` gitignore rule, never committed. */
export const VAULT_FILE = 'workspace-vars.secret.yaml';

/** Workspace trust list — public certificate material, committed. */
export const TRUSTED_ROOTS_FILE = 'trusted-roots.yaml';

/**
 * The workspace's rules file, its text as written. The name is the one
 * the field's editors and linters look for at a folder's root, so they
 * find a workspace's rules with nothing set up.
 */
export const SPEC_RULES_FILE = '.spectral.yaml';

export const ENVIRONMENTS_DIR = 'environments';

/** Engine sidecar directory — gitignored, rebuildable (§23.9). */
export const OH_SIDECAR_DIR = '.oh';

/**
 * The largest file of a tree that is read. A document's files are text
 * people and the engine write; one over this is not read at any door —
 * a commit's blob over it does not come through the git runner's buffer
 * either, so a larger file taken in from disk could not be pulled back.
 */
export const TREE_FILE_MAX_BYTES = 16 * 1024 * 1024;

export const GITIGNORE_FILE = '.gitignore';

export const GITATTRIBUTES_FILE = '.gitattributes';

/**
 * Authored when absent (the git-sync plan §3.4): byte-determinism guard so
 * `core.autocrlf` on Windows can never rewrite the canonical LF
 * serialization on checkout/commit.
 */
export const WORKSPACE_GITATTRIBUTES_CONTENT = '*.yaml text eol=lf\n';

/**
 * Authored when absent, and each line kept present in a file the user
 * has since edited (the git-sync plan §10 Phase 2). `.oh/` is the engine's
 * cache tier; `*.secret.yaml` keeps environment secrets and the vault
 * out of every commit (the committed `.secret.yaml.template` skeletons
 * carry the key names teammates need to fill in).
 */
export const WORKSPACE_GITIGNORE_CONTENT = '.oh/\n*.secret.yaml\n';

// ── Per-entity manifest file names (one per entity directory) ────────

export const COLLECTION_MANIFEST_FILE = '_collection.yaml';
export const FOLDER_MANIFEST_FILE = '_folder.yaml';
export const RULE_MANIFEST_FILE = 'rule.yaml';
export const REQUEST_MANIFEST_FILE = 'request.yaml';
export const GRPC_REQUEST_MANIFEST_FILE = 'grpc.yaml';
export const WEBSOCKET_REQUEST_MANIFEST_FILE = 'websocket.yaml';
export const MQTT_REQUEST_MANIFEST_FILE = 'mqtt.yaml';
export const GRAPHQL_REQUEST_MANIFEST_FILE = 'graphql.yaml';
export const TEMPLATE_MANIFEST_FILE = 'template.yaml';
export const SPEC_MANIFEST_FILE = 'spec.yaml';
export const MOCK_MANIFEST_FILE = 'mock.yaml';
export const LIVE_WORKFLOW_MANIFEST_FILE = 'workflow.yaml';
export const LIVE_VARIABLE_MANIFEST_FILE = 'variable.yaml';

/** Every manifest name — a directory holding one is an entity's own. */
export const ENTITY_MANIFEST_FILES: ReadonlySet<string> = new Set([
  COLLECTION_MANIFEST_FILE,
  FOLDER_MANIFEST_FILE,
  RULE_MANIFEST_FILE,
  REQUEST_MANIFEST_FILE,
  GRPC_REQUEST_MANIFEST_FILE,
  WEBSOCKET_REQUEST_MANIFEST_FILE,
  MQTT_REQUEST_MANIFEST_FILE,
  GRAPHQL_REQUEST_MANIFEST_FILE,
  TEMPLATE_MANIFEST_FILE,
  SPEC_MANIFEST_FILE,
  MOCK_MANIFEST_FILE,
  LIVE_WORKFLOW_MANIFEST_FILE,
  LIVE_VARIABLE_MANIFEST_FILE,
]);

// ── Environment file naming (no `path` field — name-derived) ─────────

export const SECRET_FILE_SUFFIX = '.secret.yaml';
export const SECRET_TEMPLATE_FILE_SUFFIX = '.secret.yaml.template';

/** `environments/<slug>-<uid>.yaml`. */
export function environmentFilePath(environment: Pick<Environment, 'uid' | 'name'>): string {
  return `${ENVIRONMENTS_DIR}/${toFolderName(environment.name, environment.uid)}.yaml`;
}

/** `environments/<slug>-<uid>.secret.yaml` — gitignored. */
export function environmentSecretFilePath(environment: Pick<Environment, 'uid' | 'name'>): string {
  return `${ENVIRONMENTS_DIR}/${toFolderName(environment.name, environment.uid)}${SECRET_FILE_SUFFIX}`;
}

/** `environments/<slug>-<uid>.secret.yaml.template` — committed skeleton. */
export function environmentSecretTemplateFilePath(environment: Pick<Environment, 'uid' | 'name'>): string {
  return `${ENVIRONMENTS_DIR}/${toFolderName(environment.name, environment.uid)}${SECRET_TEMPLATE_FILE_SUFFIX}`;
}

// ── Unknown-field document keys ──────────────────────────────────────

/**
 * Keys for the per-document unknown-field rows map ({@link
 * TreeUnknownFields}). Entities key by uid; the three singleton
 * documents use these reserved keys (uids are 8-char lowercase
 * alphanumerics, so the bracketed forms can never collide).
 */
export const WORKSPACE_DOC_KEY = '[workspace]';
export const WORKSPACE_VARS_DOC_KEY = '[workspace-vars]';
export const VAULT_DOC_KEY = '[vault]';
export const TRUSTED_ROOTS_DOC_KEY = '[trusted-roots]';
/** The rules file's: it holds no fields, so no rows are ever kept under it — the key names the document where one is answered for. */
export const SPEC_RULES_DOC_KEY = '[spec-rules]';
