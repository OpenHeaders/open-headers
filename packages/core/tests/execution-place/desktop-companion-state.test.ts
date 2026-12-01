/**
 * The desktop app's state on this device — its record (when one exists,
 * by the place rule for the host that asks) answers alone from its live
 * sync slot; only a registry without one consults the presence probe.
 */

import { describe, expect, it } from 'vitest';
import { deriveDesktopCompanionState } from '../../src/execution-place';
import type { BackendConnection, BackendSyncStatus } from '../../src/types';

function backend(overrides: Partial<BackendConnection> = {}): BackendConnection {
  return {
    id: 'b1',
    label: '',
    url: 'ws://127.0.0.1:8137',
    authToken: 'oh_token',
    autoConnect: true,
    enabled: true,
    addedAt: '2026-07-22T00:00:00.000Z',
    lastConnectedAt: null,
    ...overrides,
  };
}

function slot(state: BackendSyncStatus['state']): BackendSyncStatus {
  return { state, message: 'm' };
}

describe('deriveDesktopCompanionState', () => {
  it("a green sync slot on the desktop app's record reads connected", () => {
    expect(deriveDesktopCompanionState('extension', [backend()], { b1: slot('green') }, null)).toBe('connected');
  });

  it('an enabled record with no slot yet reads connecting', () => {
    expect(deriveDesktopCompanionState('extension', [backend()], {}, null)).toBe('connecting');
  });

  it('a red slot reads not-connected', () => {
    expect(deriveDesktopCompanionState('extension', [backend()], { b1: slot('red') }, null)).toBe('not-connected');
  });

  it('a disabled desktop-app record reads off — presence is never consulted', () => {
    expect(deriveDesktopCompanionState('extension', [backend({ enabled: false })], {}, false)).toBe('off');
  });

  it('a registry of servers alone falls through to the presence probe — a loopback daemon on another port included', () => {
    const lan = backend({ id: 'b2', url: 'ws://192.168.1.20:8137' });
    const localDaemon = backend({ id: 'b3', url: 'ws://127.0.0.1:19537' });
    expect(deriveDesktopCompanionState('extension', [lan], {}, true)).toBe('installed-not-connected');
    expect(deriveDesktopCompanionState('extension', [lan], {}, false)).toBe('not-installed');
    expect(deriveDesktopCompanionState('extension', [localDaemon], { b3: slot('green') }, false)).toBe('not-installed');
  });

  it('an unresolved probe with no record reads unknown', () => {
    expect(deriveDesktopCompanionState('extension', [], {}, null)).toBe('unknown');
  });

  it('a served tab reads the record as the extension does — both are browsers', () => {
    expect(deriveDesktopCompanionState('web', [backend()], { b1: slot('green') }, null)).toBe('connected');
  });

  it('the desktop app holds no record of itself — a loopback record there is a server, and the probe answers', () => {
    expect(deriveDesktopCompanionState('desktop', [backend()], { b1: slot('green') }, null)).toBe('unknown');
    expect(deriveDesktopCompanionState('desktop', [backend()], { b1: slot('green') }, false)).toBe('not-installed');
  });
});
