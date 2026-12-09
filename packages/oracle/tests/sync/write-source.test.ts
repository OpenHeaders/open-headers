/**
 * Where a batch comes from, as the engine's apply is told it (the
 * Permissions plan, section 2): what the store stamps on the fields
 * written, and what every surface is then broadcast.
 */

import type { FieldOrigin, MutatorContext } from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import type { Environment } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';
import { type BroadcastEvent, InMemoryBroadcast } from '../../src/sync/broadcast';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import { fieldOriginOf, madeFor, type WriteSource } from '../../src/sync/write-source';

const FOR_JANE_DOE = madeFor({ userId: 'user-jane-doe', snapshot: null });

const STAMPED: ReadonlyArray<[string, WriteSource, FieldOrigin]> = [
  ['inbound', 'inbound', 'inbound'],
  ["the host's own", 'host', 'local'],
  ["the host's own person's", 'person', 'local'],
  ["a named person's", FOR_JANE_DOE, 'local'],
];

const ctx: MutatorContext = {
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: 1, logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
};

const environment: Environment = {
  schemaVersion: 5,
  uid: 'env00001',
  path: 'environments/staging-env00001',
  name: 'Staging',
  variables: [],
};

function makeOracle(): { oracle: EntityOracle; events: BroadcastEvent[] } {
  const broadcast = new InMemoryBroadcast();
  const events: BroadcastEvent[] = [];
  broadcast.subscribe((event) => {
    events.push(event);
  });
  const oracle = new EntityOracle({
    workspaceId: 'ws-1',
    lock: async (_ws, _type, _id, fn) => fn(),
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast,
  });
  return { oracle, events };
}

describe('the source of a write', () => {
  it.each(STAMPED)('a batch that is %s stamps the fields it writes', (_said, source, origin) => {
    expect(fieldOriginOf(source)).toBe(origin);
  });

  it('a named person is kept as named, with what they may do', () => {
    expect(FOR_JANE_DOE).toEqual({ person: { userId: 'user-jane-doe', snapshot: null } });
  });

  it.each(STAMPED)('a batch that is %s is broadcast with the origin of its fields', async (_said, source, origin) => {
    const { oracle, events } = makeOracle();

    const result = await oracle.apply(seedEnvironment(environment, ctx), source);

    expect(result.ok).toBe(true);
    expect(events.length).toBeGreaterThan(0);
    expect(new Set(events.map((event) => event.applyOrigin))).toEqual(new Set([origin]));
  });
});
