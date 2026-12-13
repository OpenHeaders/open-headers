// @vitest-environment jsdom
/**
 * The Activity window follows the workspace its page shows. Pins:
 *   - on a page that shows another workspace than the host's Active one,
 *     both lists are the shown workspace's: what others changed is asked
 *     of it, and its "Not accepted" record is the one read and drawn;
 *   - a row's Discard there writes the shown workspace's record;
 *   - off a page, the window follows the host's Active workspace.
 */

// The panel's switch measures itself.
import '../../helpers/resize-observer';

import {
  type MutationBatch,
  type MutationEnvelope,
  type NotAcceptedEntry,
  REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, mockSubscribe, mockFeed } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockSubscribe: vi.fn(),
  mockFeed: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => 'ws-active',
}));

const NOTHING_FROM_OTHERS = { entries: [], isLoading: false, markRead: () => undefined };
const NOTHING_MUTED = { isMuted: () => false, mute: () => undefined, unmute: () => undefined };

vi.mock('@openheaders/ui/shared/hooks/activity/useActivityFeed', () => ({
  useActivityFeed: mockFeed,
}));

vi.mock('@openheaders/ui/shared/hooks/activity/useActivityMutes', () => ({
  useActivityMutes: () => NOTHING_MUTED,
}));

import {
  disposeAllNotAcceptedSyncMirrors,
  getNotAcceptedSyncMirrorForWorkspace,
} from '@openheaders/ui/context/mirrors/not-accepted-sync-mirror';
import ActivityFeedPanel from '@openheaders/ui/workbench/components/panels/ActivityFeedPanel';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const INFO = { title: 'Activity', summary: 'test' };

let minted = 0;

/** A rename John Doe made in the workbench of this host. */
function rename(workspaceId: string, id: string, name: string): MutationEnvelope {
  minted += 1;
  return {
    mutationId: `m-${minted}`,
    hlc: { physicalMs: minted, logical: 0, nodeId: 'workbench-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type: REQUEST_ENTITY_TYPE, id, path: 'name', value: name },
  };
}

const kept = (workspaceId: string, id: string, name: string): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: id,
  name,
  writes: [rename(workspaceId, id, name)],
  refusedAt: Date.now(),
  act: 'request:update',
});

/** What each workspace's record holds on the host. */
const record = new Map<string, NotAcceptedEntry[]>();

beforeEach(() => {
  record.clear();
  record.set('ws-shown', [
    kept('ws-shown', 'req-login', 'Log in'),
    kept('ws-shown', 'req-signup', 'Sign up'),
    kept('ws-shown', 'req-reset', 'Reset password'),
  ]);
  record.set('ws-active', [kept('ws-active', 'req-other', 'Other request')]);
  mockFeed.mockReset();
  mockFeed.mockReturnValue(NOTHING_FROM_OTHERS);
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation(() => () => undefined);
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string, request: { workspaceId?: string }) => {
    if (type === 'oh.sync.snapshotNotAccepted') {
      const entries = record.get(request.workspaceId ?? '');
      return { entries: entries === undefined ? [] : [{ entries }] };
    }
    if (type === 'oh.sync.apply') return { ok: true };
    throw new Error(`unexpected rpc ${type}`);
  });
});

afterEach(() => {
  cleanup();
  disposeAllNotAcceptedSyncMirrors();
});

const closePanel = (): void => undefined;

/** Mounts the panel, on a page that shows `shown` where one is named, and waits for that workspace's record. */
async function mount(shown: string | null): Promise<void> {
  const window = <ActivityFeedPanel info={INFO} onClose={closePanel} />;
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <AntApp>
        {shown === null ? (
          window
        ) : (
          <EditingScopeWorkspaceProvider workspaceId={shown}>{window}</EditingScopeWorkspaceProvider>
        )}
      </AntApp>
    </ConfigProvider>,
  );
  await act(async () => {
    await getNotAcceptedSyncMirrorForWorkspace(shown ?? 'ws-active').hydrated;
  });
}

const recordsAsked = (): string[] =>
  mockCall.mock.calls
    .filter(([type]) => type === 'oh.sync.snapshotNotAccepted')
    .map(([, request]) => request.workspaceId);
const feedsAsked = (): Set<string | null> => new Set(mockFeed.mock.calls.map(([workspaceId]) => workspaceId));
const sentBatches = (): MutationBatch[] =>
  mockCall.mock.calls.filter(([type]) => type === 'oh.sync.apply').map(([, request]) => request.batch);

describe('the Activity window on a page that shows another workspace than the Active one', () => {
  it('asks what others changed, and reads the record, of the workspace the page shows', async () => {
    await mount('ws-shown');

    expect(feedsAsked()).toEqual(new Set(['ws-shown']));
    expect(recordsAsked()).toEqual(['ws-shown']);
    expect(screen.getByTestId('activity-source-not-accepted-count').textContent).toBe('3');

    fireEvent.click(screen.getByRole('radio', { name: /^Not accepted/ }));

    expect(screen.queryAllByTestId('not-accepted-row')).toHaveLength(3);
    expect(screen.getByText('Log in')).toBeTruthy();
    expect(screen.queryByText('Other request')).toBeNull();
  });

  it("writes a row's Discard into the record of the workspace the page shows", async () => {
    await mount('ws-shown');
    fireEvent.click(screen.getByRole('radio', { name: /^Not accepted/ }));

    fireEvent.click(screen.getAllByTestId('not-accepted-discard')[0]);

    await waitFor(() => expect(sentBatches()).toHaveLength(1));
    expect(sentBatches()[0].mutations.map((env) => env.workspaceId)).toEqual(['ws-shown']);
  });
});

describe('the Activity window off a page', () => {
  it("follows the host's Active workspace", async () => {
    await mount(null);

    expect(feedsAsked()).toEqual(new Set(['ws-active']));
    expect(recordsAsked()).toEqual(['ws-active']);
    expect(screen.getByTestId('activity-source-not-accepted-count').textContent).toBe('1');
  });
});
