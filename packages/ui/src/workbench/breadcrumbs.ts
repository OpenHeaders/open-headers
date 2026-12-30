/**
 * Breadcrumb path computation for a single editor tab. Extracted so
 * EditorGroupRenderer can compute per-leaf breadcrumbs without App.tsx
 * having to render only one breadcrumb tied to the globally-focused
 * tab. The logic is identical to what lived inline as a useMemo;
 * moving it into a pure function keeps each leaf independent.
 *
 * The leaf segment (the entity's own label) is supplied by the caller
 * as `displayLabel` — typically `tabDisplayLabel(tab, lookups)` from
 * `tab-display.ts`. SoC: this module only computes the parent trail;
 * the leaf-name source of truth lives in one place, used by both the
 * tab strip and the breadcrumb so they can never disagree.
 */

import type {
  CollectionTree,
  GrpcRequest,
  MqttRequest,
  Request,
  Rule,
  TreeNode,
  WebSocketRequest,
} from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { CollectionFamily } from '@openheaders/ui/shared/variables';
import { administrationTrail } from './components/server-admin/administration-nav';
import { containerTabFamily } from './hooks/tab-openers/container-tab';
import type { WorkbenchTab } from './types';
import { isUnsavedRequestTab } from './unsaved-request';

/** The breadcrumb's first word for a tree's collections and folders. */
function familyRoot(family: CollectionFamily, t: Translate): string {
  if (family === 'request') return t('workbench.shell.breadcrumbs.apiRequests');
  if (family === 'template') return t('workbench.shell.breadcrumbs.templates');
  return t('workbench.shell.breadcrumbs.rules');
}

/**
 * Label for the grey "Scratch" breadcrumb segment injected before an
 * unsaved entity. Entity-typed ("Scratch Rule" vs "Scratch Request") so
 * the breadcrumb conveys both that the tab is transient AND what kind
 * of thing it will become once saved. Returns null for a tab whose
 * thing is saved.
 */
export function scratchLabelFor(tab: WorkbenchTab, t: Translate): string | null {
  if (isUnsavedRequestTab(tab)) return t('workbench.scratch.request');
  switch (tab.mode) {
    case 'request-create':
      return t('workbench.scratch.request');
    case 'rule-create':
      return t('workbench.scratch.rule');
    case 'live-variable-create':
      return t('workbench.scratch.variable');
    case 'live-workflow-create':
      return t('workbench.scratch.workflow');
    default:
      return null;
  }
}

export function computeBreadcrumbs(
  tab: WorkbenchTab | undefined,
  displayLabel: string,
  rules: Rule[],
  localCollectionTrees: CollectionTree[],
  requestCollectionTrees: readonly CollectionTree[],
  requests: readonly Request[],
  templateCollectionTrees: readonly CollectionTree[],
  t: Translate,
  grpcRequests: readonly GrpcRequest[] = [],
  websocketRequests: readonly WebSocketRequest[] = [],
  mqttRequests: readonly MqttRequest[] = [],
): string[] {
  if (!tab) return [];

  if (tab.mode === 'settings') return [t('workbench.shell.breadcrumbs.settings')];
  if (tab.mode === 'whats-new') return [t('workbench.shell.breadcrumbs.whatsNew')];

  if (tab.mode === 'workspace-manager') return [t('workbench.shell.breadcrumbs.workspaces')];
  if (tab.mode === 'server-admin') {
    // Root noun + the nav's way down to the page the Administration tab shows.
    const trail = administrationTrail(tab.serverAdminSection ?? 'users');
    return [t('workbench.shell.breadcrumbs.serverAdmin'), ...trail.map((key) => t(key))];
  }
  if (tab.mode === 'env-edit') return [t('workbench.shell.breadcrumbs.environments'), displayLabel];
  if (tab.mode === 'spec-edit') return [t('workbench.shell.breadcrumbs.specs'), displayLabel];
  if (tab.mode === 'rules-file') return [t('workbench.shell.breadcrumbs.specs'), displayLabel];
  if (tab.mode === 'mock-edit') return [t('workbench.shell.breadcrumbs.mocks'), displayLabel];
  if (tab.mode === 'workspace-vars') return [t('workbench.shell.breadcrumbs.workspaceVariables')];
  if (tab.mode === 'vault') return [t('workbench.shell.breadcrumbs.vault')];
  if (tab.mode === 'script-packages') return [t('workbench.shell.breadcrumbs.packageLibrary')];
  if (tab.mode === 'request-edit' && tab.requestUid) {
    const req = requests.find((r) => r.uid === tab.requestUid);
    if (req) {
      for (const col of requestCollectionTrees) {
        const trail: string[] = [];
        const findRequest = (nodes: TreeNode[]): boolean => {
          for (const n of nodes) {
            if (n.type === 'request' && n.uid === req.uid) return true;
            if (n.type === 'folder') {
              trail.push(n.name);
              if (findRequest(n.children)) return true;
              trail.pop();
            }
          }
          return false;
        };
        if (findRequest(col.tree)) {
          return [t('workbench.shell.breadcrumbs.apiRequests'), col.name, ...trail, displayLabel];
        }
      }
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'grpc-edit' && tab.grpcRequestUid) {
    const hit = computeRequestTrail(tab.grpcRequestUid, requestCollectionTrees);
    if (hit) {
      return [t('workbench.shell.breadcrumbs.apiRequests'), hit.collectionName, ...hit.folderTrail, displayLabel];
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'websocket-edit' && tab.websocketRequestUid) {
    const hit = computeRequestTrail(tab.websocketRequestUid, requestCollectionTrees);
    if (hit) {
      return [t('workbench.shell.breadcrumbs.apiRequests'), hit.collectionName, ...hit.folderTrail, displayLabel];
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'mqtt-edit' && tab.mqttRequestUid) {
    const hit = computeRequestTrail(tab.mqttRequestUid, requestCollectionTrees);
    if (hit) {
      return [t('workbench.shell.breadcrumbs.apiRequests'), hit.collectionName, ...hit.folderTrail, displayLabel];
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'graphql-edit' && tab.graphqlRequestUid) {
    const hit = computeRequestTrail(tab.graphqlRequestUid, requestCollectionTrees);
    if (hit) {
      return [t('workbench.shell.breadcrumbs.apiRequests'), hit.collectionName, ...hit.folderTrail, displayLabel];
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'response-example') {
    // Frozen example under a request — extend the parent request's
    // trail with the example's own label.
    if (tab.requestUid) {
      const req = requests.find((r) => r.uid === tab.requestUid);
      if (req) {
        const hit = computeRequestTrail(req.uid, requestCollectionTrees);
        if (hit) {
          return [
            t('workbench.shell.breadcrumbs.apiRequests'),
            hit.collectionName,
            ...hit.folderTrail,
            req.name,
            displayLabel,
          ];
        }
        return [t('workbench.shell.breadcrumbs.apiRequests'), req.name, displayLabel];
      }
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'grpc-response-example') {
    // Captured gRPC example under a gRPC request — the response-example
    // treatment applied to the sibling family (the tree holds both leaf
    // kinds, and `computeRequestTrail` matches either by uid).
    if (tab.grpcRequestUid) {
      const req = grpcRequests.find((r) => r.uid === tab.grpcRequestUid);
      if (req) {
        const hit = computeRequestTrail(req.uid, requestCollectionTrees);
        if (hit) {
          return [
            t('workbench.shell.breadcrumbs.apiRequests'),
            hit.collectionName,
            ...hit.folderTrail,
            req.name,
            displayLabel,
          ];
        }
        return [t('workbench.shell.breadcrumbs.apiRequests'), req.name, displayLabel];
      }
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'ws-response-example') {
    // Captured WebSocket session under a WebSocket request — the
    // grpc-response-example treatment applied to the third family.
    if (tab.websocketRequestUid) {
      const req = websocketRequests.find((r) => r.uid === tab.websocketRequestUid);
      if (req) {
        const hit = computeRequestTrail(req.uid, requestCollectionTrees);
        if (hit) {
          return [
            t('workbench.shell.breadcrumbs.apiRequests'),
            hit.collectionName,
            ...hit.folderTrail,
            req.name,
            displayLabel,
          ];
        }
        return [t('workbench.shell.breadcrumbs.apiRequests'), req.name, displayLabel];
      }
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'mqtt-response-example') {
    // Captured MQTT session under an MQTT request — the same treatment
    // applied to the fourth family.
    if (tab.mqttRequestUid) {
      const req = mqttRequests.find((r) => r.uid === tab.mqttRequestUid);
      if (req) {
        const hit = computeRequestTrail(req.uid, requestCollectionTrees);
        if (hit) {
          return [
            t('workbench.shell.breadcrumbs.apiRequests'),
            hit.collectionName,
            ...hit.folderTrail,
            req.name,
            displayLabel,
          ];
        }
        return [t('workbench.shell.breadcrumbs.apiRequests'), req.name, displayLabel];
      }
    }
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'request-create') {
    const colId = tab.preferredCollectionId;
    const col = colId ? requestCollectionTrees.find((c) => c.uid === colId) : null;
    const folderTrail = tab.preferredFolderPath
      ? tab.preferredFolderPath.split('/').filter((seg) => seg.length > 0)
      : [];
    if (col) return [t('workbench.shell.breadcrumbs.apiRequests'), col.name, ...folderTrail, displayLabel];
    return [t('workbench.shell.breadcrumbs.apiRequests'), displayLabel];
  }
  if (tab.mode === 'rule-create') {
    const colId = tab.preferredCollectionId;
    const col = colId ? localCollectionTrees.find((c) => c.uid === colId) : null;
    const folderTrail = tab.preferredFolderPath
      ? tab.preferredFolderPath.split('/').filter((seg) => seg.length > 0)
      : [];
    if (col) return [t('workbench.shell.breadcrumbs.rules'), col.name, ...folderTrail, displayLabel];
    return [t('workbench.shell.breadcrumbs.rules'), displayLabel];
  }

  if (tab.mode === 'live-workflow-edit') return [t('workbench.shell.breadcrumbs.workflows'), displayLabel];
  if (tab.mode === 'live-workflow-create') return [t('workbench.shell.breadcrumbs.workflows'), displayLabel];
  if (tab.mode === 'live-variable-edit') return [t('workbench.shell.breadcrumbs.liveVariables'), displayLabel];
  if (tab.mode === 'live-variable-create') return [t('workbench.shell.breadcrumbs.liveVariables'), displayLabel];
  if (tab.mode === 'live-vars') return [t('workbench.shell.breadcrumbs.liveVariables')];

  if (tab.mode === 'collection-overview') {
    // One tab mode for the three trees: the tab's id says which, so the
    // root reads right before that tree holds the collection.
    return [familyRoot(containerTabFamily(tab.id), t), displayLabel];
  }

  if (tab.mode === 'folder-overview' && tab.entityId) {
    // The root by the tab's id, as a collection's; the way down to the
    // folder from its own tree, once that tree holds it.
    const family = containerTabFamily(tab.id);
    const root = familyRoot(family, t);
    const trees =
      family === 'request'
        ? requestCollectionTrees
        : family === 'template'
          ? templateCollectionTrees
          : localCollectionTrees;
    for (const col of trees) {
      const trail: string[] = [];
      const walk = (nodes: TreeNode[]): boolean => {
        for (const n of nodes) {
          if (n.type === 'folder' && n.uid === tab.entityId) return true;
          if (n.type === 'folder') {
            trail.push(n.name);
            if (walk(n.children)) return true;
            trail.pop();
          }
        }
        return false;
      };
      if (walk(col.tree)) return [root, col.name, ...trail, displayLabel];
    }
    return [root, displayLabel];
  }

  if (
    tab.mode === 'proxy-request-inspect' ||
    tab.mode === 'live-network-request-inspect' ||
    tab.mode === 'live-storage-doc-inspect' ||
    tab.mode === 'session-replay-request-inspect'
  ) {
    // Captured-traffic inspect tabs are minted from the Traffic Monitor
    // (archived-session tabs included) — the trail names their origin,
    // not the Rules default.
    return [t('workbench.toolWindows.trafficMonitor'), displayLabel];
  }

  // A file's diff is minted from the git panes — the trail names them.
  if (tab.mode === 'git-diff') return [t('workbench.toolWindows.versionControl'), displayLabel];

  if (tab.mode === 'edit' && tab.ruleUid) {
    const rule = rules.find((r) => r.uid === tab.ruleUid);
    if (rule) {
      for (const col of localCollectionTrees) {
        const trail: string[] = [];
        const findRule = (nodes: TreeNode[]): boolean => {
          for (const n of nodes) {
            if (n.type === 'rule' && n.uid === rule.uid) return true;
            if (n.type === 'folder') {
              trail.push(n.name);
              if (findRule(n.children)) return true;
              trail.pop();
            }
          }
          return false;
        };
        if (findRule(col.tree)) return [t('workbench.shell.breadcrumbs.rules'), col.name, ...trail, displayLabel];
      }
    }
    return [t('workbench.shell.breadcrumbs.rules'), displayLabel];
  }

  return [t('workbench.shell.breadcrumbs.rules'), displayLabel];
}

/**
 * Resolve the collection + folder trail for a single request uid against
 * a list of request collection trees. Returns `null` when the request
 * isn't found (deleted, or viewer looking at a stale snapshot).
 *
 * Shape is intentionally structured (`{ collectionName, folderTrail }`)
 * rather than a pre-joined string so callers decide how to render —
 * e.g., the Workflow step editor builds a Select option showing
 * `<method> <name>` on one line and `collection / folder` on the next.
 */
export function computeRequestTrail(
  requestUid: string,
  collectionTrees: readonly CollectionTree[],
): { collectionName: string; folderTrail: string[] } | null {
  for (const col of collectionTrees) {
    const folderTrail: string[] = [];
    const find = (nodes: TreeNode[]): boolean => {
      for (const n of nodes) {
        if (
          (n.type === 'request' ||
            n.type === 'grpc-request' ||
            n.type === 'websocket-request' ||
            n.type === 'mqtt-request' ||
            n.type === 'graphql-request') &&
          n.uid === requestUid
        )
          return true;
        if (n.type === 'folder') {
          folderTrail.push(n.name);
          if (find(n.children)) return true;
          folderTrail.pop();
        }
      }
      return false;
    };
    if (find(col.tree)) return { collectionName: col.name, folderTrail };
  }
  return null;
}
