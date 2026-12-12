// @vitest-environment jsdom
/**
 * Apply again and Apply all on Activity's "Not accepted" list. Pins:
 *   - a person who only reads is offered neither, and the head says the
 *     workspace is read-only;
 *   - a person who holds what each row's change asks is offered Apply
 *     again on every row and Apply all on the head, which says the
 *     workspace can be edited again;
 *   - until the page knows what the person holds, neither is drawn and
 *     the head says nothing of the workspace;
 *   - where the rows differ, Apply again is on the rows held alone, the
 *     head says nothing of the workspace, and Apply all names those rows;
 *   - a press names its item to the host, asks nothing first, and says
 *     nothing where the host applied it;
 *   - an item deleted since is said, and what stayed after Apply all is
 *     counted, each in one toast;
 *   - the workspace list's row is never offered Apply again and is not
 *     counted by the head;
 *   - but a workspace's removal: its row is offered Apply again to who
 *     holds the delete, Apply all leaves it out, and its press asks as
 *     the Workspace Manager's Delete does, names the entry to the host
 *     only on Delete, and answers in the Workspace Manager's words.
 */

// The panel's switch measures itself.
import '../../helpers/resize-observer';

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBody,
  type MutationEnvelope,
  type NotAcceptedApplyOutcome,
  type NotAcceptedEntry,
  type NotAcceptedItem,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const { mockCall, mockSubscribe, page } = vi.hoisted(() => {
  /** Who the page reads the person as. */
  const page: { lookingAs: HeldActs | null } = { lookingAs: null };
  return { mockCall: vi.fn(), mockSubscribe: vi.fn(), page };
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
  useActiveWorkspaceId: () => 'ws-1',
}));

vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: () => {
    if (page.lookingAs === null) throw new Error('the suite did not say who is looking');
    return page.lookingAs;
  },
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
import { heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import ActivityFeedPanel from '@openheaders/ui/workbench/components/panels/ActivityFeedPanel';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const HOUR = 60 * 60_000;
const INFO = { title: 'Activity', summary: 'test' };

/** What the page reads before it knows the person. */
const NOT_KNOWN_YET = heldActsOfKey('');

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
  item: NotAcceptedItem & { name: string },
  writes: MutationEnvelope[],
  hoursAgo: number,
): NotAcceptedEntry {
  return { ...item, writes, refusedAt: Date.now() - hoursAgo * HOUR };
}

const LOGIN = { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login' };
const INVITE = { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-invite' };
const TEAM_HEADER = { itemType: RULE_ENTITY_TYPE, itemId: 'rule-team-header' };
const BILLING = { itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: 'ws-1' };

/** A rename, a new request and a deleted rule John Doe made and the server refused, the latest refusal first. */
function threeKept(): NotAcceptedEntry[] {
  return [
    kept(
      { ...LOGIN, name: 'Sign in' },
      [write({ kind: 'setField', type: LOGIN.itemType, id: LOGIN.itemId, path: 'name', value: 'Sign in' })],
      1,
    ),
    kept(
      { ...INVITE, name: 'Invite' },
      [write({ kind: 'create', type: INVITE.itemType, id: INVITE.itemId, payload: { name: 'Invite' } })],
      2,
    ),
    kept(
      { ...TEAM_HEADER, name: 'Team header rule' },
      [write({ kind: 'delete', type: TEAM_HEADER.itemType, id: TEAM_HEADER.itemId })],
      3,
    ),
  ];
}

/** A move of the workspace in the list John Doe made and the server refused. */
function theWorkspaceMoved(): NotAcceptedEntry {
  const moved = write(
    {
      kind: 'moveBefore',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: 'ws-1',
      orderKey: 'a1',
    },
    EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  );
  return kept({ ...BILLING, name: 'Billing' }, [moved], 4);
}

/** The workspace's own removal John Doe made and the server refused. */
function theWorkspaceDeleted(): NotAcceptedEntry {
  const removed = write(
    {
      kind: 'removeFromSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: 'ws-1',
    },
    EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  );
  return kept({ ...BILLING, name: 'Billing' }, [removed], 4);
}

let record: NotAcceptedEntry[];
/** What the host answers an Apply again: by default every named item applied. */
let hostApplies: (items: NotAcceptedItem[]) => Promise<{ outcomes: NotAcceptedApplyOutcome[] }>;

beforeEach(() => {
  page.lookingAs = null;
  record = threeKept();
  hostApplies = async (items) => ({ outcomes: items.map((item) => ({ ...item, applied: true })) });
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation(() => () => undefined);
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string, request: { items: NotAcceptedItem[] }) => {
    if (type === 'oh.sync.snapshotNotAccepted') return { entries: [{ entries: record }] };
    if (type === 'oh.sync.applyNotAcceptedAgain') return hostApplies(request.items);
    throw new Error(`unexpected rpc ${type}`);
  });
});

afterEach(() => {
  cleanup();
  disposeAllNotAcceptedSyncMirrors();
});

const closePanel = (): void => undefined;

/** Mounts the panel as `person`, waits for the workspace's record and opens the list. */
async function openTheListAs(person: HeldActs): Promise<void> {
  page.lookingAs = person;
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <AntApp>
        <ActivityFeedPanel info={INFO} onClose={closePanel} />
      </AntApp>
    </ConfigProvider>,
  );
  await act(async () => {
    await getNotAcceptedSyncMirrorForWorkspace('ws-1').hydrated;
  });
  fireEvent.click(screen.getByRole('radio', { name: /^Not accepted/ }));
}

const rows = () => screen.getAllByTestId('not-accepted-row');
const rowOf = (item: NotAcceptedItem): HTMLElement => {
  const row = rows().find((one) => one.getAttribute('data-item') === `${item.itemType}:${item.itemId}`);
  if (!row) throw new Error(`no row of ${item.itemId}`);
  return row;
};
const applyAgainOn = (item: NotAcceptedItem) => within(rowOf(item)).queryByTestId('not-accepted-apply-again');
const applyAll = () => screen.queryByTestId('not-accepted-apply-all');
const saidOfTheWorkspace = () => screen.queryByTestId('not-accepted-standing')?.textContent ?? null;
const askedOfTheHost = () =>
  mockCall.mock.calls.filter(([type]) => type === 'oh.sync.applyNotAcceptedAgain').map(([, request]) => request);

describe('Apply again, by what the person holds', () => {
  it('is on no row for a person who only reads, with no Apply all, under a head that says so', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    expect(rows()).toHaveLength(3);
    for (const item of [LOGIN, INVITE, TEAM_HEADER]) expect(applyAgainOn(item)).toBeNull();
    expect(applyAll()).toBeNull();
    expect(saidOfTheWorkspace()).toBe('You can only read this workspace.');
    expect(screen.getByTestId('not-accepted-head').textContent).toContain('Kept on this device for 30 days.');
    for (const item of [LOGIN, INVITE, TEAM_HEADER]) {
      expect(within(rowOf(item)).getByTestId('not-accepted-discard')).toBeTruthy();
    }
    expect(screen.getByTestId('not-accepted-discard-all')).toBeTruthy();
  });

  it('is on every row for a person who holds what each change asks, with Apply all, under a head that says so', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    for (const item of [LOGIN, INVITE, TEAM_HEADER]) expect(applyAgainOn(item)?.textContent).toBe('Apply again');
    expect(applyAll()?.textContent).toBe('Apply all');
    expect(saidOfTheWorkspace()).toBe('You can edit this workspace again.');
  });

  it('is drawn nowhere until the page knows what the person holds, and the head says nothing of the workspace', async () => {
    await openTheListAs(NOT_KNOWN_YET);

    expect(rows()).toHaveLength(3);
    for (const item of [LOGIN, INVITE, TEAM_HEADER]) expect(applyAgainOn(item)).toBeNull();
    expect(applyAll()).toBeNull();
    expect(saidOfTheWorkspace()).toBeNull();
    expect(screen.getByTestId('not-accepted-head').textContent).toBe('Kept on this device for 30 days.Discard all');
  });

  it('is on the rows held alone where the rows differ, and Apply all names those rows', async () => {
    await openTheListAs(aPersonWhoHolds(['workspace:read', 'request:update', 'rule:delete']));

    expect(applyAgainOn(LOGIN)).not.toBeNull();
    expect(applyAgainOn(INVITE)).toBeNull();
    expect(applyAgainOn(TEAM_HEADER)).not.toBeNull();
    expect(saidOfTheWorkspace()).toBeNull();

    fireEvent.click(screen.getByTestId('not-accepted-apply-all'));

    await waitFor(() => expect(askedOfTheHost()).toHaveLength(1));
    expect(askedOfTheHost()[0]).toEqual({ workspaceId: 'ws-1', items: [LOGIN, TEAM_HEADER] });
  });

  it("is never on the workspace list's row, which the head does not count", async () => {
    record = [...threeKept(), theWorkspaceMoved()];
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(rows()).toHaveLength(4);
    expect(applyAgainOn(BILLING)).toBeNull();
    expect(within(rowOf(BILLING)).getByTestId('not-accepted-discard')).toBeTruthy();
    expect(saidOfTheWorkspace()).toBe('You can edit this workspace again.');

    fireEvent.click(screen.getByTestId('not-accepted-apply-all'));

    await waitFor(() => expect(askedOfTheHost()).toHaveLength(1));
    expect(askedOfTheHost()[0].items).toEqual([LOGIN, INVITE, TEAM_HEADER]);
  });
});

describe('a press of Apply again', () => {
  it('names its item to the host, asks nothing first, and says nothing where the host applied it', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    fireEvent.click(within(rowOf(INVITE)).getByTestId('not-accepted-apply-again'));

    await waitFor(() => expect(askedOfTheHost()).toHaveLength(1));
    expect(askedOfTheHost()[0]).toEqual({ workspaceId: 'ws-1', items: [INVITE] });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(document.querySelector('.ant-message-notice')).toBeNull();
  });

  it('says an item that was deleted on the server since, and keeps its row', async () => {
    hostApplies = async (items) => ({
      outcomes: items.map((item) => ({ ...item, applied: false, reason: 'deleted-since' })),
    });
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    fireEvent.click(within(rowOf(LOGIN)).getByTestId('not-accepted-apply-again'));

    expect(await screen.findByText('Not applied: it was deleted on the server since.')).toBeTruthy();
    expect(rows()).toHaveLength(3);
  });

  it('says a change the host did not apply for another reason', async () => {
    hostApplies = async (items) => ({
      outcomes: items.map((item) => ({ ...item, applied: false, reason: 'permission-denied' })),
    });
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    fireEvent.click(within(rowOf(LOGIN)).getByTestId('not-accepted-apply-again'));

    expect(await screen.findByText('1 change was not applied and stays here.')).toBeTruthy();
  });

  it('says a call that did not reach the host', async () => {
    hostApplies = async () => {
      throw new Error('the host went away');
    };
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    fireEvent.click(within(rowOf(LOGIN)).getByTestId('not-accepted-apply-again'));

    expect(await screen.findByText('1 change was not applied and stays here.')).toBeTruthy();
  });
});

describe("Apply again on a workspace's removal", () => {
  const theQuestion = () => screen.queryByRole('dialog');
  /** The question once it is drawn, read as the Workspace Manager asks it. */
  const asked = async (): Promise<HTMLElement> => {
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Delete "Billing"?');
    expect(dialog.textContent).toContain('This permanently deletes the workspace');
    return dialog;
  };
  const say = async (answer: 'Delete' | 'Cancel'): Promise<void> => {
    fireEvent.click(within(await asked()).getByRole('button', { name: answer }));
  };
  const pressApplyAgain = (): void => {
    fireEvent.click(within(rowOf(BILLING)).getByTestId('not-accepted-apply-again'));
  };

  beforeEach(() => {
    record = [...threeKept(), theWorkspaceDeleted()];
  });

  it('is on the row for a person who holds the delete, and on none for a person who only reads', async () => {
    await openTheListAs(aPersonWhoHolds(['workspace:read', 'workspace:delete']));

    expect(within(rowOf(BILLING)).getByTestId('not-accepted-chip').textContent).toBe('Deleted');
    expect(applyAgainOn(BILLING)?.textContent).toBe('Apply again');
    for (const item of [LOGIN, INVITE, TEAM_HEADER]) expect(applyAgainOn(item)).toBeNull();
    cleanup();

    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    expect(applyAgainOn(BILLING)).toBeNull();
    expect(within(rowOf(BILLING)).getByTestId('not-accepted-discard')).toBeTruthy();
  });

  it('is left out of Apply all, which is not drawn where no other row may be applied', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(applyAgainOn(BILLING)).not.toBeNull();
    fireEvent.click(screen.getByTestId('not-accepted-apply-all'));

    await waitFor(() => expect(askedOfTheHost()).toHaveLength(1));
    expect(askedOfTheHost()[0].items).toEqual([LOGIN, INVITE, TEAM_HEADER]);
    expect(theQuestion()).toBeNull();
    cleanup();

    await openTheListAs(aPersonWhoHolds(['workspace:read', 'workspace:delete']));

    expect(applyAgainOn(BILLING)).not.toBeNull();
    expect(applyAll()).toBeNull();
  });

  it("asks as the Workspace Manager's Delete does, and names the entry to the host only on Delete", async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    pressApplyAgain();

    await asked();
    expect(askedOfTheHost()).toEqual([]);

    await say('Delete');

    await waitFor(() => expect(askedOfTheHost()).toHaveLength(1));
    expect(askedOfTheHost()[0]).toEqual({ workspaceId: 'ws-1', items: [BILLING] });
    expect(await screen.findByText('Deleted "Billing"')).toBeTruthy();
  });

  it('asks the host nothing where the person does not say Delete', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    pressApplyAgain();
    await say('Cancel');

    await waitFor(() => expect(theQuestion()).toBeNull());
    expect(askedOfTheHost()).toEqual([]);
    expect(rows()).toHaveLength(4);
  });

  it('says the last workspace of its place, and keeps the row', async () => {
    hostApplies = async (items) => ({
      outcomes: items.map((item) => ({ ...item, applied: false, reason: 'last-workspace' })),
    });
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    pressApplyAgain();
    await say('Delete');

    expect(await screen.findByText('The last workspace of its place cannot be deleted')).toBeTruthy();
    expect(rows()).toHaveLength(4);
  });

  it('says a delete the host did not apply', async () => {
    hostApplies = async (items) => ({
      outcomes: items.map((item) => ({ ...item, applied: false, reason: 'permission-denied' })),
    });
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    pressApplyAgain();
    await say('Delete');

    expect(await screen.findByText('Failed to delete workspace')).toBeTruthy();
    expect(rows()).toHaveLength(4);
  });

  it('says a delete the host did not answer', async () => {
    hostApplies = async () => ({ outcomes: [] });
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    pressApplyAgain();
    await say('Delete');

    expect(await screen.findByText('Failed to delete workspace')).toBeTruthy();
  });
});

describe('a press of Apply all', () => {
  it('names every row to the host in one call and asks nothing first', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    fireEvent.click(screen.getByTestId('not-accepted-apply-all'));

    await waitFor(() => expect(askedOfTheHost()).toHaveLength(1));
    expect(askedOfTheHost()[0]).toEqual({ workspaceId: 'ws-1', items: [LOGIN, INVITE, TEAM_HEADER] });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(document.querySelector('.ant-message-notice')).toBeNull();
  });

  it('counts what stayed in one toast, a deleted item among them', async () => {
    hostApplies = async (items) => ({
      outcomes: items.map((item, index) =>
        index === 0 ? { ...item, applied: true } : { ...item, applied: false, reason: 'deleted-since' },
      ),
    });
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    fireEvent.click(screen.getByTestId('not-accepted-apply-all'));

    expect(await screen.findByText('2 changes were not applied and stay here.')).toBeTruthy();
    expect(screen.queryByText('Not applied: it was deleted on the server since.')).toBeNull();
  });
});
