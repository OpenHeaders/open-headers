// @vitest-environment jsdom
/**
 * A collection's trust taken back — "Stop trusting on this device" in
 * the `⋯` menu of a request collection's row, between Export and Delete.
 * It stands where a trust stands: on no row before the device's record
 * is read, on none that is held, on no folder. One press asks the host
 * to hold that collection of the shown workspace, with no question
 * first; the row then says so itself, and a press the host does not keep
 * says the trust's own sentence. It is no act of the workspace, so who
 * may only read carries it too.
 */

import '../../helpers/resize-observer';
import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { setHostStorage, wsKeys } from '@openheaders/core/storage';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../../helpers/memory-host-storage';
import { renderSidebarRows, rowOf, SHOWN_WORKSPACE as WS } from './_sidebar-rows';

const TRUSTED: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };
const HELD_WORKSPACE: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
const FIRST_HELD: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00001'] };
const SECOND_HELD: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00002'] };

const STOP_TRUSTING = 'Stop trusting on this device';
const FAILED = 'The choice could not be kept. Try again.';

let storage: MemoryHostStorage;
let host: HTMLElement;

function installBridge(answer: () => unknown): ReturnType<typeof vi.fn> {
  const call = vi.fn((_type: string, _payload: unknown) => answer());
  const bridge: HostBridge = {
    call: async (type, ...args) => call(String(type), args[0]) as never,
    broadcast: () => {},
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
  return call;
}

/** The entries of a row's `⋯` menu as drawn, top to bottom: any menu still open is closed, then this one opened by its press. */
async function menuOf(rowId: string): Promise<HTMLElement[]> {
  for (const open of host.querySelectorAll('.ant-dropdown-open')) fireEvent.click(open);
  await waitFor(() => expect(host.querySelector('.ant-dropdown-open')).toBeNull());
  const opener = rowOf(host, rowId).querySelector('.anticon-ellipsis');
  if (opener === null) throw new Error(`row ${rowId} has no ⋯`);
  fireEvent.click(opener);
  await waitFor(() => expect(opener.classList.contains('ant-dropdown-open')).toBe(true));
  // jsdom ends no motion: a menu that was closed stays in the page, hidden or still leaving.
  const drawn = Array.from(document.body.querySelectorAll('.ant-dropdown')).filter(
    (menu) => !menu.classList.contains('ant-dropdown-hidden') && !menu.classList.contains('ant-slide-up-leave'),
  );
  expect(drawn).toHaveLength(1);
  return Array.from(drawn[0].querySelectorAll<HTMLElement>('[role="menuitem"]'));
}

async function entriesOf(rowId: string): Promise<string[]> {
  return (await menuOf(rowId)).map((entry) => entry.textContent ?? '');
}

async function pressStopTrusting(rowId: string): Promise<void> {
  const entry = (await menuOf(rowId)).find((drawn) => drawn.textContent === STOP_TRUSTING);
  if (entry === undefined) throw new Error(`row ${rowId} offers no take-back`);
  fireEvent.click(entry);
}

/** The record's first read has landed in the rows: a read asked after the sidebar's own is answered after it. */
async function recordLanded(): Promise<void> {
  await waitFor(() => expect(storage.reads).toContain(wsKeys(WS).arrivalTrust.key));
  await act(async () => {
    await storage.get(wsKeys(WS).arrivalTrust);
  });
}
/** Long enough for a press's answer to come back and whatever it says to be drawn. */
const answered = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));
const wordOn = (rowId: string): string | null =>
  rowOf(host, rowId).querySelector('.rules-sidebar-item-badge')?.textContent ?? null;

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
});

afterEach(() => {
  cleanup();
});

describe("a collection's trust taken back", () => {
  it("stands in a trusted collection's ⋯ menu, between Export and Delete", async () => {
    host = renderSidebarRows();
    await recordLanded();
    expect(await entriesOf('req-col-col00001')).toEqual(['Rename', 'Export…', STOP_TRUSTING, 'Delete']);
    expect(await entriesOf('req-col-col00002')).toEqual(['Rename', 'Export…', STOP_TRUSTING, 'Delete']);
  });

  it('is on no row before the record is read, then on each trusted collection', async () => {
    storage.holdReads();
    host = renderSidebarRows();
    expect(await entriesOf('req-col-col00001')).toEqual(['Rename', 'Export…', 'Delete']);
    await act(async () => storage.releaseReads());
    await recordLanded();
    expect(await entriesOf('req-col-col00001')).toContain(STOP_TRUSTING);
    expect(await entriesOf('req-col-col00002')).toContain(STOP_TRUSTING);
  });

  it('is not on a held collection’s row, and stays on the one beside it', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, FIRST_HELD);
    host = renderSidebarRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(await entriesOf('req-col-col00001')).toEqual(['Rename', 'Export…', 'Delete']);
    expect(await entriesOf('req-col-col00002')).toContain(STOP_TRUSTING);
  });

  it('is on no collection’s row while the workspace is held as a whole', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    host = renderSidebarRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(await entriesOf('req-col-col00001')).not.toContain(STOP_TRUSTING);
    expect(await entriesOf('req-col-col00002')).not.toContain(STOP_TRUSTING);
  });

  it('is on no collection’s row where the record cannot be read', async () => {
    storage.failReads();
    host = renderSidebarRows();
    await waitFor(() => expect(wordOn('req-col-col00001')).toBe('not trusted'));
    expect(await entriesOf('req-col-col00001')).not.toContain(STOP_TRUSTING);
  });

  it('is not on a folder’s row', async () => {
    host = renderSidebarRows();
    await recordLanded();
    expect(await entriesOf('req-col-col00001')).toContain(STOP_TRUSTING);
    expect(await entriesOf('req-folder-fld00001')).toEqual(['Rename', 'Export…', 'Delete']);
  });

  it('is there for who may only read the workspace, beside what writes nothing', async () => {
    host = renderSidebarRows('may-only-read');
    await recordLanded();
    expect(await entriesOf('req-col-col00002')).toEqual(['Export…', STOP_TRUSTING]);
  });

  it('asks the host to hold that collection of the shown workspace, once and with no question first', async () => {
    const call = installBridge(() => ({ success: true }));
    host = renderSidebarRows();
    await recordLanded();
    await pressStopTrusting('req-col-col00002');
    await waitFor(() => expect(call).toHaveBeenCalledTimes(1));
    expect(call.mock.calls[0]).toEqual(['oh.arrivalTrust.holdCollection', { workspaceId: WS, uid: 'col00002' }]);
    await act(answered);
    expect(call).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('.ant-modal')).toBeNull();
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it('says "not trusted" on the row and offers no take-back once the host keeps the hold; trusted again, it is offered again', async () => {
    installBridge(() => {
      void storage.set(wsKeys(WS).arrivalTrust, SECOND_HELD);
      return { success: true };
    });
    host = renderSidebarRows();
    await recordLanded();
    expect(wordOn('req-col-col00002')).toBeNull();
    await pressStopTrusting('req-col-col00002');
    await waitFor(() => expect(wordOn('req-col-col00002')).toBe('not trusted'));
    expect(await entriesOf('req-col-col00002')).toEqual(['Rename', 'Export…', 'Delete']);
    expect(wordOn('req-col-col00001')).toBeNull();
    expect(await entriesOf('req-col-col00001')).toContain(STOP_TRUSTING);

    await act(async () => storage.set(wsKeys(WS).arrivalTrust, TRUSTED));
    expect(wordOn('req-col-col00002')).toBeNull();
    expect(await entriesOf('req-col-col00002')).toEqual(['Rename', 'Export…', STOP_TRUSTING, 'Delete']);
  });

  it("says the trust's own sentence, never the host's words, where the host refuses, and the row stays trusted", async () => {
    installBridge(() => ({ success: false, error: 'this host keeps no trust at arrival' }));
    host = renderSidebarRows();
    await recordLanded();
    await pressStopTrusting('req-col-col00002');
    expect(await screen.findByText(FAILED)).toBeTruthy();
    expect(screen.queryByText(/keeps no trust/)).toBeNull();
    expect(wordOn('req-col-col00002')).toBeNull();
  });

  it('says the same sentence where the call throws', async () => {
    installBridge(() => {
      throw new Error('no route');
    });
    host = renderSidebarRows();
    await recordLanded();
    await pressStopTrusting('req-col-col00002');
    expect(await screen.findByText(FAILED)).toBeTruthy();
  });
});
