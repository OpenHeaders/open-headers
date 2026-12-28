import { beforeEach, describe, expect, it } from 'vitest';
import { applyBackendActsMessage, setBackendServesPublicCopies } from '../../src/backends';
import { SYNC_ACTS_TYPE, type SyncActsWholeMessage } from '../../src/protocol/acts';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import { createHostStorageFake, type HostStorageFake } from '../identity/_host-storage-fake';

const BACKEND_A = '01900000-0000-7000-8000-0000000000aa';
const BACKEND_B = '01900000-0000-7000-8000-0000000000bb';

const SAID_ACTS: SyncActsWholeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: true,
  known: ['workspace:read'],
  server: [],
  lists: [['workspace:read']],
  workspaces: { 'ws-docs': 0 },
};
const KEPT_ACTS = { known: SAID_ACTS.known, server: [], lists: SAID_ACTS.lists, workspaces: SAID_ACTS.workspaces };

describe("what each backend's server said of its public links", () => {
  let fake: HostStorageFake;

  beforeEach(() => {
    fake = createHostStorageFake();
    setHostStorage(fake);
  });

  it('keeps each backend by its own id, on or off', async () => {
    await setBackendServesPublicCopies(BACKEND_A, true);
    await setBackendServesPublicCopies(BACKEND_B, false);
    expect(await hostStorage.get(OH.backendPublicCopies)).toEqual({ [BACKEND_A]: true, [BACKEND_B]: false });
  });

  it('a later word replaces the one kept', async () => {
    await setBackendServesPublicCopies(BACKEND_A, false);
    await setBackendServesPublicCopies(BACKEND_A, true);
    expect(await hostStorage.get(OH.backendPublicCopies)).toEqual({ [BACKEND_A]: true });
  });

  it('a backend that says nothing loses its entry, and no other does', async () => {
    await setBackendServesPublicCopies(BACKEND_A, false);
    await setBackendServesPublicCopies(BACKEND_B, false);
    await setBackendServesPublicCopies(BACKEND_A, null);
    expect(await hostStorage.get(OH.backendPublicCopies)).toEqual({ [BACKEND_B]: false });
  });

  it('writes nothing when the entry already says so, or when there is none to drop', async () => {
    await setBackendServesPublicCopies(BACKEND_A, false);
    const before = await hostStorage.get(OH.backendPublicCopies);
    await setBackendServesPublicCopies(BACKEND_A, false);
    await setBackendServesPublicCopies(BACKEND_B, null);
    expect(await hostStorage.get(OH.backendPublicCopies)).toBe(before);
  });

  it('is kept apart from what the same server said the person may do', async () => {
    await applyBackendActsMessage(BACKEND_A, SAID_ACTS);
    await setBackendServesPublicCopies(BACKEND_A, true);
    expect(await hostStorage.get(OH.backendActs)).toEqual({ [BACKEND_A]: KEPT_ACTS });
    expect(await hostStorage.get(OH.backendPublicCopies)).toEqual({ [BACKEND_A]: true });
  });
});
