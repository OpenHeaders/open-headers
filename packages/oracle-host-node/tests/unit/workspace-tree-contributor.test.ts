/**
 * Who a committed write adds to a pending commit's contributors
 * (the git-sync plan §23.6): the user its envelope names, where the
 * write arrived from another host — never a write made on this host,
 * whoever it names.
 */

import type { MutationEnvelope, MutatorContext } from '@openheaders/core/sync';
import { buildAddEnvironmentBatch } from '@openheaders/core/sync-builders/mutations/env-mutations';
import type { Environment } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';
import { contributorOf } from '../../src/workspace-tree/runtime/commit';

const ENVIRONMENT: Environment = { schemaVersion: 5, uid: 'envaaaaa', name: 'Staging', variables: [] };

function envelopeBy(userId?: string): MutationEnvelope {
  const ctx: MutatorContext = {
    workspaceId: 'ws-contributor',
    hlc: { physicalMs: 1_000, logical: 0, nodeId: 'seed' },
    surfaceId: 'mcp',
    deviceId: 'd0',
    ...(userId !== undefined ? { userId } : {}),
  };
  return buildAddEnvironmentBatch({ environment: ENVIRONMENT }, ctx).batch.mutations[0];
}

describe('contributorOf', () => {
  it('a write that arrived from another host adds the user it names', () => {
    expect(contributorOf({ envelope: envelopeBy('user-jane-doe'), applyOrigin: 'inbound' })).toBe('user-jane-doe');
  });

  it('a write made on this host adds nobody, whoever it names', () => {
    expect(contributorOf({ envelope: envelopeBy('user-jane-doe'), applyOrigin: 'local' })).toBeUndefined();
  });

  it('a write that names nobody adds nobody', () => {
    expect(contributorOf({ envelope: envelopeBy(), applyOrigin: 'inbound' })).toBeUndefined();
  });
});
