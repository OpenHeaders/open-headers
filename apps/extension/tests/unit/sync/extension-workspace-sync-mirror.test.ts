/**
 * Renderer-side ExtensionWorkspace sync mirror — the `workspaceEvicted`
 * signal (access foundation F2 / multi-backend Discard).
 *
 * A host-local eviction mints no mutation envelope, so no
 * `syncBroadcast` reaches the mirror — the host fires the
 * `workspaceEvicted` bridge broadcast instead and the mirror drops the
 * workspace surgically. Pins:
 *   - the evicted workspace leaves `workspaces` + `orderKeys`, and an
 *     active pointer naming it nulls out;
 *   - an eviction for an id the mirror doesn't hold is a no-op (no
 *     notify);
 *   - an ordinary syncBroadcast after the eviction still applies (the
 *     re-grant's live offer re-materializes the row).
 *
 * And the `scopeRemade` signal: the global scope's engine re-made from
 * its log says no envelope either, so the mirror reads the list again
 * and holds what the snapshot returns; a workspace's own word is not
 * this mirror's.
 */

import {
  ACTIVE_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
} from '@openheaders/core/sync';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { subscribers, mockCall } = vi.hoisted(() => ({
  subscribers: new Map<string, Array<(payload: unknown) => void>>(),
  mockCall: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: vi.fn((type: string, handler: (payload: unknown) => void) => {
      const list = subscribers.get(type) ?? [];
      list.push(handler);
      subscribers.set(type, list);
      return () => {
        const current = subscribers.get(type) ?? [];
        subscribers.set(
          type,
          current.filter((h) => h !== handler),
        );
      };
    }),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import { createExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';

function emit(type: string, payload: unknown): void {
  for (const handler of subscribers.get(type) ?? []) handler(payload);
}

function workspace(id: string): ExtensionWorkspace {
  return {
    schemaVersion: 5,
    id,
    kind: 'personal',
    name: `Workspace ${id}`,
    orgId: 'org-daemon',
    sortIndex: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as ExtensionWorkspace;
}

function broadcastList(
  workspaces: ExtensionWorkspace[],
  activeWorkspaceId: string | null,
  entityType: string = EXTENSION_WORKSPACE_ENTITY_TYPE,
): void {
  emit('syncBroadcast', {
    envelope: {
      workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
      body: { type: entityType },
    },
    extensionWorkspacePostState: {
      workspaces,
      activeWorkspaceId,
      orderKeys: Object.fromEntries(workspaces.map((w, i) => [w.id, `k${i}`])),
    },
  });
}

beforeEach(() => {
  subscribers.clear();
  mockCall.mockReset();
});

describe('extension-workspace sync mirror — workspaceEvicted', () => {
  it('drops the evicted workspace from the entry and nulls an active pointer naming it', () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a'), workspace('ws-b')], 'ws-b');

    emit('workspaceEvicted', { workspaceId: 'ws-b' });

    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a']);
    expect(mirror.liveActiveWorkspaceId()).toBeNull();
    expect(mirror.liveOrderKey('ws-b')).toBeUndefined();
    expect(mirror.liveOrderKey('ws-a')).toBe('k0');
    mirror.dispose();
  });

  it('keeps the active pointer when the evicted workspace is not active', () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a'), workspace('ws-b')], 'ws-a');

    emit('workspaceEvicted', { workspaceId: 'ws-b' });

    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a']);
    expect(mirror.liveActiveWorkspaceId()).toBe('ws-a');
    mirror.dispose();
  });

  it('is a silent no-op for an id the mirror does not hold', () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a')], 'ws-a');
    const ticks = vi.fn();
    mirror.subscribeMirror(ticks);

    emit('workspaceEvicted', { workspaceId: 'ws-ghost' });

    expect(ticks).not.toHaveBeenCalled();
    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a']);
    mirror.dispose();
  });

  it('a later syncBroadcast still applies — the re-grant offer re-materializes the row', () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a'), workspace('ws-b')], 'ws-a');
    emit('workspaceEvicted', { workspaceId: 'ws-b' });
    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a']);

    broadcastList([workspace('ws-a'), workspace('ws-b')], 'ws-a');
    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a', 'ws-b']);
    mirror.dispose();
  });

  it('applies the composed post-state carried by a pointer-type broadcast', () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a'), workspace('ws-b')], 'ws-a');

    broadcastList([workspace('ws-a'), workspace('ws-b')], 'ws-b', ACTIVE_WORKSPACE_ENTITY_TYPE);

    expect(mirror.liveActiveWorkspaceId()).toBe('ws-b');
    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a', 'ws-b']);
    mirror.dispose();
  });

  it('dispose unsubscribes the eviction signal', () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a')], 'ws-a');
    mirror.dispose();
    expect((subscribers.get('workspaceEvicted') ?? []).length).toBe(0);
  });
});

describe('extension-workspace sync mirror — scopeRemade', () => {
  const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  it("reads the list again on the global scope's word and holds what the snapshot returns", async () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a'), workspace('ws-undone')], 'ws-a');
    mockCall.mockResolvedValue({
      entries: [{ workspaces: [workspace('ws-a')], activeWorkspaceId: 'ws-a', orderKeys: { 'ws-a': 'k0' } }],
    });
    const ticks = vi.fn();
    mirror.subscribeMirror(ticks);

    emit('scopeRemade', { workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE });
    await turn();

    expect(mockCall).toHaveBeenCalledWith('oh.sync.snapshotExtensionWorkspaces');
    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a']);
    expect(mirror.liveOrderKey('ws-undone')).toBeUndefined();
    expect(ticks).toHaveBeenCalledTimes(1);
    mirror.dispose();
  });

  it("a workspace's own word is not this mirror's", async () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    broadcastList([workspace('ws-a'), workspace('ws-b')], 'ws-a');

    emit('scopeRemade', { workspaceId: 'ws-a' });
    await turn();

    expect(mockCall).not.toHaveBeenCalled();
    expect(mirror.liveWorkspaces().map((w) => w.id)).toEqual(['ws-a', 'ws-b']);
    mirror.dispose();
  });

  it('dispose lets go of the word', () => {
    const mirror = createExtensionWorkspaceSyncMirror({ bootstrap: false });
    expect((subscribers.get('scopeRemade') ?? []).length).toBe(1);
    mirror.dispose();
    expect((subscribers.get('scopeRemade') ?? []).length).toBe(0);
  });
});
