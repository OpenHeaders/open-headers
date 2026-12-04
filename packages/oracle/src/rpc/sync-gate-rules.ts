/**
 * The gate table of the sync + awareness dispatcher — what each
 * surface-shaped channel asks of the resolver before its handler runs
 * (the unified-oracle model §5.8), and on which workspace.
 *
 * A rule names the capability its decision is audited and refused
 * under and, where the table of acts has a name for the channel (the
 * Permissions plan, section 2), the act the resolver is asked. Two
 * channels name none and ask their capability: the workspace list,
 * which anyone admitted reads, and a batch sent whole, whose acts are
 * its writes' own.
 *
 * A rule is asked of a peer a hub serves and of the host's own person
 * alike, unless it says how its own person is judged.
 */

import {
  type Capability,
  type CapabilityDecision,
  hasAct,
  hasCapability,
  type IdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { SyncApplyRequest } from '@openheaders/core/protocol';
import type { MutationEnvelope } from '@openheaders/core/sync';
import { peekActiveWorkspaceId } from '../sync';

export interface SyncGateRule {
  /** The name the decision is audited under and a refusal carries. */
  readonly capability: Capability;
  /** The act the resolver is asked; absent where the capability itself is asked. */
  readonly act?: WorkspaceAct;
  /**
   * How the host's own person is judged, where that differs from a peer.
   * `not-asked`: the channel writes state that is the host's own and
   * never syncs, so its person is not asked. `by-its-writes`: a batch
   * sent whole is judged by what each of its writes asks.
   */
  readonly ownPerson?: 'not-asked' | 'by-its-writes';
  /**
   * Resolve the workspaceId to gate against. Return `null` for
   * workspace-id-less capabilities (`workspace.list`, `daemon.admin`).
   * Return `undefined` to skip the check (handler will degrade
   * gracefully — e.g. snapshot reads with no workspaceId and no active
   * workspace return an empty list).
   */
  readonly resolveWorkspaceId: (message: Record<string, unknown>) => string | null | undefined;
}

const WORKSPACE_ID_FROM_MESSAGE: SyncGateRule['resolveWorkspaceId'] = (msg) => {
  const ws = msg.workspaceId;
  if (typeof ws === 'string' && ws.length > 0) return ws;
  return peekActiveWorkspaceId() ?? undefined;
};

/** The writes an `oh.sync.apply` frame carries, as sent. */
export function writesOfApply(message: Record<string, unknown>): readonly MutationEnvelope[] {
  const request = message as unknown as SyncApplyRequest;
  return request.batch?.mutations ?? [];
}

const APPLY_WORKSPACE_ID: SyncGateRule['resolveWorkspaceId'] = (msg) => writesOfApply(msg)[0]?.workspaceId;

const NO_WORKSPACE: SyncGateRule['resolveWorkspaceId'] = () => null;

function aRead(act: WorkspaceAct): SyncGateRule {
  return { capability: 'workspace.read', act, resolveWorkspaceId: WORKSPACE_ID_FROM_MESSAGE };
}

function aWrite(act: WorkspaceAct): SyncGateRule {
  return { capability: 'workspace.write', act, resolveWorkspaceId: WORKSPACE_ID_FROM_MESSAGE };
}

/** A write to the host's own activity feed — its read marks and its mutes, which never sync. */
function aWriteToTheHostsOwnFeed(act: WorkspaceAct): SyncGateRule {
  return { ...aWrite(act), ownPerson: 'not-asked' };
}

/** The per-workspace snapshot reads, a channel a kind — each a read of what syncs. */
const SNAPSHOT_READ_CHANNELS = [
  'oh.sync.snapshotRules',
  'oh.sync.snapshotEnvironments',
  'oh.sync.snapshotCollections',
  'oh.sync.snapshotWorkspaceVariables',
  'oh.sync.snapshotVault',
  'oh.sync.snapshotFolders',
  'oh.sync.snapshotRequests',
  'oh.sync.snapshotGrpcRequests',
  'oh.sync.snapshotWebSocketRequests',
  'oh.sync.snapshotMqttRequests',
  'oh.sync.snapshotGraphqlRequests',
  'oh.sync.snapshotRequestCollections',
  'oh.sync.snapshotRequestFolders',
  'oh.sync.snapshotTemplates',
  'oh.sync.snapshotTemplateCollections',
  'oh.sync.snapshotTemplateFolders',
  'oh.sync.snapshotLiveVariables',
  'oh.sync.snapshotLiveWorkflows',
  'oh.sync.snapshotScriptPackages',
  'oh.sync.snapshotResponseExamples',
  'oh.sync.snapshotGrpcResponseExamples',
  'oh.sync.snapshotWsResponseExamples',
  'oh.sync.snapshotMqttResponseExamples',
  'oh.sync.snapshotSpecs',
  'oh.sync.snapshotMocks',
  'oh.sync.snapshotOAuthBundle',
  'oh.sync.snapshotPauseMarkers',
  'oh.sync.snapshotPeople',
  'oh.sync.snapshotTrustedRoots',
  'oh.sync.snapshotSpecRules',
  'oh.sync.snapshotWorkspaceRoots',
  'oh.sync.snapshotLayoutState',
  'oh.sync.snapshotFallbackPriority',
  'oh.sync.snapshotFiles',
] as const;

export const SYNC_GATE_RULES: ReadonlyMap<string, SyncGateRule> = new Map<string, SyncGateRule>([
  // Canonical write entry point.
  [
    'oh.sync.apply',
    { capability: 'workspace.write', ownPerson: 'by-its-writes', resolveWorkspaceId: APPLY_WORKSPACE_ID },
  ],

  ...SNAPSHOT_READ_CHANNELS.map((type) => [type, aRead('workspace:read')] as const),

  // Workspace metadata list — "which workspaces exist on this host".
  // Allow for any installed snapshot; per-workspace visibility enforced
  // downstream on each row and each snapshot read.
  ['oh.sync.snapshotExtensionWorkspaces', { capability: 'workspace.list', resolveWorkspaceId: NO_WORKSPACE }],

  ['oh.sync.listActivity', aRead('activity:read')],
  ['oh.sync.listActivityMutes', aRead('activity:read')],
  ['oh.sync.markActivityRead', aWriteToTheHostsOwnFeed('activity:mark')],
  ['oh.sync.muteActivityEntity', aWriteToTheHostsOwnFeed('activity:mark')],
  ['oh.sync.unmuteActivityEntity', aWriteToTheHostsOwnFeed('activity:mark')],
  ['oh.sync.revertActivity', aWrite('activity:revert')],

  // Awareness — presence carries no privileged content; whoever reads
  // the workspace publishes and reads it.
  ['oh.awareness.publish', aRead('workspace:read')],
  ['oh.awareness.snapshot', aRead('workspace:read')],
]);

/** Ask the resolver what a rule asks, on the workspace the rule resolved. */
export function judgeSyncGateRule(
  rule: SyncGateRule,
  snapshot: IdentitySnapshot | null,
  workspaceId: string | null,
): CapabilityDecision {
  const ctx = workspaceId === null ? {} : { workspaceId };
  return rule.act === undefined ? hasCapability(snapshot, rule.capability, ctx) : hasAct(snapshot, rule.act, ctx);
}
