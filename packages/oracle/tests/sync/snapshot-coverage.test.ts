/**
 * Snapshot-vocabulary tripwire — every per-workspace entity kind the
 * registry knows must have a slot in the wire snapshot.
 *
 * A kind missing from {@link WorkspaceSnapshot} silently vanishes on
 * every snapshot-bootstrap join AND on workspace duplicate, and the
 * SYNCED watermark then covers its mutations so no delta ever
 * backfills it (the gRPC/spec loss the 2026-08 live pass surfaced —
 * seven kinds had been added to the registry without ever entering
 * the snapshot). Adding a new per-workspace kind must extend the
 * mapping below, the protocol interface + schema, the builder, and
 * the applier — this test fails until the mapping half is done, and
 * the required interface keys force the builder/applier half through
 * the type-checker.
 *
 * A kind that must never ride a snapshot says so by name in
 * `NEVER_IN_A_SNAPSHOT`: it has no slot by rule, not by omission.
 */

import { WorkspaceSnapshotSchema } from '@openheaders/core/protocol';
import { describe, expect, it } from 'vitest';

import { WORKSPACE_REGISTRY } from '../../src/sync/entity-registry';

/** Registry entityType → WorkspaceSnapshot key. */
const SNAPSHOT_KEY_BY_ENTITY_TYPE: Record<string, string> = {
  rule: 'rules',
  environment: 'environments',
  collection: 'collections',
  folder: 'folders',
  'workspace-variables': 'workspaceVariables',
  vault: 'vault',
  'trusted-roots': 'trustedRoots',
  'spec-rules': 'specRules',
  'workspace-roots': 'workspaceRoots',
  request: 'requests',
  grpcRequest: 'grpcRequests',
  websocketRequest: 'websocketRequests',
  mqttRequest: 'mqttRequests',
  graphqlRequest: 'graphqlRequests',
  'request-collection': 'requestCollections',
  'request-folder': 'requestFolders',
  'response-example': 'responseExamples',
  grpcResponseExample: 'grpcResponseExamples',
  wsResponseExample: 'wsResponseExamples',
  mqttResponseExample: 'mqttResponseExamples',
  template: 'templates',
  'template-collection': 'templateCollections',
  'template-folder': 'templateFolders',
  'live-variable': 'liveVariables',
  'live-workflow': 'liveWorkflows',
  'script-package': 'scriptPackages',
  spec: 'specs',
  mock: 'mocks',
  'live-value': 'liveValues',
  'live-fallback-priority': 'liveFallbackPriority',
  'oauth-bundle': 'oauthBundles',
  'pause-markers': 'pauseMarkers',
  people: 'people',
  'layout-state': 'layoutState',
  files: 'files',
};

/**
 * The "Not accepted" record: what a person changed on this host and the
 * server refused. No joining peer, no duplicate and no export is handed
 * it, so no snapshot has a slot for it.
 */
const NEVER_IN_A_SNAPSHOT: ReadonlySet<string> = new Set(['not-accepted']);

describe('workspace snapshot vocabulary', () => {
  const schemaKeys = new Set(Object.keys(WorkspaceSnapshotSchema.entries));

  it('carries a slot for every registered per-workspace entity kind that rides a snapshot', () => {
    for (const registration of WORKSPACE_REGISTRY) {
      if (NEVER_IN_A_SNAPSHOT.has(registration.entityType)) continue;
      const key = SNAPSHOT_KEY_BY_ENTITY_TYPE[registration.entityType];
      expect(key, `entityType "${registration.entityType}" has no snapshot mapping`).toBeDefined();
      expect(schemaKeys.has(key), `snapshot schema is missing "${key}" (entityType "${registration.entityType}")`).toBe(
        true,
      );
    }
  });

  it('maps no stale kinds the registry no longer knows', () => {
    const registered = new Set(WORKSPACE_REGISTRY.map((r) => r.entityType));
    for (const entityType of [...Object.keys(SNAPSHOT_KEY_BY_ENTITY_TYPE), ...NEVER_IN_A_SNAPSHOT]) {
      expect(registered.has(entityType), `mapping names unregistered entityType "${entityType}"`).toBe(true);
    }
  });

  it('gives no slot to a kind that never rides a snapshot', () => {
    for (const entityType of NEVER_IN_A_SNAPSHOT) {
      expect(SNAPSHOT_KEY_BY_ENTITY_TYPE[entityType], `"${entityType}" is mapped to a slot`).toBeUndefined();
    }
  });
});
