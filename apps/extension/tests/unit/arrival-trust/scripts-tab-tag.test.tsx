// @vitest-environment jsdom
/**
 * ScriptsTabTag — the one chip a Scripts tab's label carries: the
 * grant's while this device holds the leaf back, the script mode's
 * otherwise. The record read is the SHOWN workspace's; until it lands
 * the tab draws as before; the press names the shown workspace; and a
 * surface that says no script mode still draws the grant, and no chip
 * once nothing is held.
 */

import '../../helpers/resize-observer';
import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { OH, setHostStorage, wsKeys } from '@openheaders/core/storage';
import type { CollectionTree, Request } from '@openheaders/core/types';
import { RequestsContext } from '@openheaders/ui/context';
import ScriptsTabTag from '@openheaders/ui/workbench/components/request-editor/ScriptsTabTag';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type React from 'react';
import { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../../helpers/memory-host-storage';
import { makeTree, requestNode } from './_trees';

const WS = 'wsshown1';
const OTHER = 'wsother1';
const HELD_WORKSPACE: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
const HELD_COLLECTION: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00001'] };
const TRUSTED: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };

const REQUEST: Request = {
  schemaVersion: 5,
  uid: 'req00001',
  path: 'requests/col00001/req00001',
  name: 'Create charge',
  method: 'POST',
  url: 'https://api.openheaders.io/charges',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
  postResponseScript: 'oh.log(1)',
};
const TREES: CollectionTree[] = [
  makeTree('col00001', [requestNode('req00001')], { preRequestScript: 'oh.log(2)' }),
  makeTree('col00002', [], { preRequestScript: 'oh.log(3)' }),
];

let storage: MemoryHostStorage;
let trustCalls: Mock<(type: string, payload: unknown) => void>;
let tabPressed: Mock<() => void>;

/** A host that keeps the trust it is asked for, as the answerer does. */
function installBridge(): void {
  trustCalls = vi.fn();
  const bridge: HostBridge = {
    call: async (type, ...args) => {
      trustCalls(String(type), args[0]);
      const { workspaceId } = args[0] as { workspaceId: string };
      await storage.set(wsKeys(workspaceId).arrivalTrust, TRUSTED);
      return { success: true } as never;
    },
    broadcast: () => {},
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
}

const WithTrees: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const base = useContext(RequestsContext);
  return (
    <RequestsContext.Provider value={{ ...base, collectionTrees: TREES, requests: [REQUEST] }}>
      {children}
    </RequestsContext.Provider>
  );
};

function renderTag(collectionUid: string | undefined, modeWorkspaceId: string | null = WS): void {
  render(
    <EditingScopeWorkspaceProvider workspaceId={WS}>
      <WithTrees>
        {/* The tab node the chip sits in: a press that reaches it switches the tab. */}
        <button type="button" onClick={() => tabPressed()}>
          <ScriptsTabTag workspaceId={modeWorkspaceId} collectionUid={collectionUid} />
        </button>
      </WithTrees>
    </EditingScopeWorkspaceProvider>,
  );
}

async function openBox(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByTestId('oh-arrival-trust-tag'));
  return screen.findByTestId('oh-arrival-trust-box');
}

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
  tabPressed = vi.fn();
  installBridge();
  registerCapability('scriptRuntime', () => ['safe', 'developer']);
});

afterEach(() => {
  unregisterCapability('scriptRuntime');
  unregisterCapability('remoteScriptRuntime');
  cleanup();
});

describe('ScriptsTabTag', () => {
  it("draws the script mode's chip where nothing is held", async () => {
    renderTag('col00001');
    expect(await screen.findByTestId('oh-script-mode-tag')).toBeTruthy();
    await waitFor(() => expect(storage.reads).toContain(wsKeys(WS).arrivalTrust.key));
    expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull();
  });

  it('draws as before until the record is read, then the grant where the leaf is held', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    storage.holdReads();
    renderTag('col00001');
    expect(screen.getByTestId('oh-script-mode-tag')).toBeTruthy();
    expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull();
    await act(async () => storage.releaseReads());
    expect(await screen.findByTestId('oh-arrival-trust-tag')).toBeTruthy();
    expect(screen.queryByTestId('oh-script-mode-tag')).toBeNull();
  });

  it("names the chip and opens the collection's box with the scripts its tree carries", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag('col00001');
    const chip = await screen.findByTestId('oh-arrival-trust-tag');
    expect(chip.getAttribute('aria-label')).toBe('Not trusted on this device');
    await openBox();
    expect(screen.getByTestId('oh-arrival-trust-grant').textContent).toBe('Trust this collection');
    expect(screen.getByTestId('oh-arrival-trust-scripts').textContent).toBe(
      '2 scripts in this collection, its folders and its requests',
    );
  });

  it('keeps a press on the chip and on its box from the tab around it', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag('col00001');
    await openBox();
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    await waitFor(() => expect(trustCalls).toHaveBeenCalledTimes(1));
    expect(tabPressed).not.toHaveBeenCalled();
  });

  it("opens the workspace's box while the workspace is held, for a scratch draft too", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    renderTag(undefined);
    await openBox();
    expect(screen.getByTestId('oh-arrival-trust-grant').textContent).toBe('Trust this workspace');
    expect(screen.getByTestId('oh-arrival-trust-scripts').textContent).toBe(
      "3 scripts in this workspace's collections, folders and requests",
    );
  });

  it("keeps the script mode's chip for a scratch draft and for another collection's leaf", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag(undefined);
    await waitFor(() => expect(storage.reads).toContain(wsKeys(WS).arrivalTrust.key));
    expect(screen.getByTestId('oh-script-mode-tag')).toBeTruthy();
    expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull();
    cleanup();
    renderTag('col00002');
    expect(await screen.findByTestId('oh-script-mode-tag')).toBeTruthy();
    expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull();
  });

  it('reads the workspace the page shows, never another', async () => {
    await storage.set(wsKeys(OTHER).arrivalTrust, HELD_WORKSPACE);
    renderTag('col00001', OTHER);
    await waitFor(() => expect(storage.reads).toContain(wsKeys(WS).arrivalTrust.key));
    expect(storage.reads).not.toContain(wsKeys(OTHER).arrivalTrust.key);
    expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull();
  });

  it('trusts with the workspace the page shows, and the chip turns back once the host keeps it', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag('col00001', OTHER);
    await openBox();
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    await waitFor(() => expect(trustCalls).toHaveBeenCalledTimes(1));
    expect(trustCalls.mock.calls[0]).toEqual(['oh.arrivalTrust.trustCollection', { workspaceId: WS, uid: 'col00001' }]);
    expect(await screen.findByTestId('oh-script-mode-tag')).toBeTruthy();
    expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull();
  });

  it("says Developer mode's line where the workspace rides it, and not under Safe", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag('col00001');
    await openBox();
    expect(screen.queryByTestId('oh-arrival-trust-developer')).toBeNull();
    cleanup();
    await storage.set(OH.scriptExecutionModes, { [WS]: 'developer' });
    renderTag('col00001');
    await openBox();
    expect(await screen.findByTestId('oh-arrival-trust-developer')).toBeTruthy();
  });

  it('draws the grant where sends ride a connected Safe back-end', async () => {
    unregisterCapability('scriptRuntime');
    registerCapability('remoteScriptRuntime', () => 'safe');
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    renderTag('col00001');
    expect(await screen.findByTestId('oh-arrival-trust-tag')).toBeTruthy();
  });

  it('draws the grant on a surface that says no script mode, and no chip once the host keeps the trust', async () => {
    unregisterCapability('scriptRuntime');
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag('col00001');
    await openBox();
    expect(screen.getByTestId('oh-arrival-trust-grant').textContent).toBe('Trust this collection');
    expect(screen.queryByTestId('oh-arrival-trust-developer')).toBeNull();
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    await waitFor(() => expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull());
    expect(trustCalls.mock.calls[0]).toEqual(['oh.arrivalTrust.trustCollection', { workspaceId: WS, uid: 'col00001' }]);
    expect(screen.queryByTestId('oh-script-mode-tag')).toBeNull();
    expect(tabPressed).not.toHaveBeenCalled();
  });

  it('draws no chip on a surface that says no script mode where nothing is held', async () => {
    unregisterCapability('scriptRuntime');
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag('col00002');
    await waitFor(() => expect(storage.reads).toContain(wsKeys(WS).arrivalTrust.key));
    expect(screen.queryByTestId('oh-arrival-trust-tag')).toBeNull();
    expect(screen.queryByTestId('oh-script-mode-tag')).toBeNull();
  });

  it('keeps its own lead on each chip, so a label with no chip is laid out as it was', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderTag('col00001');
    const grant = await screen.findByTestId('oh-arrival-trust-tag');
    expect(grant.parentElement?.style.marginLeft).toBe('4px');
    cleanup();
    renderTag('col00002');
    const mode = await screen.findByTestId('oh-script-mode-tag');
    expect(mode.parentElement?.style.marginLeft).toBe('4px');
  });
});
