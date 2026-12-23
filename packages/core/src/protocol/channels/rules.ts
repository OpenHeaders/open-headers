/**
 * Rule-domain bridge RPCs — rule CRUD (local + desktop-routed), local
 * collection / folder management, per-tab telemetry, and active-rule
 * resolution.
 */

import type { InspectorRequestSnapshot, InspectorResponseSnapshot } from '../../request-lifecycle';
import type {
  ActiveRule,
  Collection,
  CollectionTree,
  NetworkThrottleConditions,
  Rule,
  RuleDraft,
  SiteWorkerState,
  TabSystemOverrides,
  TabTelemetrySnapshot,
} from '../../types';
import type { FolderDescriptor } from './common';

export interface RuleRpc {
  // ── Rule CRUD (local + desktop-routed) ─────────────────────────
  deleteRule: {
    req: { ruleId: string };
    res: { success: boolean; error?: string };
  };
  createRuleDraft: {
    req: { draft: RuleDraft };
    res: { success: boolean; nonce?: string; error?: string };
  };
  takeRuleDraft: {
    req: { nonce: string };
    res: { success: boolean; draft: RuleDraft | null };
  };
  setCacheBypass: {
    req: { tabId: number; enabled: boolean };
    res: { success: boolean; error?: string };
  };
  getSiteWorkerState: {
    req: { tabId: number };
    res: { state: SiteWorkerState };
  };
  setSiteWorkerBypassStopped: {
    req: { tabId: number; stopped: boolean };
    res: { success: boolean };
  };
  // For the site of the tab named: the background reads which site that is.
  setSiteWorkerOff: {
    req: { tabId: number; off: boolean };
    res: { success: boolean };
  };
  clearSiteWorkerCopies: {
    req: { tabId: number };
    res: { success: boolean };
  };
  setNetworkConditions: {
    req: { tabId: number; conditions: NetworkThrottleConditions | null };
    res: { success: boolean; error?: string };
  };
  getNetworkConditions: {
    req: { tabId: number };
    res: { conditions: NetworkThrottleConditions | null };
  };
  setTabOverrides: {
    req: { tabId: number; overrides: TabSystemOverrides | null };
    res: { success: boolean; error?: string };
  };
  getTabOverrides: {
    req: { tabId: number };
    res: { overrides: TabSystemOverrides | null };
  };
  setCdpTabPin: {
    req: { tabId: number; pinned: boolean };
    res: { success: boolean; error?: string };
  };
  resumeCdpTab: {
    req: { tabId: number };
    res: { success: boolean; error?: string };
  };
  openInspectorWindow: {
    req: { tabId: number };
    res: { ok: boolean; reason?: 'unavailable' | 'not-inspectable' | 'failed' };
  };
  setInspectorWindowFollow: {
    req: { follow: boolean };
    res: { ok: boolean };
  };
  setInspectorWindowUnsaved: {
    req: { unsaved: boolean };
    res: { ok: boolean };
  };
  getLocalRules: {
    req: Record<string, never>;
    res: { rules: Rule[] };
  };
  getLocalCollections: {
    req: Record<string, never>;
    res: { collections: Collection[] };
  };
  getLocalCollectionTrees: {
    req: Record<string, never>;
    res: { collectionTrees: CollectionTree[] };
  };
  getLocalFolders: {
    req: Record<string, never>;
    res: { folders: unknown[] };
  };
  createLocalFolder: {
    req: { name: string; parentPath: string };
    res: { success: boolean; folder?: FolderDescriptor };
  };
  renameLocalFolder: {
    req: { folderUid: string; name: string };
    res: { success: boolean };
  };
  deleteLocalFolder: {
    req: { folderUid: string };
    res: { success: boolean };
  };
  createLocalCollection: {
    req: { name: string };
    res: { success: boolean; collection?: Collection };
  };
  renameLocalCollection: {
    req: { collectionUid: string; name: string };
    res: { success: boolean };
  };
  deleteLocalCollection: {
    req: { collectionUid: string };
    res: { success: boolean };
  };

  // ── Host capability probes ─────────────────────────────────────
  // Whether the SW can run bypassCSP inject code CSP-exempt (the
  // browser's user-scripts privilege is granted right now). Backs the
  // `cspExemptInjection` capability the rule editor's hint reads.
  getCspExemptInjection: {
    req: Record<string, never>;
    res: { available: boolean };
  };

  // ── Per-tab telemetry + active rules ───────────────────────────
  getActiveRulesForTab: {
    req: { tabId: number | undefined; tabUrl: string | undefined };
    res: { activeRules: ActiveRule[] };
  };
  getTabTelemetry: {
    req: { tabId: number };
    res: TabTelemetrySnapshot;
  };
  tabFire: {
    req: { ruleUid: string; url: string; t: number };
    res: { success: boolean };
  };
  // Two-sided response capture relayed by the injection wrapper — the served
  // body the page received plus the real server `original` (network source).
  // The background handler joins it to the request's lifecycle by (url, method,
  // start) since the page never knows the requestId.
  tabResponseOverride: {
    req: {
      ruleUid: string;
      url: string;
      method: string;
      startedAt: number;
      served: InspectorResponseSnapshot;
      original?: InspectorResponseSnapshot;
    };
    res: { success: boolean };
  };
  // The request-side twin — a request-body rule's two-sided capture.
  tabRequestOverride: {
    req: {
      ruleUid: string;
      url: string;
      method: string;
      startedAt: number;
      sent: InspectorRequestSnapshot;
      original?: InspectorRequestSnapshot;
    };
    res: { success: boolean };
  };
  // Per-message capture relayed by the ws/sse wrappers — the side of a
  // frame/event action the wire never carried. The background joins it to
  // the open stream's lifecycle by (tabId, url, time window). SSE captures
  // are always `receive` and carry the event type acted on.
  tabMessageCapture: {
    req: {
      ruleUid: string;
      url: string;
      t: number;
      direction: 'send' | 'receive';
      op: 'replaced' | 'dropped' | 'injected';
      eventName?: string;
      original?: string;
      delivered?: string;
    };
    res: { success: boolean };
  };
}
