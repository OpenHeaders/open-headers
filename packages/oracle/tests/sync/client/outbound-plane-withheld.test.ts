/**
 * The outbound plane's hand-off of the writes its gate withholds from
 * the host's person, as refused writes: one as it is forwarded, a drain's
 * together once the drain has ended — one refusal a scope and act — a
 * queued one out of the queue only after the sink has taken it, another
 * layer's drop told to nobody, and nothing changed where no sink is
 * installed.
 */

import { applyBackendActsMessage } from '@openheaders/core/backends';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  KNOWN_ACTS,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
  type WorkspaceAct,
  wholeActsMessage,
} from '@openheaders/core/identity';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import {
  LAYOUT_STATE_ENTITY_TYPE,
  LIVE_VALUE_ENTITY_TYPE,
  LIVE_VALUE_ID,
  LIVE_VALUE_VALUES_PATH,
  type MutationBody,
  type MutationEnvelope,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { Org } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createOutboundMutationPlane,
  type OutboundMutationPlane,
} from '../../../src/sync/client/mutation-outbound-plane';
import type { OracleSyncBroadcastEvent } from '../../../src/sync/host-hooks';
import { __resetOutboundGateForTests } from '../../../src/sync/outbound-gate';
import { InMemoryPendingOutQueue } from '../../../src/sync/pending-out-queue';
import type { RefusedWrites } from '../../../src/sync/refusal/refused-writes';
import { createHostStorageFake } from './_host-storage-fake';

const NOW = '2026-12-12T00:00:00.000Z';

const TEAM_ORG: Org = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'openheaders.io',
  hostKind: 'daemon',
  isPrivate: false,
};
const AN_ORG_NOT_CONSUMED = '01900000-0000-7000-8000-0000000000cc';
const TEAM_SERVER = '01900000-0000-7000-8000-00000000aaaa';
const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const ANOTHER_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';

/** A member who may run and not edit: a refreshed value leaves the host, a rule's write is held home. */
const RUNS_ONLY: readonly WorkspaceAct[] = ['workspace:read', 'activity:read', 'workflow:run'];

const NO_RULE_EDIT = 'rule:update';
const NO_RULE_DELETE = 'rule:delete';

let plane: OutboundMutationPlane;
let queue: InMemoryPendingOutQueue;
let happened: string[];
let taken: RefusedWrites[][];
let uncaught: unknown[];

const idsOf = (refused: readonly RefusedWrites[]): string =>
  refused.flatMap(({ mutationIds }) => mutationIds).join(',');

const takes = async (refused: readonly RefusedWrites[]): Promise<void> => {
  taken.push([...refused]);
  happened.push(`taken ${idsOf(refused)}`);
};

const noteUncaught = (reason: unknown): void => {
  uncaught.push(reason);
};

/** The process tells of a rejection nobody caught once a turn of the loop has passed. */
const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(async () => {
  clearIdentitySnapshot();
  __resetOutboundGateForTests();
  setHostStorage(createHostStorageFake());
  await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
  await hostStorage.set(OH.backends, [
    {
      id: TEAM_SERVER,
      label: '',
      url: 'wss://team.openheaders.io',
      authToken: '',
      autoConnect: true,
      enabled: true,
      addedAt: NOW,
      lastConnectedAt: null,
    },
  ]);
  await recordJoinedOrg(TEAM_ORG, TEAM_SERVER);
  setWorkspaceOrgsProvider(
    () =>
      new Map([
        [WORKSPACE, TEAM_ORG.id],
        [ANOTHER_WORKSPACE, TEAM_ORG.id],
      ]),
  );
  await applyBackendActsMessage(
    TEAM_SERVER,
    wholeActsMessage({
      known: KNOWN_ACTS,
      server: [],
      lists: [RUNS_ONLY],
      workspaces: { [WORKSPACE]: 0, [ANOTHER_WORKSPACE]: 0 },
    }),
  );
  await refreshIdentitySnapshotFromHostStorage();

  happened = [];
  taken = [];
  uncaught = [];
  process.on('unhandledRejection', noteUncaught);
  queue = new InMemoryPendingOutQueue();
  plane = createOutboundMutationPlane({
    resolveBackendId: () => TEAM_SERVER,
    send: (_backendId, frame) => {
      happened.push(`sent ${String(frame.type)}`);
      return true;
    },
    isConnected: () => true,
  });
  plane.setPendingOutQueue(queue);
});

afterEach(() => {
  process.off('unhandledRejection', noteUncaught);
  __resetOutboundGateForTests();
  clearIdentitySnapshot();
});

function write(id: string, physicalMs: number, body: MutationBody, orgId: string = TEAM_ORG.id): MutationEnvelope {
  return {
    mutationId: id,
    hlc: { physicalMs, logical: 0, nodeId: 'node-page' },
    origin: { surfaceId: 'workbench', deviceId: 'device-page' },
    workspaceId: WORKSPACE,
    orgId,
    mutatorVersion: 1,
    body,
  };
}

const aRuleWrite = (id: string, physicalMs: number, orgId?: string): MutationEnvelope =>
  write(
    id,
    physicalMs,
    { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: 'Renamed' },
    orgId,
  );
const aRuleDelete = (id: string, physicalMs: number): MutationEnvelope =>
  write(id, physicalMs, { kind: 'delete', type: RULE_ENTITY_TYPE, id: 'rule0001' });
const aRefreshedValue = (id: string, physicalMs: number): MutationEnvelope =>
  write(id, physicalMs, {
    kind: 'addToSet',
    type: LIVE_VALUE_ENTITY_TYPE,
    id: LIVE_VALUE_ID,
    path: LIVE_VALUE_VALUES_PATH,
    itemId: 'value0001',
    item: { id: 'value0001', value: 'fresh' },
  });
const aLayoutWrite = (id: string, physicalMs: number): MutationEnvelope =>
  write(id, physicalMs, {
    kind: 'setField',
    type: LAYOUT_STATE_ENTITY_TYPE,
    id: 'layout',
    path: 'sidebar',
    value: 240,
  });

const committed = (envelope: MutationEnvelope): OracleSyncBroadcastEvent => ({
  envelope,
  outcome: { status: 'applied' },
});

describe('a write withheld as it is forwarded', () => {
  it('is handed to the sink with the act not held, and neither sent nor queued', async () => {
    plane.setWithheldSink(takes);

    plane.forward(committed(aRuleWrite('rule-edit', 1_000)));

    expect(taken).toEqual([[{ scopeId: WORKSPACE, mutationIds: ['rule-edit'], act: NO_RULE_EDIT }]]);
    expect(happened).toEqual(['taken rule-edit']);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });

  it('is not handed where another layer withheld it', () => {
    plane.setWithheldSink(takes);

    plane.forward(committed(aLayoutWrite('layout', 1_000)));
    plane.forward(committed(aRuleWrite('own-rule', 1_001, AN_ORG_NOT_CONSUMED)));

    expect(happened).toEqual([]);
  });

  it('is not handed where a back end sent it', () => {
    plane.setWithheldSink(takes);

    plane.forward({ ...committed(aRuleWrite('from-the-server', 1_000)), applyOrigin: 'inbound' });

    expect(happened).toEqual([]);
  });

  it('leaves the forward whole where the sink rejects', async () => {
    plane.setWithheldSink(() => Promise.reject(new Error('not taken')));

    plane.forward(committed(aRuleWrite('rule-edit', 1_000)));
    plane.forward(committed(aRefreshedValue('value', 1_001)));
    await turn();

    expect(happened).toEqual(['sent oh.sync.mutation']);
    expect(uncaught).toEqual([]);
  });

  it('goes nowhere and tells nobody with no sink', async () => {
    plane.forward(committed(aRuleWrite('rule-edit', 1_000)));

    expect(happened).toEqual([]);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });
});

describe('the writes a drain withholds', () => {
  beforeEach(async () => {
    await queue.enqueue(TEAM_SERVER, aRuleWrite('rule-late', 1_003));
    await queue.enqueue(TEAM_SERVER, aRefreshedValue('value', 1_002));
    await queue.enqueue(TEAM_SERVER, aRuleWrite('rule-early', 1_001));
  });

  it('are handed together once the drain has ended, in the order drained, and leave the queue', async () => {
    plane.setWithheldSink(takes);

    await plane.flush(TEAM_SERVER);

    expect(happened).toEqual(['sent oh.sync.mutation', 'taken rule-early,rule-late']);
    expect(taken).toEqual([[{ scopeId: WORKSPACE, mutationIds: ['rule-early', 'rule-late'], act: NO_RULE_EDIT }]]);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });

  it('are handed as one refusal a workspace, each in the order first met', async () => {
    await queue.enqueue(TEAM_SERVER, { ...aRuleWrite('rule-elsewhere', 1_004), workspaceId: ANOTHER_WORKSPACE });
    await queue.enqueue(TEAM_SERVER, aRuleWrite('rule-last', 1_005));
    plane.setWithheldSink(takes);

    await plane.flush(TEAM_SERVER);

    expect(taken).toEqual([
      [
        { scopeId: WORKSPACE, mutationIds: ['rule-early', 'rule-late', 'rule-last'], act: NO_RULE_EDIT },
        { scopeId: ANOTHER_WORKSPACE, mutationIds: ['rule-elsewhere'], act: NO_RULE_EDIT },
      ],
    ]);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });

  it('are two refusals where one workspace is refused on two acts, each with its act', async () => {
    await queue.enqueue(TEAM_SERVER, aRuleDelete('rule-gone', 1_004));
    await queue.enqueue(TEAM_SERVER, aRuleWrite('rule-last', 1_005));
    plane.setWithheldSink(takes);

    await plane.flush(TEAM_SERVER);

    expect(taken).toEqual([
      [
        { scopeId: WORKSPACE, mutationIds: ['rule-early', 'rule-late', 'rule-last'], act: NO_RULE_EDIT },
        { scopeId: WORKSPACE, mutationIds: ['rule-gone'], act: NO_RULE_DELETE },
      ],
    ]);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });

  it('are not handed where another layer withheld them, and leave the queue all the same', async () => {
    await queue.enqueue(TEAM_SERVER, aLayoutWrite('layout', 1_004));
    await queue.enqueue(TEAM_SERVER, aRuleWrite('own-rule', 1_005, AN_ORG_NOT_CONSUMED));
    plane.setWithheldSink(takes);

    await plane.flush(TEAM_SERVER);

    expect(taken).toEqual([[{ scopeId: WORKSPACE, mutationIds: ['rule-early', 'rule-late'], act: NO_RULE_EDIT }]]);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });

  it('stay queued where the sink rejects, and are handed again at the next flush', async () => {
    plane.setWithheldSink(() => Promise.reject(new Error('not taken')));

    await plane.flush(TEAM_SERVER);

    expect(await queue.has(TEAM_SERVER, 'value')).toBe(false);
    expect(await queue.has(TEAM_SERVER, 'rule-early')).toBe(true);
    expect(await queue.has(TEAM_SERVER, 'rule-late')).toBe(true);

    plane.setWithheldSink(takes);
    await plane.flush(TEAM_SERVER);

    expect(happened).toEqual(['sent oh.sync.mutation', 'taken rule-early,rule-late']);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });

  it('leave the queue in silence with no sink', async () => {
    await plane.flush(TEAM_SERVER);

    expect(happened).toEqual(['sent oh.sync.mutation']);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });
});

describe('a drain that withholds nothing', () => {
  it('sends what it drained and tells the sink nothing', async () => {
    await queue.enqueue(TEAM_SERVER, aRefreshedValue('value', 1_000));
    plane.setWithheldSink(takes);

    await plane.flush(TEAM_SERVER);

    expect(happened).toEqual(['sent oh.sync.mutation']);
    expect(await queue.size(TEAM_SERVER)).toBe(0);
  });
});
