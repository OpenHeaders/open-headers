import { beforeEach, describe, expect, it } from 'vitest';
import { backendRunsMocks, resetBackendMockPlaces, setBackendRunsMocks } from '../../src/backends';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import { createHostStorageFake, type HostStorageFake } from '../identity/_host-storage-fake';

const BACKEND_A = '01900000-0000-7000-8000-0000000000aa';
const BACKEND_B = '01900000-0000-7000-8000-0000000000bb';

describe('the backends that run mocks', () => {
  let fake: HostStorageFake;

  beforeEach(() => {
    fake = createHostStorageFake();
    setHostStorage(fake);
  });

  it('answers no for a backend that said nothing', async () => {
    expect(await backendRunsMocks(BACKEND_A)).toBe(false);
  });

  it('keeps each backend by its own id', async () => {
    await setBackendRunsMocks(BACKEND_A, true);
    expect(await backendRunsMocks(BACKEND_A)).toBe(true);
    expect(await backendRunsMocks(BACKEND_B)).toBe(false);
    expect(await hostStorage.get(OH.backendMockPlaces)).toEqual({ [BACKEND_A]: true });
  });

  it('a no removes exactly that backend', async () => {
    await setBackendRunsMocks(BACKEND_A, true);
    await setBackendRunsMocks(BACKEND_B, true);
    await setBackendRunsMocks(BACKEND_A, false);
    expect(await hostStorage.get(OH.backendMockPlaces)).toEqual({ [BACKEND_B]: true });
  });

  it('writes nothing when the entry already says so', async () => {
    await setBackendRunsMocks(BACKEND_A, true);
    const before = await hostStorage.get(OH.backendMockPlaces);
    await setBackendRunsMocks(BACKEND_A, true);
    await setBackendRunsMocks(BACKEND_B, false);
    expect(await hostStorage.get(OH.backendMockPlaces)).toBe(before);
  });

  it('the reset drops every entry', async () => {
    await setBackendRunsMocks(BACKEND_A, true);
    await setBackendRunsMocks(BACKEND_B, true);
    await resetBackendMockPlaces();
    expect(await hostStorage.get(OH.backendMockPlaces)).toEqual({});
  });
});
