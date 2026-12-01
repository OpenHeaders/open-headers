import { beforeEach, describe, expect, it } from 'vitest';
import { applyBackendActsMessage, clearBackendActs } from '../../src/backends';
import { SYNC_ACTS_TYPE, type SyncActsChangeMessage, type SyncActsWholeMessage } from '../../src/protocol/acts';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import { createHostStorageFake } from '../identity/_host-storage-fake';

const BACKEND_A = '01900000-0000-7000-8000-0000000000aa';
const BACKEND_B = '01900000-0000-7000-8000-0000000000bb';

const READS = ['workspace:read'];
const EDITS = ['workspace:read', 'rule:update'];

const WHOLE: SyncActsWholeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: true,
  known: ['workspace:read', 'rule:update', 'user:read'],
  server: [],
  lists: [READS],
  workspaces: { 'ws-docs': 0 },
};

const PROMOTED: SyncActsChangeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: false,
  lists: [EDITS],
  workspaces: { 'ws-docs': 0 },
};

const KEPT_WHOLE = { known: WHOLE.known, server: [], lists: [READS], workspaces: { 'ws-docs': 0 } };

describe('what each backend told this host the person may do', () => {
  beforeEach(() => {
    setHostStorage(createHostStorageFake());
  });

  it('keeps a whole message under the backend that sent it', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ [BACKEND_A]: KEPT_WHOLE });
  });

  it("folds a change into that backend's entry and leaves the other backend's", async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);
    await applyBackendActsMessage(BACKEND_B, WHOLE);

    await applyBackendActsMessage(BACKEND_A, PROMOTED);

    expect(await hostStorage.get(OH.backendActs)).toEqual({
      [BACKEND_A]: { ...KEPT_WHOLE, lists: [EDITS] },
      [BACKEND_B]: KEPT_WHOLE,
    });
  });

  it('writes nothing for a change when no whole message is kept', async () => {
    await applyBackendActsMessage(BACKEND_A, PROMOTED);

    expect(await hostStorage.get(OH.backendActs)).toBeUndefined();
  });

  it('writes nothing for a message that changes nothing', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);
    const before = await hostStorage.get(OH.backendActs);

    await applyBackendActsMessage(BACKEND_A, { ...WHOLE, lists: [[...READS]] });

    expect(await hostStorage.get(OH.backendActs)).toBe(before);
  });

  it('messages sent at once land in the order they were sent', async () => {
    await Promise.all([
      applyBackendActsMessage(BACKEND_A, WHOLE),
      applyBackendActsMessage(BACKEND_A, PROMOTED),
      applyBackendActsMessage(BACKEND_B, WHOLE),
    ]);

    expect(await hostStorage.get(OH.backendActs)).toEqual({
      [BACKEND_A]: { ...KEPT_WHOLE, lists: [EDITS] },
      [BACKEND_B]: KEPT_WHOLE,
    });
  });

  it('a clear drops exactly that backend', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);
    await applyBackendActsMessage(BACKEND_B, WHOLE);

    await clearBackendActs(BACKEND_A);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ [BACKEND_B]: KEPT_WHOLE });
  });

  it('a clear of a backend that holds no entry writes nothing', async () => {
    await applyBackendActsMessage(BACKEND_B, WHOLE);
    const before = await hostStorage.get(OH.backendActs);

    await clearBackendActs(BACKEND_A);

    expect(await hostStorage.get(OH.backendActs)).toBe(before);
  });
});
