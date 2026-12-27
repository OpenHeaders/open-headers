/**
 * Workspace-export gatherer — reads host storage and composes a
 * `BuildWorkspaceExportInput` for the pure builder in
 * `@openheaders/core/workspace-export`.
 *
 * Host-neutral: every oracle-owning host (extension SW, desktop main
 * process, headless daemon) answers `exportWorkspace` through this
 * module. Source attribution (`app` / `appVersion` / `platform`) is
 * caller-supplied — the host knows what it is; the gatherer doesn't.
 *
 * The gatherer reads from host storage (not in-memory stores) so it
 * works for the active workspace AND for non-active workspaces. Same
 * pattern as `duplicateWorkspace`. Vault is gathered into the input
 * regardless of include mode — the builder enforces `vaultMode`
 * defaults to `'omitted'` and discards what it doesn't ship.
 *
 * Tree affiliation: the runtime keeps three parallel collection trees
 * (`rules/...`, `requests/...`, `templates/...`) with their own
 * collection + folder arrays. The export envelope flattens them into
 * single `entities.collections` / `entities.folders` arrays; the path
 * prefix preserves which tree each entry belonged to (the YAML
 * serializer keeps `path` for that reason — see
 * `packages/core/src/workspace-export/yaml.ts` header).
 */

import { callStepsOf, scanTemplateReferencesMany } from '@openheaders/core/live';
import {
  FOLDER_TREE_KINDS,
  REQUEST_FOLDER_TREE_KINDS,
  TEMPLATE_FOLDER_TREE_KINDS,
  type TreeParentKinds,
} from '@openheaders/core/sync';
import type {
  Collection,
  Environment,
  ExportSelection,
  Folder,
  LiveVariable,
  LiveWorkflow,
  Mock,
  Request,
  Rule,
  Spec,
  SpecRules,
  Template,
  TreeOrderRecord,
  WorkspaceVariables,
} from '@openheaders/core/types';
import type { BuildWorkspaceExportInput } from '@openheaders/core/workspace-export';
import { indexSegments, recordChildOrder, withOrder } from '@openheaders/core/workspace-tree';
import { hostStorage, type PersistedLocalFolder, wsKeys } from '@openheaders/oracle/storage';
import { loadTreeOrder } from '@openheaders/oracle/sync/caches/tree-order-cache';
import { getWorkspace } from '@openheaders/oracle/workspace/extension-workspace-store';

export type { ExportSelection } from '@openheaders/core/types';

export type ExportGatherScope =
  | { kind: 'workspace' }
  | {
      kind: 'selection';
      selection: ExportSelection;
      /**
       * Strict-literal mode (design §5.5): when `true`, ship exactly the
       * uids the caller picked — no descendant or parent-container
       * expansion. Recipients see missing-deps in the preview if a
       * referenced collection / folder isn't in their workspace. Default
       * is `false` (expand-to-deps so the import stands on its own).
       */
      strictLiteral?: boolean;
    };

interface GatherOptions {
  appVersion: string;
  /** Caller's resolved current platform — Chrome/Firefox/Edge/Safari/Electron/Node. */
  platform: BuildWorkspaceExportInput['source']['platform'];
  /** Caller's resolved app — `'extension' | 'desktop' | 'daemon' | 'web'`. */
  app: BuildWorkspaceExportInput['source']['app'];
}

interface GatherResult {
  /** Ready for `buildWorkspaceExport(...)`. */
  input: BuildWorkspaceExportInput;
}

/**
 * Folder records as persisted carry no `order` field (the codec's
 * `FolderSchema` declares it optional, so the envelope accepts the
 * persisted shape verbatim); `order` is stamped on the shipped set by
 * {@link stampChildOrder}.
 */
function toExportFolders(folders: PersistedLocalFolder[]): Folder[] {
  return folders;
}

const TREE_KINDS: ReadonlyArray<TreeParentKinds<string, string>> = [
  FOLDER_TREE_KINDS,
  REQUEST_FOLDER_TREE_KINDS,
  TEMPLATE_FOLDER_TREE_KINDS,
];

interface ShippedTree {
  collections: Collection[];
  folders: Folder[];
  rules: Rule[];
  requests: Request[];
  templates: Template[];
}

/**
 * Stamp every shipped collection's and folder's `order` from the
 * workspace's tree-order record — the merged child sequence the sidebar
 * renders, as directory segments (the git `order:` shape, which the
 * importer's emission plans against). Only children that ship are
 * named; a container the record does not list carries no key, and a
 * workspace without a record exports as before. The persisted
 * collection arrays are already in roots order, so the envelope needs
 * no workspace-level order.
 */
function stampChildOrder(shipped: ShippedTree, record: TreeOrderRecord): Pick<ShippedTree, 'collections' | 'folders'> {
  const segmentOf = indexSegments(
    shipped.collections,
    shipped.folders,
    shipped.rules,
    shipped.requests,
    shipped.templates,
  );
  const stamp = <T extends Collection | Folder>(entity: T, role: 'collectionType' | 'folderType'): T => {
    const kinds = TREE_KINDS.find((tree) => entity.path.startsWith(`${tree.treePrefix}/`));
    if (!kinds) return entity;
    return withOrder(entity, recordChildOrder(record, { type: kinds[role], uid: entity.uid }, segmentOf));
  };
  return {
    collections: shipped.collections.map((collection) => stamp(collection, 'collectionType')),
    folders: shipped.folders.map((folder) => stamp(folder, 'folderType')),
  };
}

interface ExpandedSelection {
  rules: Set<string>;
  requests: Set<string>;
  templates: Set<string>;
  environments: Set<string>;
  liveWorkflows: Set<string>;
  liveVariables: Set<string>;
  collections: Set<string>;
  folders: Set<string>;
  /**
   * Names of `{{workspace.X}}` references discovered while scanning
   * selected entities for transitive deps. Empty in `strictLiteral`
   * mode. Drives the workspace-vars filter applied below — only
   * referenced names ship on selection scope (design §2.3 + §12 q1).
   */
  workspaceVarNames: Set<string>;
}

interface SelectionSources {
  collections: readonly Collection[];
  folders: readonly Folder[];
  rules: readonly Rule[];
  requests: readonly Request[];
  templates: readonly Template[];
  environments: readonly Environment[];
  liveWorkflows: readonly LiveWorkflow[];
  liveVariables: readonly LiveVariable[];
}

/**
 * Resolve a user-picked `ExportSelection` into the concrete uid sets the
 * gatherer should ship. Collections and folders expand to descendant
 * folders/entities AND parent containers needed for the importer's path
 * + uid binding to resolve.
 */
function expandSelection(selection: ExportSelection, src: SelectionSources): ExpandedSelection {
  const rules = new Set<string>(selection.rules ?? []);
  const requests = new Set<string>(selection.requests ?? []);
  const templates = new Set<string>(selection.templates ?? []);
  const environments = new Set<string>(selection.environments ?? []);
  const liveWorkflows = new Set<string>(selection.liveWorkflows ?? []);
  const liveVariables = new Set<string>(selection.liveVariables ?? []);
  const collections = new Set<string>(selection.collections ?? []);
  const folders = new Set<string>(selection.folders ?? []);

  // Each entity's `path` is the slash-joined hierarchy
  // (`<tree>/<collection-slug>[/<folder-slug>...]`). Tree affiliation +
  // ancestry resolve from path — no separate `collectionId` /
  // `folderId` fields on the persisted shape.
  const pathStartsAt = (entityPath: string, ancestor: string): boolean =>
    entityPath === ancestor || entityPath.startsWith(`${ancestor}/`);

  for (const cid of selection.collections ?? []) {
    const col = src.collections.find((c) => c.uid === cid);
    if (!col) continue;
    const colPath = col.path;
    const tree = colPath.split('/')[0];
    for (const f of src.folders) {
      if (pathStartsAt(f.path, colPath) && f.path !== colPath) folders.add(f.uid);
    }
    if (tree === 'rules') {
      for (const r of src.rules) if (pathStartsAt(r.path, colPath)) rules.add(r.uid);
    } else if (tree === 'requests') {
      for (const r of src.requests) if (pathStartsAt(r.path, colPath)) requests.add(r.uid);
    } else if (tree === 'templates') {
      for (const t of src.templates) if (pathStartsAt(t.path, colPath)) templates.add(t.uid);
    }
  }

  for (const fid of selection.folders ?? []) {
    const folder = src.folders.find((f) => f.uid === fid);
    if (!folder) continue;
    const folderPath = folder.path;
    const tree = folderPath.split('/')[0];
    // Parent collection (path = `<tree>/<collection-slug>`) so the
    // recipient can resolve the folder's chain. Walk up the path and
    // match by-path against the collection list.
    const segs = folderPath.split('/');
    if (segs.length >= 2) {
      const parentColPath = `${segs[0]}/${segs[1]}`;
      const parentCol = src.collections.find((c) => c.path === parentColPath);
      if (parentCol) collections.add(parentCol.uid);
    }
    for (const f2 of src.folders) {
      if (pathStartsAt(f2.path, folderPath) && f2.path !== folderPath) folders.add(f2.uid);
    }
    if (tree === 'rules') {
      for (const r of src.rules) if (pathStartsAt(r.path, folderPath)) rules.add(r.uid);
    } else if (tree === 'requests') {
      for (const r of src.requests) if (pathStartsAt(r.path, folderPath)) requests.add(r.uid);
    } else if (tree === 'templates') {
      for (const t of src.templates) if (pathStartsAt(t.path, folderPath)) templates.add(t.uid);
    }
  }

  const expanded: ExpandedSelection = {
    rules,
    requests,
    templates,
    environments,
    liveWorkflows,
    liveVariables,
    collections,
    folders,
    workspaceVarNames: new Set<string>(),
  };
  expandTransitiveDeps(expanded, src);
  return expanded;
}

/**
 * Walk every string field of selected entities (rules, requests,
 * live-workflows, live-variables, templates) and pull in the entities
 * referenced via `{{env.X}}` / `{{live.X}}` / `{{collection.X}}` —
 * design §2.3, "transitive dependencies by default on selection scope".
 *
 * `{{workspace.X}}` references accumulate into
 * `expanded.workspaceVarNames` so the gatherer can filter the
 * `WorkspaceVariables` blob to only the referenced names.
 *
 * Iterates to a fixed point because newly-pulled-in workflows /
 * live-vars / collections may themselves reference more vars.
 */
function expandTransitiveDeps(expanded: ExpandedSelection, src: SelectionSources): void {
  // `{{env.X}}` resolves against the *variable* name, not the env
  // name. An env contributes when any of its variables matches — pull
  // in every env that carries a referenced name (a name can live in
  // multiple envs; ship them all so the recipient can pick the right
  // one at import time).
  const envsByVarName = new Map<string, Environment[]>();
  for (const env of src.environments) {
    for (const v of env.variables ?? []) {
      const list = envsByVarName.get(v.name) ?? [];
      if (!list.includes(env)) list.push(env);
      envsByVarName.set(v.name, list);
    }
  }

  const liveVarByName = new Map<string, LiveVariable>();
  for (const lv of src.liveVariables) liveVarByName.set(lv.name, lv);

  const workflowByUid = new Map<string, LiveWorkflow>();
  for (const wf of src.liveWorkflows) workflowByUid.set(wf.uid, wf);

  const requestByUid = new Map<string, Request>();
  for (const r of src.requests) requestByUid.set(r.uid, r);

  type ColWithVars = Collection & { variables?: { name: string }[] };
  const collectionsWithVar = new Map<string, ColWithVars>();
  for (const c of src.collections as ColWithVars[]) {
    for (const v of c.variables ?? []) {
      if (!collectionsWithVar.has(v.name)) collectionsWithVar.set(v.name, c);
    }
  }

  const collectStrings = (value: unknown, out: string[]): void => {
    if (value === null || value === undefined) return;
    if (typeof value === 'string') {
      out.push(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const v of value) collectStrings(v, out);
      return;
    }
    if (typeof value === 'object') {
      for (const v of Object.values(value as Record<string, unknown>)) collectStrings(v, out);
    }
  };

  let changed = true;
  while (changed) {
    changed = false;
    const strings: string[] = [];

    for (const r of src.rules) {
      if (!expanded.rules.has(r.uid)) continue;
      collectStrings((r as { conditions?: unknown }).conditions, strings);
      collectStrings((r as { action?: unknown }).action, strings);
    }
    for (const req of src.requests) {
      if (!expanded.requests.has(req.uid)) continue;
      collectStrings(req, strings);
    }
    for (const t of src.templates) {
      if (!expanded.templates.has(t.uid)) continue;
      collectStrings(t, strings);
    }
    for (const wf of src.liveWorkflows) {
      if (!expanded.liveWorkflows.has(wf.uid)) continue;
      collectStrings(wf.steps, strings);
      // Workflow-step `requestUid`s are also transitive deps — pull
      // the referenced request in (and its own template strings will
      // get scanned next iteration).
      for (const step of callStepsOf(wf)) {
        const req = requestByUid.get(step.requestUid);
        if (req && !expanded.requests.has(req.uid)) {
          expanded.requests.add(req.uid);
          changed = true;
        }
      }
    }
    for (const lv of src.liveVariables) {
      if (!expanded.liveVariables.has(lv.uid)) continue;
      // LV → workflow back-pointer is the only structural transitive
      // dep on live-vars (its capture path doesn't contain templates).
      const wf = workflowByUid.get(lv.workflowUid);
      if (wf && !expanded.liveWorkflows.has(wf.uid)) {
        expanded.liveWorkflows.add(wf.uid);
        changed = true;
      }
    }

    if (strings.length === 0) continue;
    const refs = scanTemplateReferencesMany(strings);

    for (const name of refs.live) {
      const lv = liveVarByName.get(name);
      if (lv && !expanded.liveVariables.has(lv.uid)) {
        expanded.liveVariables.add(lv.uid);
        changed = true;
      }
    }
    for (const r of refs.other) {
      if (r.namespace === 'env') {
        const envs = envsByVarName.get(r.name);
        if (envs) {
          for (const env of envs) {
            if (!expanded.environments.has(env.uid)) {
              expanded.environments.add(env.uid);
              changed = true;
            }
          }
        }
      } else if (r.namespace === 'workspace') {
        if (!expanded.workspaceVarNames.has(r.name)) {
          expanded.workspaceVarNames.add(r.name);
          changed = true;
        }
      } else if (r.namespace === 'collection') {
        const col = collectionsWithVar.get(r.name);
        if (col && !expanded.collections.has(col.uid)) {
          expanded.collections.add(col.uid);
          changed = true;
        }
      }
      // `vault` / `file` / `dynamic` / `step` / null — not
      // entity-resolvable from the gatherer's viewpoint. Vault is
      // gated separately by the include-mode control; the rest are
      // either runtime-only or workflow-internal.
    }
  }
}

/**
 * Strict-literal counterpart to `expandSelection`: ship exactly the uids
 * the caller picked, with no descendant / parent-container / transitive-
 * dep expansion. Workspace-vars also ship empty under strict-literal —
 * the recipient sees missing-deps for any unresolved references.
 */
function literalSelection(selection: ExportSelection): ExpandedSelection {
  return {
    rules: new Set<string>(selection.rules ?? []),
    requests: new Set<string>(selection.requests ?? []),
    templates: new Set<string>(selection.templates ?? []),
    environments: new Set<string>(selection.environments ?? []),
    liveWorkflows: new Set<string>(selection.liveWorkflows ?? []),
    liveVariables: new Set<string>(selection.liveVariables ?? []),
    collections: new Set<string>(selection.collections ?? []),
    folders: new Set<string>(selection.folders ?? []),
    workspaceVarNames: new Set<string>(),
  };
}

/**
 * Collect all collections/folders/etc for `scope`. PR 1 only handles
 * `'workspace'` and `'selection-rule'` (single rule). `'collection'`
 * and multi-select selection scopes land in PR 5.
 */
export async function gatherWorkspaceExport(
  workspaceId: string,
  scope: ExportGatherScope,
  opts: GatherOptions,
): Promise<GatherResult | null> {
  const meta = getWorkspace(workspaceId);
  if (!meta) return null;

  const k = wsKeys(workspaceId);
  const src = await hostStorage.getMany({
    rules: k.rules,
    collections: k.collections,
    folders: k.folders,
    requests: k.requests,
    requestCollections: k.requestCollections,
    requestFolders: k.requestFolders,
    templates: k.templates,
    templateCollections: k.templateCollections,
    templateFolders: k.templateFolders,
    environments: k.environments,
    workspaceVars: k.workspaceVars,
    liveWorkflows: k.liveWorkflows,
    liveVariables: k.liveVariables,
    specs: k.specs,
    specRules: k.specRules,
    mocks: k.mocks,
    defaultEnvironmentId: k.defaultEnvironmentId,
    vault: k.vault,
    trustedRoots: k.trustedRoots,
  });

  const allRules: Rule[] = src.rules ?? [];
  const allRequests: Request[] = src.requests ?? [];
  const allTemplates: Template[] = src.templates ?? [];
  const allEnvironments: Environment[] = src.environments ?? [];
  const allLiveWorkflows: LiveWorkflow[] = src.liveWorkflows ?? [];
  const allLiveVariables: LiveVariable[] = src.liveVariables ?? [];
  const allSpecs: Spec[] = src.specs ?? [];
  const allMocks: Mock[] = src.mocks ?? [];

  // Three parallel trees flatten into single arrays in the envelope.
  // Path prefix (`rules/...` / `requests/...` / `templates/...`)
  // preserves tree affiliation for the importer (PR 2).
  const allCollections: Collection[] = [
    ...((src.collections ?? []) as Collection[]),
    ...((src.requestCollections ?? []) as Collection[]),
    ...((src.templateCollections ?? []) as Collection[]),
  ];
  const allFolders: Folder[] = [
    ...toExportFolders(src.folders ?? []),
    ...toExportFolders(src.requestFolders ?? []),
    ...toExportFolders(src.templateFolders ?? []),
  ];

  let rules: Rule[];
  let requests: Request[];
  let templates: Template[];
  let environments: Environment[];
  let collections: Collection[];
  let folders: Folder[];
  let liveWorkflows: LiveWorkflow[];
  let liveVariables: LiveVariable[];
  let specs: Spec[];
  let specRules: SpecRules | undefined;
  let mocks: Mock[];
  let envelopeScope: BuildWorkspaceExportInput['scope'];
  let workspaceVarsOut: WorkspaceVariables | undefined;

  if (scope.kind === 'workspace') {
    rules = allRules;
    requests = allRequests;
    templates = allTemplates;
    environments = allEnvironments;
    collections = allCollections;
    folders = allFolders;
    liveWorkflows = allLiveWorkflows;
    liveVariables = allLiveVariables;
    specs = allSpecs;
    specRules = src.specRules;
    mocks = allMocks;
    envelopeScope = 'workspace';
    workspaceVarsOut = src.workspaceVars;
  } else {
    const picked = scope.strictLiteral
      ? literalSelection(scope.selection)
      : expandSelection(scope.selection, {
          collections: allCollections,
          folders: allFolders,
          rules: allRules,
          requests: allRequests,
          templates: allTemplates,
          environments: allEnvironments,
          liveWorkflows: allLiveWorkflows,
          liveVariables: allLiveVariables,
        });
    if (
      picked.rules.size === 0 &&
      picked.requests.size === 0 &&
      picked.templates.size === 0 &&
      picked.environments.size === 0 &&
      picked.liveWorkflows.size === 0 &&
      picked.liveVariables.size === 0 &&
      picked.collections.size === 0 &&
      picked.folders.size === 0
    ) {
      return null;
    }
    rules = allRules.filter((r) => picked.rules.has(r.uid));
    requests = allRequests.filter((r) => picked.requests.has(r.uid));
    templates = allTemplates.filter((t) => picked.templates.has(t.uid));
    environments = allEnvironments.filter((e) => picked.environments.has(e.uid));
    liveWorkflows = allLiveWorkflows.filter((w) => picked.liveWorkflows.has(w.uid));
    liveVariables = allLiveVariables.filter((v) => picked.liveVariables.has(v.uid));
    collections = allCollections.filter((c) => picked.collections.has(c.uid));
    folders = allFolders.filter((f) => picked.folders.has(f.uid));
    // Specs are not selectable yet (`ExportSelection` carries no spec
    // uids); selection-scope envelopes ship none — and so not the rules
    // file the workspace checks them against.
    specs = [];
    specRules = undefined;
    // Nor are mocks: nothing picks one, and a request that calls a
    // mock's address does not pull the mock in.
    mocks = [];
    envelopeScope = 'selection';

    // Filter workspaceVars to only the names referenced by the
    // selected entities (design §2.3 + §12 q1). In strict-literal
    // mode `workspaceVarNames` is empty, so the blob ships empty.
    const baseWsVars = src.workspaceVars;
    if (baseWsVars) {
      const filteredVars = baseWsVars.variables.filter((v) => picked.workspaceVarNames.has(v.name));
      workspaceVarsOut =
        filteredVars.length === baseWsVars.variables.length ? baseWsVars : { ...baseWsVars, variables: filteredVars };
    }
  }

  const treeOrder = await loadTreeOrder(workspaceId);
  const ordered = treeOrder
    ? stampChildOrder({ collections, folders, rules, requests, templates }, treeOrder)
    : { collections, folders };

  const input: BuildWorkspaceExportInput = {
    exportedAt: new Date().toISOString(),
    source: {
      app: opts.app,
      appVersion: opts.appVersion,
      platform: opts.platform,
      workspaceLabel: meta.name,
    },
    scope: envelopeScope,
    workspace: {
      uid: meta.id,
      name: meta.name,
      ...(meta.description !== undefined ? { description: meta.description } : {}),
      ...(meta.color !== undefined ? { color: meta.color } : {}),
      ...(meta.icon !== undefined ? { icon: meta.icon } : {}),
      ...(src.defaultEnvironmentId ? { defaultEnvironmentId: src.defaultEnvironmentId } : {}),
    },
    entities: {
      collections: ordered.collections,
      folders: ordered.folders,
      rules,
      requests,
      templates,
      environments,
      workspaceVars: workspaceVarsOut ?? { schemaVersion: 5, variables: [] },
      liveWorkflows,
      liveVariables,
      specs,
      ...(specRules ? { specRules } : {}),
      mocks,
      ...(src.vault ? { vault: src.vault } : {}),
      ...(src.trustedRoots ? { trustedRoots: src.trustedRoots } : {}),
    },
  };

  return { input };
}
