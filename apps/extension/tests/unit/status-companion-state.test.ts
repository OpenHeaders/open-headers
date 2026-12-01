/**
 * The companion rows' reads — the serving host's peer list, and whether
 * the desktop app is the place the global execution-place row points at.
 * The row's state derivation is core's (`tests/execution-place`).
 */

import '@openheaders/ui/workbench/settings/schema';
// The companion row reads the global execution-place row — its settings-map entry.
import '@openheaders/ui/workbench/settings/schema/requests';
import { desktopCompanionRunsRequests, readSyncPeers } from '@openheaders/ui/shared/status';
import { describe, expect, it } from 'vitest';

describe('readSyncPeers', () => {
  it("reads the serving host's peer list, a browser per peer or null", () => {
    expect(
      readSyncPeers({
        peerCount: 2,
        peers: [
          { browser: 'edge', isLoopback: true },
          { browser: null, isLoopback: false },
        ],
      }),
    ).toEqual([
      { browser: 'edge', isLoopback: true },
      { browser: null, isLoopback: false },
    ]);
  });

  it('answers null for a context without the list or with a malformed entry', () => {
    expect(readSyncPeers(undefined)).toBeNull();
    expect(readSyncPeers({ peerCount: 1 })).toBeNull();
    expect(readSyncPeers({ peers: [{ browser: 'netscape', isLoopback: true }] })).toBeNull();
    expect(readSyncPeers({ peers: [{ browser: 'chrome' }] })).toBeNull();
  });
});

describe('desktopCompanionRunsRequests', () => {
  it('reads true only for a connected desktop app the global preference points at', () => {
    expect(desktopCompanionRunsRequests('connected', 'desktop-app')).toBe(true);
    expect(desktopCompanionRunsRequests('connected', 'auto')).toBe(false);
    expect(desktopCompanionRunsRequests('connected', 'workspace-server')).toBe(false);
    expect(desktopCompanionRunsRequests('not-connected', 'desktop-app')).toBe(false);
    expect(desktopCompanionRunsRequests('not-installed', 'desktop-app')).toBe(false);
  });
});
