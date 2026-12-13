// @vitest-environment jsdom
/**
 * Activity's "Not accepted" list: what the person changed on this host
 * and the server did not accept. Pins:
 *   - Activity draws as before where the workspace's record holds no
 *     entry: no switch, its own empty block;
 *   - the switch is drawn once the record holds an entry, on what others
 *     changed, with how many items were not accepted;
 *   - the list says how long the host keeps its entries, and draws one
 *     row an item in the host's order: the item's name, or its kind and
 *     a short id where the entry holds none, when it was refused, and
 *     one of Activity's own words for what the change did;
 *   - the kept copy of a workspace whose create was refused is drawn as
 *     created, with Discard and no other link;
 *   - a row's Discard takes that entry out in one write and asks
 *     nothing first; Discard all asks once and then takes every entry
 *     out in one write;
 *   - the list follows what the host tells: an entry taken is gone, and
 *     with the last one gone the switch stays while the person is on the
 *     list, over an empty block, and leaves with them;
 *   - a write that did not go through is said;
 *   - another workspace opens on what others changed.
 */

// The panel's switch measures itself.
import '../../helpers/resize-observer';

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBatch,
  type MutationBody,
  type MutationEnvelope,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  NOT_ACCEPTED_KEPT_MS,
  type NotAcceptedEntry,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
} from '@openheaders/core/sync';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, mockSubscribe, host } = vi.hoisted(() => {
  /** The workspace the page shows as Active. */
  const host: { workspaceId: string | null } = { workspaceId: 'ws-1' };
  return { mockCall: vi.fn(), mockSubscribe: vi.fn(), host };
});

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
  useActiveWorkspaceId: () => host.workspaceId,
}));

const NOTHING_FROM_OTHERS = { entries: [], isLoading: false, markRead: () => undefined };
const NOTHING_MUTED = { isMuted: () => false, mute: () => undefined, unmute: () => undefined };

vi.mock('@openheaders/ui/shared/hooks/activity/useActivityFeed', () => ({
  useActivityFeed: () => NOTHING_FROM_OTHERS,
}));

vi.mock('@openheaders/ui/shared/hooks/activity/useActivityMutes', () => ({
  useActivityMutes: () => NOTHING_MUTED,
}));

import type { SyncBroadcastPayload } from '@openheaders/ui/context';
import {
  disposeAllNotAcceptedSyncMirrors,
  getNotAcceptedSyncMirrorForWorkspace,
} from '@openheaders/ui/context/mirrors/not-accepted-sync-mirror';
import ActivityFeedPanel from '@openheaders/ui/workbench/components/panels/ActivityFeedPanel';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const INVITE_ID = '01900000-0000-7000-8000-00000000a001';
const HOUR = 60 * 60_000;
const INFO = { title: 'Activity', summary: 'test' };

let minted = 0;

/** A write John Doe made in the workbench of this host. */
function write(body: MutationBody, workspaceId = 'ws-1'): MutationEnvelope {
  minted += 1;
  return {
    mutationId: `m-${minted}`,
    hlc: { physicalMs: minted, logical: 0, nodeId: 'workbench-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body,
  };
}

function kept(
  item: { type: string; id: string; name?: string },
  bodies: MutationBody[],
  hoursAgo: number,
): NotAcceptedEntry {
  return {
    itemType: item.type,
    itemId: item.id,
    ...(item.name === undefined ? {} : { name: item.name }),
    writes: bodies.map((body) => write(body)),
    refusedAt: Date.now() - hoursAgo * HOUR,
    act: 'request:update',
  };
}

const LOGIN = { type: REQUEST_ENTITY_TYPE, id: 'req-login', name: 'Log in' };
const INVITE = { type: REQUEST_ENTITY_TYPE, id: INVITE_ID };
const VAULT = { type: VAULT_ENTITY_TYPE, id: VAULT_ID };
const TEAM_HEADER = { type: RULE_ENTITY_TYPE, id: 'rule-team-header', name: 'Team header rule' };

/** Four items John Doe changed and the server refused, the latest refusal first. */
function fourKept(): NotAcceptedEntry[] {
  return [
    kept(LOGIN, [{ kind: 'setField', type: LOGIN.type, id: LOGIN.id, path: 'name', value: 'Log in' }], 1),
    kept(INVITE, [{ kind: 'create', type: INVITE.type, id: INVITE.id, payload: {} }], 2),
    kept(VAULT, [{ kind: 'addToSet', type: VAULT.type, id: VAULT.id, path: 'entries', itemId: 'e1', item: {} }], 3),
    kept(
      TEAM_HEADER,
      [
        { kind: 'setField', type: TEAM_HEADER.type, id: TEAM_HEADER.id, path: 'enabled', value: false },
        { kind: 'delete', type: TEAM_HEADER.type, id: TEAM_HEADER.id },
      ],
      4,
    ),
  ];
}

/** What each workspace's record holds on the host, and what the host answers a write. */
const record = new Map<string, NotAcceptedEntry[]>();
let applyAnswer: { ok: boolean; failure?: { status: string; detail: string } } = { ok: true };
const broadcastHandlers = new Set<(event: SyncBroadcastPayload) => void>();

beforeEach(() => {
  host.workspaceId = 'ws-1';
  record.clear();
  applyAnswer = { ok: true };
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: (event: SyncBroadcastPayload) => void) => {
    if (type !== 'syncBroadcast') return () => undefined;
    broadcastHandlers.add(handler);
    return () => broadcastHandlers.delete(handler);
  });
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string, request: { workspaceId?: string }) => {
    if (type === 'oh.sync.snapshotNotAccepted') {
      const entries = record.get(request.workspaceId ?? '');
      return { entries: entries === undefined ? [] : [{ entries }] };
    }
    if (type === 'oh.sync.apply') return applyAnswer;
    throw new Error(`unexpected rpc ${type}`);
  });
});

afterEach(() => {
  cleanup();
  disposeAllNotAcceptedSyncMirrors();
  broadcastHandlers.clear();
});

/** The host tells a workspace's entries again, as after a write of the record. */
function hostTells(entries: NotAcceptedEntry[], workspaceId = 'ws-1'): void {
  const envelope = write(
    {
      kind: 'removeFromSet',
      type: NOT_ACCEPTED_ENTITY_TYPE,
      id: NOT_ACCEPTED_ID,
      path: NOT_ACCEPTED_ENTRIES_PATH,
      itemId: 'taken',
    },
    workspaceId,
  );
  act(() => {
    for (const handler of broadcastHandlers) {
      handler({ envelope, outcome: { status: 'applied' }, notAcceptedPostState: { entries } });
    }
  });
}

const closePanel = (): void => undefined;

const panel = () => (
  <ConfigProvider theme={{ token: { motion: false } }}>
    <AntApp>
      <ActivityFeedPanel info={INFO} onClose={closePanel} />
    </AntApp>
  </ConfigProvider>
);

/** Mounts the panel and waits until the page has the workspace's record. */
async function mount(): Promise<ReturnType<typeof render>> {
  const view = render(panel());
  await act(async () => {
    await getNotAcceptedSyncMirrorForWorkspace('ws-1').hydrated;
  });
  return view;
}

const fromOthers = () => screen.getByRole('radio', { name: 'From others' });
const notAccepted = () => screen.getByRole('radio', { name: /^Not accepted/ });
const rows = () => screen.queryAllByTestId('not-accepted-row');
const sentBatches = (): MutationBatch[] =>
  mockCall.mock.calls.filter(([type]) => type === 'oh.sync.apply').map(([, request]) => request.batch);
const takenBy = (batch: MutationBatch): string[] =>
  batch.mutations.map(({ body }) => (body.kind === 'removeFromSet' ? body.itemId : body.kind));

describe('Activity where nothing was refused', () => {
  it('draws as before: no switch, its own empty block', async () => {
    await mount();

    expect(screen.queryByTestId('activity-source')).toBeNull();
    expect(screen.getByText('No activity yet')).toBeTruthy();
    expect(rows()).toEqual([]);
  });
});

describe('Activity\'s "Not accepted" list', () => {
  it('is offered on a switch that opens on what others changed and counts the items not accepted', async () => {
    record.set('ws-1', fourKept());
    await mount();

    expect(fromOthers()).toHaveProperty('checked', true);
    expect(notAccepted()).toHaveProperty('checked', false);
    expect(screen.getByTestId('activity-source-not-accepted-count').textContent).toBe('4');
    expect(screen.getByText('No activity yet')).toBeTruthy();
    expect(rows()).toEqual([]);
  });

  it('says how long the entries are kept and draws one row an item, in the order the host told', async () => {
    record.set('ws-1', fourKept());
    await mount();
    fireEvent.click(notAccepted());

    expect(notAccepted()).toHaveProperty('checked', true);
    expect(screen.queryByText('No activity yet')).toBeNull();
    const days = NOT_ACCEPTED_KEPT_MS / (24 * HOUR);
    expect(screen.getByTestId('not-accepted-head').textContent).toContain(`Kept on this device for ${days} days.`);

    expect(rows().map((row) => row.getAttribute('data-item'))).toEqual([
      `${REQUEST_ENTITY_TYPE}:req-login`,
      `${REQUEST_ENTITY_TYPE}:${INVITE_ID}`,
      `${VAULT_ENTITY_TYPE}:${VAULT_ID}`,
      `${RULE_ENTITY_TYPE}:rule-team-header`,
    ]);
    const [login, invite, vault, teamHeader] = rows();
    expect(within(login).getByText('Log in')).toBeTruthy();
    expect(within(invite).getByText(`${REQUEST_ENTITY_TYPE} · 01900000…`)).toBeTruthy();
    expect(within(vault).getByText(VAULT_ENTITY_TYPE)).toBeTruthy();
    expect(within(teamHeader).getByText('Team header rule')).toBeTruthy();

    expect(rows().map((row) => within(row).getByTestId('not-accepted-chip').textContent)).toEqual([
      'Edited',
      'Created',
      'Edited',
      'Deleted',
    ]);
    expect(within(login).getByText('1h ago')).toBeTruthy();
    expect(within(teamHeader).getByText('4h ago')).toBeTruthy();
  });

  it('draws the kept copy of a workspace whose create was refused as created, with Discard alone', async () => {
    const copy: NotAcceptedEntry = {
      ...kept(
        { type: EXTENSION_WORKSPACE_ENTITY_TYPE, id: 'ws-1', name: 'Payments API' },
        [
          {
            kind: 'addToSet',
            type: EXTENSION_WORKSPACE_ENTITY_TYPE,
            id: EXTENSION_WORKSPACE_ID,
            path: EXTENSION_WORKSPACES_SET_PATH,
            itemId: 'ws-refused',
            item: { id: 'ws-refused', name: 'Payments API' },
          },
        ],
        1,
      ),
      keptAsCopy: true,
    };
    record.set('ws-1', [copy]);
    await mount();
    fireEvent.click(notAccepted());

    const [row] = rows();
    expect(within(row).getByText('Payments API')).toBeTruthy();
    expect(within(row).getByTestId('not-accepted-chip').textContent).toBe('Created');
    expect(within(row).queryByTestId('not-accepted-open')).toBeNull();
    expect(within(row).queryByTestId('not-accepted-copy')).toBeNull();
    expect(within(row).queryByTestId('not-accepted-apply-again')).toBeNull();
    expect(within(row).getByTestId('not-accepted-discard')).toBeTruthy();
  });

  it("takes a row's entry out at its Discard, in one write, and asks nothing first", async () => {
    record.set('ws-1', fourKept());
    await mount();
    fireEvent.click(notAccepted());

    fireEvent.click(within(rows()[1]).getByTestId('not-accepted-discard'));

    await waitFor(() => expect(sentBatches()).toHaveLength(1));
    expect(takenBy(sentBatches()[0])).toEqual([`${REQUEST_ENTITY_TYPE}:${INVITE_ID}`]);
    expect(sentBatches()[0].mutations[0].workspaceId).toBe('ws-1');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('asks once at Discard all, then takes every entry out in one write', async () => {
    record.set('ws-1', fourKept());
    await mount();
    fireEvent.click(notAccepted());

    fireEvent.click(screen.getByTestId('not-accepted-discard-all'));

    const ask = await screen.findByRole('tooltip');
    expect(ask.textContent).toContain('Discard every change kept here?');
    expect(sentBatches()).toEqual([]);

    fireEvent.click(within(ask).getByRole('button', { name: 'Discard all' }));

    await waitFor(() => expect(sentBatches()).toHaveLength(1));
    expect(takenBy(sentBatches()[0])).toEqual([
      `${REQUEST_ENTITY_TYPE}:req-login`,
      `${REQUEST_ENTITY_TYPE}:${INVITE_ID}`,
      `${VAULT_ENTITY_TYPE}:${VAULT_ID}`,
      `${RULE_ENTITY_TYPE}:rule-team-header`,
    ]);
  });

  it('follows what the host tells, and with the last entry gone stays on its empty block until the person leaves', async () => {
    const [login, invite] = fourKept();
    record.set('ws-1', [login, invite]);
    await mount();
    fireEvent.click(notAccepted());
    expect(rows()).toHaveLength(2);

    hostTells([login]);
    expect(rows().map((row) => row.getAttribute('data-item'))).toEqual([`${REQUEST_ENTITY_TYPE}:req-login`]);
    expect(screen.getByTestId('activity-source-not-accepted-count').textContent).toBe('1');

    hostTells([]);
    expect(rows()).toEqual([]);
    expect(notAccepted()).toHaveProperty('checked', true);
    expect(screen.queryByTestId('activity-source-not-accepted-count')).toBeNull();
    expect(screen.queryByTestId('not-accepted-head')).toBeNull();
    expect(screen.getByText('Nothing kept')).toBeTruthy();
    expect(screen.getByText('A change the server does not accept is kept here for 30 days.')).toBeTruthy();

    fireEvent.click(fromOthers());
    expect(screen.queryByTestId('activity-source')).toBeNull();
    expect(screen.getByText('No activity yet')).toBeTruthy();
  });

  it('says a write that did not go through, and keeps the rows', async () => {
    record.set('ws-1', fourKept());
    applyAnswer = { ok: false, failure: { status: 'rejected', detail: 'not now' } };
    await mount();
    fireEvent.click(notAccepted());

    fireEvent.click(within(rows()[0]).getByTestId('not-accepted-discard'));

    expect(await screen.findByText('Could not discard, so nothing was removed.')).toBeTruthy();
    expect(rows()).toHaveLength(4);
  });

  it('opens another workspace on what others changed', async () => {
    record.set('ws-1', fourKept());
    record.set('ws-2', fourKept().slice(0, 1));
    const view = await mount();
    fireEvent.click(notAccepted());
    expect(rows()).toHaveLength(4);

    host.workspaceId = 'ws-2';
    view.rerender(panel());
    await act(async () => {
      await getNotAcceptedSyncMirrorForWorkspace('ws-2').hydrated;
    });

    expect(fromOthers()).toHaveProperty('checked', true);
    expect(screen.getByTestId('activity-source-not-accepted-count').textContent).toBe('1');
    expect(rows()).toEqual([]);
  });
});
