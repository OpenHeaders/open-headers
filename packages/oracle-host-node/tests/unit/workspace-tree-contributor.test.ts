/**
 * Who a committed write adds to a pending commit's contributors
 * (the git-sync plan §23.6): the user its envelope names, where the
 * write arrived from another host — never a write made on this host,
 * whoever it names, and never a row this host seeded from a snapshot,
 * though the seed names the row's author.
 */

import type { MutationEnvelope, MutatorContext } from '@openheaders/core/sync';
import { authoredSeedBatches } from '@openheaders/core/sync-builders/authored-seed';
import { buildAddEnvironmentBatch } from '@openheaders/core/sync-builders/mutations/env-mutations';
import type { Environment } from '@openheaders/core/types';
import { hasRecentlyApplied } from '@openheaders/oracle/sync';
import { describe, expect, it } from 'vitest';
import { contributorOf } from '../../src/workspace-tree/runtime/commit';

const ENVIRONMENT: Environment = { schemaVersion: 5, uid: 'envaaaaa', name: 'Staging', variables: [] };

const context = (userId?: string): MutatorContext => ({
  workspaceId: 'ws-contributor',
  hlc: { physicalMs: 1_000, logical: 0, nodeId: 'seed' },
  surfaceId: 'mcp',
  deviceId: 'd0',
  ...(userId !== undefined ? { userId } : {}),
});

function envelopeBy(userId?: string): MutationEnvelope {
  return buildAddEnvironmentBatch({ environment: ENVIRONMENT }, context(userId)).batch.mutations[0];
}

const arrived = (envelope: MutationEnvelope) => (mutationId: string) => mutationId === envelope.mutationId;
const madeHere = () => false;

describe('contributorOf', () => {
  it('a write that arrived from another host adds the user it names', () => {
    const envelope = envelopeBy('user-jane-doe');
    expect(contributorOf({ envelope }, arrived(envelope))).toBe('user-jane-doe');
  });

  it('a write made on this host adds nobody, whoever it names', () => {
    expect(contributorOf({ envelope: envelopeBy('user-jane-doe') }, madeHere)).toBeUndefined();
  });

  it('a write that names nobody adds nobody', () => {
    const envelope = envelopeBy();
    expect(contributorOf({ envelope }, arrived(envelope))).toBeUndefined();
  });

  it('a row seeded from a snapshot adds nobody, though its seed names the row’s author', () => {
    const [seed] = authoredSeedBatches(
      { by: 'user-jane-doe' },
      (ctx) => buildAddEnvironmentBatch({ environment: ENVIRONMENT }, ctx).batch,
      () => context(),
    );
    const envelope = seed.mutations[0];

    expect(envelope.origin.userId).toBe('user-jane-doe');
    expect(contributorOf({ envelope }, hasRecentlyApplied)).toBeUndefined();
  });
});
