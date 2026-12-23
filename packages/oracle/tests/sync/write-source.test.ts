/**
 * Where a batch comes from, as the engine's apply is told it (the
 * Permissions plan, section 2): what the store stamps on the fields
 * written, what every surface is then broadcast, and who the log keeps
 * as its maker.
 */

import type { FieldOrigin, MutatorContext } from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import type { Environment } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';
import { type BroadcastEvent, InMemoryBroadcast } from '../../src/sync/broadcast';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import {
  fieldOriginOf,
  isWriteMaker,
  madeFor,
  makerOf,
  personNamedBy,
  type WriteMaker,
  type WriteSource,
} from '../../src/sync/write-source';

const FOR_JANE_DOE = madeFor({ userId: 'user-jane-doe', snapshot: null });

const STAMPED: ReadonlyArray<[string, WriteSource, FieldOrigin]> = [
  ['inbound', 'inbound', 'inbound'],
  ["the host's own", 'host', 'local'],
  ["the host's own person's", 'person', 'local'],
  ["a named person's", FOR_JANE_DOE, 'local'],
];

const MADE: ReadonlyArray<[string, WriteSource, WriteMaker]> = [
  ['inbound', 'inbound', 'inbound'],
  ["the host's own", 'host', 'host'],
  ["the host's own person's", 'person', 'person'],
  ["a named person's", FOR_JANE_DOE, 'person'],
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

function makeOracle(): { oracle: EntityOracle; events: BroadcastEvent[]; log: InMemoryMutationLog } {
  const broadcast = new InMemoryBroadcast();
  const events: BroadcastEvent[] = [];
  broadcast.subscribe((event) => {
    events.push(event);
  });
  const log = new InMemoryMutationLog();
  const oracle = new EntityOracle({
    workspaceId: 'ws-1',
    lock: async (_ws, _type, _id, fn) => fn(),
    log,
    intents: new InMemoryPendingIntents(),
    broadcast,
  });
  return { oracle, events, log };
}

describe('the source of a write', () => {
  it.each(STAMPED)('a batch that is %s stamps the fields it writes', (_said, source, origin) => {
    expect(fieldOriginOf(source)).toBe(origin);
  });

  it('a named person is kept as named, with what they may do', () => {
    expect(FOR_JANE_DOE).toEqual({ person: { userId: 'user-jane-doe', snapshot: null } });
  });

  it('names the person a batch is applied for, and nobody for every other source', () => {
    expect(personNamedBy(FOR_JANE_DOE)).toEqual({ userId: 'user-jane-doe', snapshot: null });
    expect(personNamedBy('person')).toBeNull();
    expect(personNamedBy('host')).toBeNull();
    expect(personNamedBy('inbound')).toBeNull();
  });

  it.each(STAMPED)('a batch that is %s is broadcast with the origin of its fields', async (_said, source, origin) => {
    const { oracle, events } = makeOracle();

    const result = await oracle.apply(seedEnvironment(environment, ctx), source);

    expect(result.ok).toBe(true);
    expect(events.length).toBeGreaterThan(0);
    expect(new Set(events.map((event) => event.applyOrigin))).toEqual(new Set([origin]));
  });

  it.each(MADE)('a batch that is %s has its maker', (_said, source, maker) => {
    expect(makerOf(source)).toBe(maker);
  });

  it.each(MADE)('the log keeps who made a batch that is %s, beside every row of it', async (_said, source, maker) => {
    const { oracle, log } = makeOracle();
    const batch = seedEnvironment(environment, ctx);

    const result = await oracle.apply(batch, source);

    expect(result.ok).toBe(true);
    const ids = batch.mutations.map((env) => env.mutationId);
    expect(ids.length).toBeGreaterThan(0);
    expect(await log.makersOf(ids)).toEqual(new Map(ids.map((id) => [id, maker])));
  });

  it('a value no log wrote is no maker', () => {
    expect(isWriteMaker('person')).toBe(true);
    expect(isWriteMaker('agent')).toBe(false);
    expect(isWriteMaker(null)).toBe(false);
  });
});
