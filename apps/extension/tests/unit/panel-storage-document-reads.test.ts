/**
 * Which read of a storage document may land, and the frame a store's
 * document is read through: a document's own read is never cancelled by
 * a catch-up, a read that reaches no frame of the store is asked again
 * through the frame the store is read through now, and only a frame
 * that answered for the store says an entry is gone.
 */

import { storeFrameId } from '@openheaders/ui/panel/data/storage/storage-stores';
import { createDocumentReads } from '@openheaders/ui/panel/data/storage/use-document-reads';
import { createStoreFrame } from '@openheaders/ui/panel/data/storage/use-store-frame';
import type { StorageInspectorHost, StorageScope, StoreRead } from '@openheaders/ui/panel/host-storage-inspector';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('createDocumentReads', () => {
  it('lands the document’s own read', () => {
    const reads = createDocumentReads();
    const lands = reads.own();
    expect(lands()).toBe(true);
  });

  it('starts no catch-up while the own read is out, and one again once it has landed', () => {
    const reads = createDocumentReads();
    const lands = reads.own();
    expect(reads.catchUp()).toBeNull();
    expect(lands()).toBe(true);
    expect(reads.catchUp()).not.toBeNull();
  });

  it('an own read supersedes a catch-up that is out', () => {
    const reads = createDocumentReads();
    const catchUp = reads.catchUp();
    const own = reads.own();
    expect(catchUp?.()).toBe(false);
    expect(own()).toBe(true);
  });

  it('the later of two own reads lands, and the earlier one’s answer frees no catch-up', () => {
    const reads = createDocumentReads();
    const first = reads.own();
    const second = reads.own();
    expect(first()).toBe(false);
    expect(reads.catchUp()).toBeNull();
    expect(second()).toBe(true);
  });

  it('the later of two catch-ups lands', () => {
    const reads = createDocumentReads();
    const first = reads.catchUp();
    const second = reads.catchUp();
    expect(first?.()).toBe(false);
    expect(second?.()).toBe(true);
  });

  it('a document set with no read supersedes every read out, and catch-ups start again', () => {
    const reads = createDocumentReads();
    const own = reads.own();
    reads.supersede();
    expect(own()).toBe(false);
    expect(reads.catchUp()).not.toBeNull();
  });
});

const STORE = 'https://auth.openheaders.io';
const PARTITIONED = 'https://app.openheaders.io ^https://openheaders.io';

function scope(over: Partial<StorageScope> & Pick<StorageScope, 'frameId' | 'origin'>): StorageScope {
  return { url: `${over.origin}/`, isMainFrame: false, ...over };
}

describe('storeFrameId', () => {
  it('names the frame a store is read through, a store kept apart by its own key', () => {
    const scopes = [
      scope({ frameId: 0, origin: 'https://app.openheaders.io', isMainFrame: true }),
      scope({ frameId: 9, origin: 'https://auth.openheaders.io' }),
      scope({
        frameId: 12,
        origin: 'https://app.openheaders.io',
        partition: { topLevelSite: 'https://openheaders.io', crossSite: true },
      }),
    ];
    expect(storeFrameId(scopes, STORE)).toBe(9);
    expect(storeFrameId(scopes, 'https://app.openheaders.io')).toBe(0);
    expect(storeFrameId(scopes, PARTITIONED)).toBe(12);
    expect(storeFrameId(scopes, 'https://docs.openheaders.io')).toBeNull();
  });
});

/** A host whose page lists `scopes`; only the store list is asked of it here. */
function hostListing(scopes: readonly StorageScope[] | null) {
  const listScopes = vi.fn<StorageInspectorHost['listScopes']>(() => Promise.resolve(scopes));
  return { host: { listScopes }, listScopes };
}

const UNREACHED: StoreRead<string> = { reached: false };
const MISSING: StoreRead<string> = { reached: true, entry: null };

function found(entry: string): StoreRead<string> {
  return { reached: true, entry };
}

/** A read the frames named answer, and no other frame does. */
function readThrough(answers: Record<number, StoreRead<string>>) {
  return vi.fn((frameId: number, _origin: string) => Promise.resolve(answers[frameId] ?? UNREACHED));
}

function framesAsked(through: ReturnType<typeof readThrough>): number[] {
  return through.mock.calls.map(([frameId]) => frameId);
}

const T0 = 1_770_000_000_000;

describe('createStoreFrame — a read the document waits on', () => {
  it('an answer through the tab’s frame asks the page nothing, and the read names the store’s origin', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host, listScopes } = hostListing([scope({ frameId: 9, origin: STORE })]);
    const through = readThrough({ 5: found('auth-token') });

    expect(await frame.read(host, 42, through)).toEqual(found('auth-token'));
    expect(through.mock.calls).toEqual([[5, STORE]]);
    expect(listScopes).not.toHaveBeenCalled();
    expect(frame.current()).toBe(5);
  });

  it('a store kept apart is read by its origin alone', async () => {
    const frame = createStoreFrame(PARTITIONED, 12);
    const through = readThrough({ 12: found('auth-token') });

    await frame.read(hostListing(null).host, 42, through);
    expect(through.mock.calls).toEqual([[12, 'https://app.openheaders.io']]);
  });

  it('a read that reaches no frame is asked again through the frame the store is read through now, and the frame stays', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host, listScopes } = hostListing([scope({ frameId: 9, origin: STORE })]);
    const through = readThrough({ 9: found('auth-token') });

    expect(await frame.read(host, 42, through)).toEqual(found('auth-token'));
    expect(framesAsked(through)).toEqual([5, 9]);
    expect(listScopes).toHaveBeenCalledWith(42);
    expect(frame.current()).toBe(9);

    expect(await frame.read(host, 42, through)).toEqual(found('auth-token'));
    expect(framesAsked(through)).toEqual([5, 9, 9]);
    expect(listScopes).toHaveBeenCalledTimes(1);
  });

  it('an entry the store’s frame says is gone is gone — the page is asked nothing', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host, listScopes } = hostListing([scope({ frameId: 9, origin: STORE })]);
    const through = readThrough({ 5: MISSING });

    expect(await frame.read(host, 42, through)).toEqual(MISSING);
    expect(framesAsked(through)).toEqual([5]);
    expect(listScopes).not.toHaveBeenCalled();
    expect(frame.current()).toBe(5);
  });

  it('a page that holds no such store, lists it at the frame asked, or cannot be listed says nothing of the entry', async () => {
    const through = readThrough({ 9: found('auth-token') });

    const elsewhere = createStoreFrame(STORE, 5);
    const other = hostListing([scope({ frameId: 9, origin: 'https://docs.openheaders.io' })]);
    expect(await elsewhere.read(other.host, 42, through)).toEqual(UNREACHED);
    expect(elsewhere.current()).toBe(5);

    const refused = createStoreFrame(STORE, 5);
    const same = hostListing([scope({ frameId: 5, origin: STORE })]);
    expect(await refused.read(same.host, 42, through)).toEqual(UNREACHED);
    expect(framesAsked(through)).toEqual([5, 5]);

    const unlisted = createStoreFrame(STORE, 5);
    const none = hostListing(null);
    expect(await unlisted.read(none.host, 42, through)).toEqual(UNREACHED);
    expect(unlisted.current()).toBe(5);
  });

  it('every read the document waits on asks the page while the store is out of reach', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host, listScopes } = hostListing([]);
    const through = readThrough({});

    for (let i = 0; i < 5; i++) expect(await frame.read(host, 42, through)).toEqual(UNREACHED);
    expect(listScopes).toHaveBeenCalledTimes(5);
  });

  it('a frame the tab hands is read through from then on; the same frame handed again is no change', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host } = hostListing(null);
    const through = readThrough({ 9: found('auth-token') });

    expect(frame.handed(5)).toBe(false);
    expect(frame.handed(9)).toBe(true);
    expect(frame.handed(9)).toBe(false);
    expect(await frame.read(host, 42, through)).toEqual(found('auth-token'));
    expect(framesAsked(through)).toEqual([9]);
  });
});

describe('createStoreFrame — a catch-up', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('a read that reaches no frame is asked again through the frame the store is read through now', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host } = hostListing([scope({ frameId: 9, origin: STORE })]);
    const through = readThrough({ 9: found('auth-token') });

    expect(await frame.catchUp(host, 42, through)).toEqual(found('auth-token'));
    expect(framesAsked(through)).toEqual([5, 9]);
    expect(frame.current()).toBe(9);
  });

  it('an entry the store’s frame says is gone is gone at once, however often it is read — the page is asked nothing', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host, listScopes } = hostListing([scope({ frameId: 9, origin: STORE })]);
    const through = readThrough({ 5: MISSING });

    for (let i = 0; i < 4; i++) expect(await frame.catchUp(host, 42, through)).toEqual(MISSING);
    expect(listScopes).not.toHaveBeenCalled();
  });

  it('a store out of reach is never said to be gone: the first catch-ups each ask the page, later ones at the Storage window’s pace', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host, listScopes } = hostListing([]);
    const through = readThrough({});

    for (let tick = 0; tick < 3; tick++) {
      vi.setSystemTime(T0 + tick * 2_000);
      expect(await frame.catchUp(host, 42, through)).toEqual(UNREACHED);
    }
    expect(listScopes).toHaveBeenCalledTimes(3);

    // Asked last at T0 + 4 s: nothing more until ten seconds on.
    vi.setSystemTime(T0 + 6_000);
    expect(await frame.catchUp(host, 42, through)).toEqual(UNREACHED);
    vi.setSystemTime(T0 + 13_999);
    expect(await frame.catchUp(host, 42, through)).toEqual(UNREACHED);
    expect(listScopes).toHaveBeenCalledTimes(3);

    vi.setSystemTime(T0 + 14_000);
    expect(await frame.catchUp(host, 42, through)).toEqual(UNREACHED);
    expect(listScopes).toHaveBeenCalledTimes(4);
    expect(framesAsked(through)).toEqual([5, 5, 5, 5, 5, 5]);
  });

  it('a page between two loads: the store is read the moment the page lists it again', async () => {
    const frame = createStoreFrame(STORE, 5);
    const page: { scopes: readonly StorageScope[] } = { scopes: [] };
    const listScopes = vi.fn<StorageInspectorHost['listScopes']>(() => Promise.resolve(page.scopes));
    const through = readThrough({ 9: found('auth-token') });

    expect(await frame.catchUp({ listScopes }, 42, through)).toEqual(UNREACHED);

    page.scopes = [scope({ frameId: 9, origin: STORE })];
    vi.setSystemTime(T0 + 2_000);
    expect(await frame.catchUp({ listScopes }, 42, through)).toEqual(found('auth-token'));
    expect(frame.current()).toBe(9);
  });

  it('a store back at the frame it was read through is read with no question to the page', async () => {
    const frame = createStoreFrame(STORE, 0);
    const { host, listScopes } = hostListing([]);
    const page: { answer: StoreRead<string> } = { answer: UNREACHED };
    const through = vi.fn((_frameId: number, _origin: string) => Promise.resolve(page.answer));

    for (let tick = 0; tick < 4; tick++) {
      vi.setSystemTime(T0 + tick * 2_000);
      expect(await frame.catchUp(host, 42, through)).toEqual(UNREACHED);
    }
    expect(listScopes).toHaveBeenCalledTimes(3);

    page.answer = found('auth-token');
    vi.setSystemTime(T0 + 8_000);
    expect(await frame.catchUp(host, 42, through)).toEqual(found('auth-token'));
    expect(listScopes).toHaveBeenCalledTimes(3);
  });

  it('two reloads in a row: an answer between the two lets the second ask the page at once', async () => {
    const frame = createStoreFrame(STORE, 5);
    const page: { frame: number | null } = { frame: null };
    const listScopes = vi.fn<StorageInspectorHost['listScopes']>(() =>
      Promise.resolve(page.frame === null ? [] : [scope({ frameId: page.frame, origin: STORE })]),
    );
    const through = vi.fn((frameId: number, _origin: string) =>
      Promise.resolve(frameId === page.frame ? found('auth-token') : UNREACHED),
    );

    for (let tick = 0; tick < 3; tick++) {
      vi.setSystemTime(T0 + tick * 2_000);
      expect(await frame.catchUp({ listScopes }, 42, through)).toEqual(UNREACHED);
    }
    page.frame = 9;
    vi.setSystemTime(T0 + 14_000);
    expect(await frame.catchUp({ listScopes }, 42, through)).toEqual(found('auth-token'));
    expect(frame.current()).toBe(9);

    // A second after the page was last asked: the pace would hold a count that was not cleared.
    page.frame = 13;
    vi.setSystemTime(T0 + 15_000);
    expect(await frame.catchUp({ listScopes }, 42, through)).toEqual(found('auth-token'));
    expect(frame.current()).toBe(13);
    expect(listScopes).toHaveBeenCalledTimes(5);
  });

  it('a frame the tab hands lets the next catch-up ask the page at once again', async () => {
    const frame = createStoreFrame(STORE, 5);
    const { host, listScopes } = hostListing([]);
    const through = readThrough({});

    for (let i = 0; i < 4; i++) await frame.catchUp(host, 42, through);
    expect(listScopes).toHaveBeenCalledTimes(3);

    frame.handed(9);
    await frame.catchUp(host, 42, through);
    expect(listScopes).toHaveBeenCalledTimes(4);
  });
});
