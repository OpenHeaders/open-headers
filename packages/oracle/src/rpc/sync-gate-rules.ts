/**
 * The gate table of the sync + awareness dispatcher — what each
 * surface-shaped channel asks of the resolver before its handler runs
 * (the unified-oracle model §5.8), and on which workspace.
 *
 * A rule names the capability its decision is audited and refused
 * under and, where the table of acts has a name for the channel (the
 * Permissions plan, section 2), the act the resolver is asked. Three
 * channels name none and ask their capability: the workspace list,
 * which anyone admitted reads, and the two that apply a batch whose
 * acts are its writes' own — a batch sent whole, and a "Not accepted"
 * entry applied again.
 *
 * A rule is asked of a peer a hub serves and of the host's own person
 * alike, unless it says why its own person is not asked. Four rules
 * say a peer is not served their channel at all: what it reads or
 * applies again is the host's own.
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
import { peekActiveWorkspaceId } from '../sync';

export interface SyncGateRule {
  /** The name the decision is audited under and a refusal carries. */
  readonly capability: Capability;
  /** The act the resolver is asked; absent where the capability itself is asked. */
  readonly act?: WorkspaceAct;
  /**
   * Why the host's own person is not asked the rule, where they are not.
   * `not-asked`: the channel writes state that is the host's own and
   * never syncs. `at-the-door`: the batch the channel applies is judged
   * where it is applied, by what each of its writes asks.
   */
  readonly ownPerson?: 'not-asked' | 'at-the-door';
  /**
   * Why a peer a hub serves is not answered, where it is not.
   * `not-served`: the channel reads or applies again what is the host's
   * own and never leaves it by this road, so to a peer the dispatcher
   * does not own the channel.
   */
  readonly peer?: 'not-served';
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

/** A batch sent whole is applied to the workspace its first write names. */
const APPLY_WORKSPACE_ID: SyncGateRule['resolveWorkspaceId'] = (msg) => {
  const request = msg as unknown as SyncApplyRequest;
  return request.batch?.mutations[0]?.workspaceId;
};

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
    { capability: 'workspace.write', ownPerson: 'at-the-door', resolveWorkspaceId: APPLY_WORKSPACE_ID },
  ],

  ...SNAPSHOT_READ_CHANNELS.map((type) => [type, aRead('workspace:read')] as const),

  // The vault — a page's read of its own host's. Reading a workspace is
  // not reading its vault: a hub hands one to a peer on its own plane,
  // by the vault's reach (`../sync/vault-holder`), never on this one.
  ['oh.sync.snapshotVault', { ...aRead('workspace:read'), peer: 'not-served' }],

  // The "Not accepted" record — what this host's person changed and the
  // server refused. Never on a wire, so never read by a peer.
  ['oh.sync.snapshotNotAccepted', { ...aRead('workspace:read'), peer: 'not-served' }],

  // An entry of that record applied again: its writes minted fresh by
  // this host and judged at the door, as a batch sent whole is.
  [
    'oh.sync.applyNotAcceptedAgain',
    {
      capability: 'workspace.write',
      ownPerson: 'at-the-door',
      peer: 'not-served',
      resolveWorkspaceId: WORKSPACE_ID_FROM_MESSAGE,
    },
  ],

  // The person's version of an entry's item, made by this host from the
  // writes the record holds: a read of the record, so as the record is.
  ['oh.sync.readNotAcceptedVersion', { ...aRead('workspace:read'), peer: 'not-served' }],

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

/** Whether a peer a hub serves is answered on `type`. */
export function servesAPeer(type: string): boolean {
  return SYNC_GATE_RULES.get(type)?.peer !== 'not-served';
}

/** Ask the resolver what a rule asks, on the workspace the rule resolved. */
export function judgeSyncGateRule(
  rule: SyncGateRule,
  snapshot: IdentitySnapshot | null,
  workspaceId: string | null,
): CapabilityDecision {
  const ctx = workspaceId === null ? {} : { workspaceId };
  return rule.act === undefined ? hasCapability(snapshot, rule.capability, ctx) : hasAct(snapshot, rule.act, ctx);
}
