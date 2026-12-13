import { describe, expect, it } from 'vitest';

import { WorkerWireHeaders } from '../../src/correlator-cdp/cdp-har-builder/worker-wire-headers';
import { cdpStoreRawRequestId, cdpStoreRequestId } from '../../src/correlator-cdp/events';

const TAB = 42;
const PAGE = cdpStoreRequestId('session-page', '7.1');
const WORKER = cdpStoreRequestId('session-worker', '7.1');

describe('cdpStoreRawRequestId', () => {
  it('reads the session-local id a store id was minted from, and an id that is none as itself', () => {
    expect(cdpStoreRawRequestId(WORKER)).toBe('7.1');
    expect(cdpStoreRawRequestId(cdpStoreRequestId('target:AB12', 'E1F2::x'))).toBe('E1F2::x');
    expect(cdpStoreRawRequestId('7.1')).toBe('7.1');
  });
});

describe('WorkerWireHeaders', () => {
  it('names the worker’s request announced under a session-local id, in its own tab alone', () => {
    const index = new WorkerWireHeaders();
    expect(index.requestOf(TAB, '7.1')).toBeUndefined();
    index.announce(TAB, WORKER);
    expect(index.requestOf(TAB, '7.1')).toBe(WORKER);
    expect(index.requestOf(TAB, '7.2')).toBeUndefined();
    expect(index.requestOf(TAB + 1, '7.1')).toBeUndefined();
  });

  it('hands over the key wire sets wait under once, and none where nothing waits', () => {
    const index = new WorkerWireHeaders();
    expect(index.takeWaiting(TAB, '7.1')).toBeUndefined();
    index.wait(TAB, PAGE);
    expect(index.takeWaiting(TAB + 1, '7.1')).toBeUndefined();
    expect(index.takeWaiting(TAB, '7.1')).toBe(PAGE);
    expect(index.takeWaiting(TAB, '7.1')).toBeUndefined();
    expect(index.size()).toBe(0);
  });

  it('keeps the later of two keys waiting under one id', () => {
    const index = new WorkerWireHeaders();
    const frame = cdpStoreRequestId('session-frame', '7.1');
    index.wait(TAB, PAGE);
    index.wait(TAB, frame);
    expect(index.takeWaiting(TAB, '7.1')).toBe(frame);
  });

  it('forgets what names a store id, and nothing that names another under the same id', () => {
    const index = new WorkerWireHeaders();
    index.announce(TAB, WORKER);
    index.wait(TAB, PAGE);
    index.forget(TAB, PAGE);
    expect(index.takeWaiting(TAB, '7.1')).toBeUndefined();
    expect(index.requestOf(TAB, '7.1')).toBe(WORKER);
    index.wait(TAB, PAGE);
    index.forget(TAB, WORKER);
    expect(index.requestOf(TAB, '7.1')).toBeUndefined();
    expect(index.takeWaiting(TAB, '7.1')).toBe(PAGE);
    index.forget(TAB + 1, WORKER);
    expect(index.size()).toBe(0);
  });

  it('forgets a tab whole, and every tab at a clear', () => {
    const index = new WorkerWireHeaders();
    index.announce(TAB, WORKER);
    index.wait(TAB, cdpStoreRequestId('session-page', '7.2'));
    index.announce(TAB + 1, WORKER);
    expect(index.size()).toBe(3);
    index.forgetTab(TAB);
    expect(index.size()).toBe(1);
    expect(index.requestOf(TAB + 1, '7.1')).toBe(WORKER);
    index.clear();
    expect(index.size()).toBe(0);
  });
});
