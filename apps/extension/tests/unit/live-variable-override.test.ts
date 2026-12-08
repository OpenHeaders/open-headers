/**
 * A live variable's manual override on the worker's store, against a
 * real sync service: it is set and cleared as an act of its own, so a
 * published variable stays published through both and a clear removes
 * the field — where an update's patch skips a cleared field.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import * as liveVarStore from '@openheaders/oracle/live/live-variable-store';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../helpers/identity-snapshot';

async function publishedVariable(): Promise<string> {
  const created = await liveVarStore.createLiveVariable({
    name: 'accessToken',
    workflowUid: 'wflowaa1',
    stepId: 'signIn',
    captureName: 'token',
  });
  await liveVarStore.updateLiveVariable(created.uid, { published: true });
  return created.uid;
}

const stored = (uid: string) => liveVarStore.getLiveVariables().find((variable) => variable.uid === uid);

beforeEach(async () => {
  installTestIdentitySnapshot();
  liveVarStore.__resetForTests();
  setOracleHostHooks({ getActiveWorkspaceId: () => 'ws-1' });
  __initSyncServiceForTests('ws-1');
  await liveVarStore.hydrateFromStorage();
  await liveVarStore.bridgeLiveVariableSyncEngine();
});

afterEach(() => {
  disposeSyncService();
  vi.restoreAllMocks();
  setOracleHostHooks({});
  clearTestIdentitySnapshot();
});

describe('setLiveVariableOverride', () => {
  it('sets the override on a published variable, which stays published', async () => {
    const uid = await publishedVariable();
    const result = await liveVarStore.setLiveVariableOverride(uid, { value: 'typed' });
    expect(result).toMatchObject({ ok: true, variable: { manualOverride: { value: 'typed' }, published: true } });
    expect(stored(uid)).toMatchObject({ manualOverride: { value: 'typed' }, published: true });
  });

  it('keeps an override’s end with it', async () => {
    const uid = await publishedVariable();
    const until = 1_800_000_000_000;
    await liveVarStore.setLiveVariableOverride(uid, { value: 'typed', until });
    expect(stored(uid)?.manualOverride).toEqual({ value: 'typed', until });
  });

  it('clears the override: the field is gone and the variable stays published', async () => {
    const uid = await publishedVariable();
    await liveVarStore.setLiveVariableOverride(uid, { value: 'typed' });
    const result = await liveVarStore.setLiveVariableOverride(uid, null);
    expect(result.ok).toBe(true);
    expect(stored(uid)?.manualOverride).toBeUndefined();
    expect(stored(uid)?.published).toBe(true);
  });

  it('answers a clear with nothing to clear without a write', async () => {
    const uid = await publishedVariable();
    const before = stored(uid);
    expect(await liveVarStore.setLiveVariableOverride(uid, null)).toEqual({ ok: true, variable: before });
  });

  it('answers not-found for a variable that is not there', async () => {
    expect(await liveVarStore.setLiveVariableOverride('lvmissin', { value: 'typed' })).toEqual({
      ok: false,
      reason: 'not-found',
    });
  });
});
