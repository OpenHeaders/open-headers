// @vitest-environment jsdom
/**
 * The Show of a told refusal, as the Activity window takes it. Pins:
 *   - an ask that names the workspace the window shows opens its "Not
 *     accepted" list, whether it is posted with the window mounted or
 *     parked before the mount;
 *   - an ask is taken once: the window mounted again opens on what
 *     others changed;
 *   - an ask that names another workspace is left parked, and taken
 *     once the window shows that workspace.
 */

// The panel's switch measures itself.
import '../../helpers/resize-observer';

import { type MutationEnvelope, type NotAcceptedEntry, REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
import { act, cleanup, render, screen } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, mockSubscribe } = vi.hoisted(() => ({ mockCall: vi.fn(), mockSubscribe: vi.fn() }));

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
  useActiveWorkspaceId: () => 'ws-personal',
}));

const NOTHING_FROM_OTHERS = { entries: [], isLoading: false, markRead: () => undefined };
const NOTHING_MUTED = { isMuted: () => false, mute: () => undefined, unmute: () => undefined };

vi.mock('@openheaders/ui/shared/hooks/activity/useActivityFeed', () => ({
  useActivityFeed: () => NOTHING_FROM_OTHERS,
}));

vi.mock('@openheaders/ui/shared/hooks/activity/useActivityMutes', () => ({
  useActivityMutes: () => NOTHING_MUTED,
}));

import {
  disposeAllNotAcceptedSyncMirrors,
  getNotAcceptedSyncMirrorForWorkspace,
} from '@openheaders/ui/context/mirrors/not-accepted-sync-mirror';
import ActivityFeedPanel from '@openheaders/ui/workbench/components/panels/ActivityFeedPanel';
import { postNotAcceptedReveal, takeNotAcceptedReveal } from '@openheaders/ui/workbench/data/not-accepted-reveal';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const INFO = { title: 'Activity', summary: 'test' };
const TEAM = 'ws-team';
const PERSONAL = 'ws-personal';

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
  record.set(TEAM, [kept(TEAM, 'req-login', 'Log in'), kept(TEAM, 'req-signup', 'Sign up')]);
  record.set(PERSONAL, [kept(PERSONAL, 'req-notes', 'Notes')]);
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation(() => () => undefined);
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string, request: { workspaceId?: string }) => {
    if (type === 'oh.sync.snapshotNotAccepted') {
      const entries = record.get(request.workspaceId ?? '');
      return { entries: entries === undefined ? [] : [{ entries }] };
    }
    throw new Error(`unexpected rpc ${type}`);
  });
});

afterEach(() => {
  cleanup();
  takeNotAcceptedReveal(TEAM);
  takeNotAcceptedReveal(PERSONAL);
  disposeAllNotAcceptedSyncMirrors();
});

const closePanel = (): void => undefined;

const activity = (shown: string) => (
  <ConfigProvider theme={{ token: { motion: false } }}>
    <AntApp>
      <EditingScopeWorkspaceProvider workspaceId={shown}>
        <ActivityFeedPanel info={INFO} onClose={closePanel} />
      </EditingScopeWorkspaceProvider>
    </AntApp>
  </ConfigProvider>
);

const recordRead = async (workspaceId: string): Promise<void> => {
  await act(async () => {
    await getNotAcceptedSyncMirrorForWorkspace(workspaceId).hydrated;
  });
};

/** Mounts Activity on a page that shows `shown` and waits for that workspace's record. */
async function mount(shown: string): Promise<ReturnType<typeof render>> {
  const view = render(activity(shown));
  await recordRead(shown);
  return view;
}

const listChecked = (): HTMLElement => screen.getByRole('radio', { name: /^Not accepted/ });
const rows = (): string[] => screen.queryAllByTestId('not-accepted-row').map((row) => row.textContent ?? '');

describe("a told refusal's Show, as the Activity window takes it", () => {
  it('opens the list of the workspace the window shows, on an ask posted with it mounted', async () => {
    await mount(TEAM);
    expect(listChecked()).toHaveProperty('checked', false);

    act(() => postNotAcceptedReveal(TEAM));

    expect(listChecked()).toHaveProperty('checked', true);
    expect(rows()).toHaveLength(2);
    expect(takeNotAcceptedReveal(TEAM)).toBe(false);
  });

  it('takes at its mount an ask parked before it', async () => {
    postNotAcceptedReveal(TEAM);

    await mount(TEAM);

    expect(listChecked()).toHaveProperty('checked', true);
    expect(rows()).toHaveLength(2);
  });

  it('takes an ask once: mounted again, the window opens on what others changed', async () => {
    postNotAcceptedReveal(TEAM);
    await mount(TEAM);

    cleanup();
    await mount(TEAM);

    expect(listChecked()).toHaveProperty('checked', false);
    expect(rows()).toEqual([]);
  });

  it('leaves parked an ask that names another workspace, and takes it once it shows that one', async () => {
    const view = await mount(PERSONAL);

    act(() => postNotAcceptedReveal(TEAM));

    expect(listChecked()).toHaveProperty('checked', false);
    expect(rows()).toEqual([]);

    view.rerender(activity(TEAM));
    await recordRead(TEAM);

    expect(listChecked()).toHaveProperty('checked', true);
    expect(rows()).toHaveLength(2);
    expect(takeNotAcceptedReveal(TEAM)).toBe(false);
  });
});
