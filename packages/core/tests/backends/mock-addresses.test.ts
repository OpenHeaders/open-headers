import { beforeEach, describe, expect, it } from 'vitest';
import {
  backendTakesMocks,
  resetBackendMockAddresses,
  setBackendMocksAddress,
  setBackendRunsMocks,
} from '../../src/backends';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import { createHostStorageFake, type HostStorageFake } from '../identity/_host-storage-fake';

const BACKEND_A = '01900000-0000-7000-8000-0000000000aa';
const BACKEND_B = '01900000-0000-7000-8000-0000000000bb';
const ADDRESS = 'https://mocks.openheaders.io';

describe("what a backend said of its mocks' address", () => {
  let fake: HostStorageFake;

  beforeEach(() => {
    fake = createHostStorageFake();
    setHostStorage(fake);
  });

  it('keeps an address and "none stated" apart, each backend by its own id', async () => {
    await setBackendMocksAddress(BACKEND_A, { address: ADDRESS });
    await setBackendMocksAddress(BACKEND_B, { address: null });
    expect(await hostStorage.get(OH.backendMockAddresses)).toEqual({ [BACKEND_A]: ADDRESS, [BACKEND_B]: null });
  });

  it('a backend that said nothing holds no entry', async () => {
    await setBackendMocksAddress(BACKEND_A, { address: ADDRESS });
    await setBackendMocksAddress(BACKEND_B, { address: null });
    await setBackendMocksAddress(BACKEND_B, null);
    expect(await hostStorage.get(OH.backendMockAddresses)).toEqual({ [BACKEND_A]: ADDRESS });
  });

  it('writes nothing when the entry already says so', async () => {
    await setBackendMocksAddress(BACKEND_A, { address: ADDRESS });
    await setBackendMocksAddress(BACKEND_B, { address: null });
    const before = await hostStorage.get(OH.backendMockAddresses);
    await setBackendMocksAddress(BACKEND_A, { address: ADDRESS });
    await setBackendMocksAddress(BACKEND_B, { address: null });
    await setBackendMocksAddress('01900000-0000-7000-8000-0000000000cc', null);
    expect(await hostStorage.get(OH.backendMockAddresses)).toBe(before);
  });

  it('a first "none stated" is written: it is not the same as nothing said', async () => {
    await setBackendMocksAddress(BACKEND_A, { address: null });
    expect(await hostStorage.get(OH.backendMockAddresses)).toEqual({ [BACKEND_A]: null });
  });

  it('the reset drops every entry', async () => {
    await setBackendMocksAddress(BACKEND_A, { address: ADDRESS });
    await resetBackendMockAddresses();
    expect(await hostStorage.get(OH.backendMockAddresses)).toEqual({});
  });

  describe('whether a backend takes a mock', () => {
    it('no for one that said nothing', async () => {
      expect(await backendTakesMocks(BACKEND_A)).toBe(false);
    });

    it('yes for one that said it runs mocks', async () => {
      await setBackendRunsMocks(BACKEND_A, true);
      expect(await backendTakesMocks(BACKEND_A)).toBe(true);
    });

    it('yes for one that stated an address', async () => {
      await setBackendMocksAddress(BACKEND_A, { address: ADDRESS });
      expect(await backendTakesMocks(BACKEND_A)).toBe(true);
      expect(await backendTakesMocks(BACKEND_B)).toBe(false);
    });

    it('no for one that runs mocks and stated no address', async () => {
      await setBackendMocksAddress(BACKEND_A, { address: null });
      expect(await backendTakesMocks(BACKEND_A)).toBe(false);
    });
  });
});
