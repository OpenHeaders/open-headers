import { beforeEach, describe, expect, it } from 'vitest';
import { setBackendServesPublicCopies } from '../../src/backends';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import { createHostStorageFake, type HostStorageFake } from '../identity/_host-storage-fake';

const BACKEND_A = '01900000-0000-7000-8000-0000000000aa';
const BACKEND_B = '01900000-0000-7000-8000-0000000000bb';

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
});
