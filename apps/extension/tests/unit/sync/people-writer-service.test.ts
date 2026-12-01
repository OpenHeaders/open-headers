/**
 * The people record's writer as a workspace's service runs it: wired on
 * the service's own bus, its pass behind the load, asking the host's
 * `resolvePerson` hook and writing only in a workspace this host speaks
 * for — never in one of a server it joined.
 */

import { type MutationBatch, type MutatorContext, setPerson } from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Person, Rule } from '@openheaders/core/types';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { PEOPLE_WRITE_DEBOUNCE_MS } from '@openheaders/oracle/sync/people-writer';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  snapshotPeoplePostStates,
} from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaces,
  bridgeExtensionWorkspaceSyncEngine,
  getActiveWorkspaceId,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage, installHostStorage, seedStorageMany } from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const HOME_ORG_ID = '01900000-0000-7000-8000-0000000000aa';
const JOINED_ORG = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'Team Server',
  hostKind: 'daemon',
  isPrivate: false,
} as const;
const HOME = 'ws-home';
const JOINED = 'ws-joined';

const john: Person = { id: '01900000-0000-7000-8000-0000000000e1', name: 'John Doe', kind: 'user' };

function workspace(id: string, orgId: string, sortIndex: number) {
  return {
    schemaVersion: 5,
    version: 1,
    id,
    kind: 'personal',
    name: id,
    sortIndex,
    createdAt: '2026-10-04T00:00:00.000Z',
    updatedAt: '2026-10-04T00:00:00.000Z',
    orgId,
  };
}

let clock = 50_000;
const ctx = (workspaceId: string, userId?: string): MutatorContext => ({
  workspaceId,
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'peer' },
  surfaceId: 's',
  deviceId: 'peer-device',
  ...(userId === undefined ? {} : { userId }),
});

const makeRule = (uid: string): Rule =>
  ({
    schemaVersion: 5,
    uid,
    path: `rules/x/${uid}`,
    type: 'header',
    name: 'r',
    enabled: true,
    conditions: [{ uid: 'cnd00001', type: 'url-filter', values: ['https://openheaders.io/*'] }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'override', value: '1' }],
      responseHeaders: [],
    },
  }) as unknown as Rule;

/** A rule's create as a hub commits a peer's: stamped with the person. */
const ruleBy = (workspaceId: string, userId: string, uid: string): MutationBatch =>
  seedRule(makeRule(uid), ctx(workspaceId, userId));

const resolvePerson = vi.fn(async (userId: string): Promise<Person | null> => (userId === john.id ? john : null));

const rowsOf = (workspaceId: string): Person[] => snapshotPeoplePostStates(workspaceId).flatMap((e) => e.people.rows);

const afterDebounce = (): Promise<void> => new Promise((done) => setTimeout(done, PEOPLE_WRITE_DEBOUNCE_MS * 3));

/** The host answers names unless a case says otherwise. */
async function boot(active: string, opts: { log?: InMemoryMutationLog; answersNames?: boolean } = {}): Promise<void> {
  seedStorageMany({
    'oh.workspaces': [workspace(HOME, HOME_ORG_ID, 0), workspace(JOINED, JOINED_ORG.id, 1)],
    'oh.runtimeActive.active': active,
  });
  await bootstrapWorkspaces({ seedOnEmpty: true });
  setOracleHostHooks(opts.answersNames === false ? { getActiveWorkspaceId } : { getActiveWorkspaceId, resolvePerson });
  __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
  await bridgeExtensionWorkspaceSyncEngine();
  __initSyncServiceForTests(active, opts.log ? { log: opts.log } : {});
}

beforeEach(async () => {
  resolvePerson.mockClear();
  installBackingStorage();
  await installHostStorage();
  resetWorkspaceStore();
  installTestIdentitySnapshot(HOME_ORG_ID, [JOINED_ORG]);
});

afterEach(() => {
  disposeSyncService();
  disposeGlobal();
  setOracleHostHooks({});
  resetWorkspaceStore();
  clearTestIdentitySnapshot();
});

describe("the people writer in a workspace's service", () => {
  it('at a load, writes the row of who the work already there is by', async () => {
    const log = new InMemoryMutationLog();
    await log.appendAll(ruleBy(HOME, john.id, 'r1').mutations);

    await boot(HOME, { log });

    await vi.waitFor(() => expect(rowsOf(HOME)).toEqual([john]));
  });

  it('writes the row of a person a committed write names, in a workspace this host speaks for', async () => {
    await boot(HOME);
    expect(rowsOf(HOME)).toEqual([]);

    await applySyncRequest({ type: 'oh.sync.apply', batch: ruleBy(HOME, john.id, 'r1'), applyOrigin: 'inbound' });

    await vi.waitFor(() => expect(rowsOf(HOME)).toEqual([john]));
  });

  it('writes none in a workspace of a server this host joined, at the load or after it', async () => {
    const log = new InMemoryMutationLog();
    await log.appendAll(ruleBy(JOINED, john.id, 'r1').mutations);
    await boot(JOINED, { log });

    await applySyncRequest({ type: 'oh.sync.apply', batch: ruleBy(JOINED, john.id, 'r2'), applyOrigin: 'inbound' });
    await afterDebounce();

    expect(resolvePerson).not.toHaveBeenCalled();
    expect(rowsOf(JOINED)).toEqual([]);
  });

  it('keeps the row its server sent for a joined workspace', async () => {
    await boot(JOINED);
    const sent: Person = { ...john, name: 'A name the server gave' };

    await applySyncRequest({
      type: 'oh.sync.apply',
      batch: setPerson(ctx(JOINED), { person: sent }).batch,
      applyOrigin: 'inbound',
    });
    await afterDebounce();

    expect(rowsOf(JOINED)).toEqual([sent]);
  });

  it('writes none on a host that answers no names', async () => {
    await boot(HOME, { answersNames: false });

    await applySyncRequest({ type: 'oh.sync.apply', batch: ruleBy(HOME, john.id, 'r1'), applyOrigin: 'inbound' });
    await afterDebounce();

    expect(rowsOf(HOME)).toEqual([]);
  });
});
