/**
 * The unit a held leaf's grant is for, and the two calls that ask the
 * host to change it: the workspace while it is held whole, else the
 * leaf's collection; a trust and its take-back each name the workspace
 * they were given, and nothing else decides.
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { heldTargetOf, holdTarget, trustTarget } from '@openheaders/ui/workbench/components/arrival-trust/trust-target';
import { describe, expect, it, vi } from 'vitest';

const WS = 'wsshown1';

function record(overrides: Partial<ArrivalTrustRecord> = {}): ArrivalTrustRecord {
  return { workspaceHeld: false, heldCollections: [], ...overrides };
}

function installBridge(answer: (type: string, payload: unknown) => unknown): ReturnType<typeof vi.fn> {
  const call = vi.fn(answer);
  const bridge: HostBridge = {
    call: async (type, ...args) => call(String(type), args[0]) as never,
    broadcast: () => {},
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
  return call;
}

describe('heldTargetOf', () => {
  it('is nothing for a leaf this device holds nothing of', () => {
    expect(heldTargetOf(record(), WS, 'col00001')).toBeNull();
  });

  it('is the collection for a leaf of a collection held by itself', () => {
    expect(heldTargetOf(record({ heldCollections: ['col00001'] }), WS, 'col00001')).toEqual({
      kind: 'collection',
      workspaceId: WS,
      uid: 'col00001',
    });
  });

  it('is nothing for a leaf of another collection', () => {
    expect(heldTargetOf(record({ heldCollections: ['col00002'] }), WS, 'col00001')).toBeNull();
  });

  it('is nothing for a scratch draft where only collections are held', () => {
    expect(heldTargetOf(record({ heldCollections: ['col00001'] }), WS, undefined)).toBeNull();
  });

  it('is the workspace while the workspace is held, for a scratch draft too', () => {
    const held = record({ workspaceHeld: true });
    expect(heldTargetOf(held, WS, undefined)).toEqual({ kind: 'workspace', workspaceId: WS });
    expect(heldTargetOf(held, WS, 'col00001')).toEqual({ kind: 'workspace', workspaceId: WS });
  });

  it('is the workspace first where both are held', () => {
    const both = record({ workspaceHeld: true, heldCollections: ['col00001'] });
    expect(heldTargetOf(both, WS, 'col00001')).toEqual({ kind: 'workspace', workspaceId: WS });
  });
});

describe('trustTarget', () => {
  it('asks the workspace channel with the workspace it was given', async () => {
    const call = installBridge(() => ({ success: true }));
    await expect(trustTarget({ kind: 'workspace', workspaceId: WS })).resolves.toBe(true);
    expect(call.mock.calls).toEqual([['oh.arrivalTrust.trustWorkspace', { workspaceId: WS }]]);
  });

  it('asks the collection channel with the workspace and the collection', async () => {
    const call = installBridge(() => ({ success: true }));
    await expect(trustTarget({ kind: 'collection', workspaceId: WS, uid: 'col00001' })).resolves.toBe(true);
    expect(call.mock.calls).toEqual([['oh.arrivalTrust.trustCollection', { workspaceId: WS, uid: 'col00001' }]]);
  });

  it('answers false for a refusal', async () => {
    installBridge(() => ({ success: false, error: 'this host keeps no trust at arrival' }));
    await expect(trustTarget({ kind: 'workspace', workspaceId: WS })).resolves.toBe(false);
  });

  it('answers false where the call throws', async () => {
    installBridge(() => {
      throw new Error('no route');
    });
    await expect(trustTarget({ kind: 'collection', workspaceId: WS, uid: 'col00001' })).resolves.toBe(false);
  });
});

describe('holdTarget', () => {
  it('asks the workspace hold channel with the workspace it was given', async () => {
    const call = installBridge(() => ({ success: true }));
    await expect(holdTarget({ kind: 'workspace', workspaceId: WS })).resolves.toBe(true);
    expect(call.mock.calls).toEqual([['oh.arrivalTrust.holdWorkspace', { workspaceId: WS }]]);
  });

  it('asks the collection hold channel with the workspace and the collection', async () => {
    const call = installBridge(() => ({ success: true }));
    await expect(holdTarget({ kind: 'collection', workspaceId: WS, uid: 'col00001' })).resolves.toBe(true);
    expect(call.mock.calls).toEqual([['oh.arrivalTrust.holdCollection', { workspaceId: WS, uid: 'col00001' }]]);
  });

  it('answers false for a refusal', async () => {
    installBridge(() => ({ success: false, error: 'this host keeps no trust at arrival' }));
    await expect(holdTarget({ kind: 'collection', workspaceId: WS, uid: 'col00001' })).resolves.toBe(false);
  });

  it('answers false where the call throws', async () => {
    installBridge(() => {
      throw new Error('no route');
    });
    await expect(holdTarget({ kind: 'workspace', workspaceId: WS })).resolves.toBe(false);
  });
});
