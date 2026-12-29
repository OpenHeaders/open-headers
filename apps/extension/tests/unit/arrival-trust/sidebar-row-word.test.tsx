// @vitest-environment jsdom
/**
 * The sidebar's word for trust at arrival — "not trusted" on the row of
 * a request collection this device holds back, and on no other row: the
 * collection is the unit a person trusts. Every collection's row says it
 * while the workspace is held as a whole. The record read is the SHOWN
 * workspace's; until it lands a row draws as before; the word goes when
 * the host keeps the trust.
 */

import '../../helpers/resize-observer';
import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { setHostStorage, wsKeys } from '@openheaders/core/storage';
import { act, cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../../helpers/memory-host-storage';
import { renderSidebarRows, rowOf, SHOWN_WORKSPACE as WS } from './_sidebar-rows';

const OTHER = 'wsother1';
const HELD_WORKSPACE: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
const HELD_COLLECTION: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00001'] };
const TRUSTED: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };

let storage: MemoryHostStorage;
let host: HTMLElement;

function renderRows(): void {
  host = renderSidebarRows();
}

/** What a row's badge reads, `null` where the row carries none. */
function wordOn(rowId: string): string | null {
  return rowOf(host, rowId).querySelector('.rules-sidebar-item-badge')?.textContent ?? null;
}

const recordRead = (): Promise<void> => waitFor(() => expect(storage.reads).toContain(wsKeys(WS).arrivalTrust.key));

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
});

afterEach(() => {
  cleanup();
});

describe("the sidebar's word for trust at arrival", () => {
  it("says it on a held collection's row, and on no row under it or beside it", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(wordOn('req-folder-fld00001')).toBeNull();
    expect(wordOn('request-req00001')).toBeNull();
    expect(wordOn('req-col-col00002')).toBeNull();
    expect(wordOn('request-req00002')).toBeNull();
  });

  it('says it in the warning tone, as a badge that yields to the row’s own controls', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    const badge = host.querySelector('[data-item-id="req-col-col00001"] .rules-sidebar-item-badge');
    const word = badge?.firstElementChild;
    expect(word?.getAttribute('style')).toContain('--ant-color-warning');
    // A hover repeats the word, for a row too narrow to hold it whole, and says nothing more.
    expect(word?.getAttribute('title')).toBe('not trusted');
    expect(badge?.childElementCount).toBe(1);
  });

  it("says it on every collection's row while the workspace is held, and on those rows alone", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(wordOn('req-col-col00002')).toBe('not trusted');
    expect(wordOn('req-folder-fld00001')).toBeNull();
    expect(wordOn('request-req00001')).toBeNull();
    expect(wordOn('request-req00002')).toBeNull();
  });

  it('draws as before until the record is read, then the word', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    storage.holdReads();
    renderRows();
    expect(wordOn('req-col-col00001')).toBeNull();
    await act(async () => storage.releaseReads());
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
  });

  it('says nothing where nothing is held, a collection that carries scripts too', async () => {
    renderRows();
    await recordRead();
    expect(wordOn('req-col-col00001')).toBeNull();
    expect(wordOn('req-folder-fld00001')).toBeNull();
    expect(wordOn('request-req00001')).toBeNull();
  });

  it('drops the word once the host keeps the trust, and says it again when it is held again', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    await act(async () => storage.set(wsKeys(WS).arrivalTrust, TRUSTED));
    expect(wordOn('req-col-col00001')).toBeNull();
    await act(async () => storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION));
    expect(wordOn('req-col-col00001')).toBe('not trusted');
  });

  it('reads the workspace the page shows, never another', async () => {
    await storage.set(wsKeys(OTHER).arrivalTrust, HELD_WORKSPACE);
    renderRows();
    await recordRead();
    expect(storage.reads).not.toContain(wsKeys(OTHER).arrivalTrust.key);
    expect(wordOn('req-col-col00001')).toBeNull();
  });

  it('holds every collection where the record cannot be read', async () => {
    storage.failReads();
    renderRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(wordOn('req-col-col00002')).toBe('not trusted');
  });
});
