import { beforeEach, describe, expect, it, type vi } from 'vitest';
import { frameSecurityOrigin } from '@/background/modules/storage-inspector/frame-origin';

const getFrameSpy = (): ReturnType<typeof vi.fn> =>
  chrome.webNavigation.getFrame as unknown as ReturnType<typeof vi.fn>;
const getPartitionKeySpy = (): ReturnType<typeof vi.fn> =>
  chrome.cookies.getPartitionKey as unknown as ReturnType<typeof vi.fn>;

function partitionKey(hasCrossSiteAncestor: boolean) {
  return { partitionKey: { topLevelSite: 'https://openheaders.io', hasCrossSiteAncestor } };
}

beforeEach(() => {
  getFrameSpy().mockReset();
  getFrameSpy().mockResolvedValue({ url: 'https://app.openheaders.io/dashboard' });
  getPartitionKeySpy().mockReset();
  getPartitionKeySpy().mockResolvedValue(partitionKey(false));
});

describe('frameSecurityOrigin', () => {
  it('names the origin of a frame that holds its origin’s own stores', async () => {
    expect(await frameSecurityOrigin(42, 3)).toBe('https://app.openheaders.io');
    expect(getPartitionKeySpy()).toHaveBeenCalledWith({ tabId: 42, frameId: 3 });
  });

  it('names no origin for a frame embedded by another site — its stores are not the origin’s own', async () => {
    getPartitionKeySpy().mockResolvedValue(partitionKey(true));
    expect(await frameSecurityOrigin(42, 8)).toBeNull();
  });

  it('names the origin on a browser that does not say where a frame’s stores are', async () => {
    getPartitionKeySpy().mockRejectedValue(new Error('not supported'));
    expect(await frameSecurityOrigin(42, 0)).toBe('https://app.openheaders.io');
  });

  it('names no origin for a gone frame or an address that holds no store', async () => {
    getFrameSpy().mockResolvedValue(null);
    expect(await frameSecurityOrigin(42, 0)).toBeNull();
    getFrameSpy().mockResolvedValue({ url: 'about:blank' });
    expect(await frameSecurityOrigin(42, 0)).toBeNull();
  });
});
