// @vitest-environment jsdom
/**
 * Open on Activity's "Not accepted" list. Pins:
 *   - Open is the first link of an "Edited" row whose editor holds a
 *     draft, before Copy, for a person who only reads as for one who
 *     holds everything;
 *   - a "Created" row, a "Deleted" row, a rule folder's row and a row of
 *     a kind with no version have none, and no row has one where the
 *     panel was handed no opener;
 *   - a press names its item to the host, opens the item's tab, hands
 *     the item's editor the version, says nothing of a draft that shows
 *     and leaves the row listed;
 *   - a version waits for an editor that mounts after its tab opened;
 *   - an item deleted on the server since, a version the host does not
 *     have and a call that did not reach the host are each said in one
 *     sentence, and open nothing;
 *   - an editor that shows nothing of the change, and one that kept its
 *     unsaved typing, are each said in one sentence;
 *   - an answer that lands after the person moved to another workspace
 *     opens nothing.
 */

// The panel's switch measures itself.
import '../../helpers/resize-observer';

import type { NotAcceptedVersionRead } from '@openheaders/core/protocol';
import {
  FOLDER_ENTITY_TYPE,
  type MutationBody,
  type MutationEnvelope,
  type NotAcceptedEntry,
  type NotAcceptedItem,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
} from '@openheaders/core/sync';
import type { Request } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';

const { mockCall, mockSubscribe, page } = vi.hoisted(() => {
  /** Who the page reads the person as, and the workspace it shows. */
  const page: { lookingAs: HeldActs | null; workspace: string } = { lookingAs: null, workspace: 'ws-1' };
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
  useActiveWorkspaceId: () => page.workspace,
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
import { type HandedDraft, subscribeHandedDrafts } from '@openheaders/ui/shared/editor-shell/handed-draft-bus';
import ActivityFeedPanel from '@openheaders/ui/workbench/components/panels/ActivityFeedPanel';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const HOUR = 60 * 60_000;
const INFO = { title: 'Activity', summary: 'test' };

const DELETED_SINCE = 'Not opened: it was deleted on the server since.';
const NOTHING_TO_SHOW = 'Opened as saved: the editor shows nothing of this change.';
const TYPING_KEPT = 'Not shown: this tab has unsaved edits, and they were kept.';
const FAILED = 'Could not open this change.';

let minted = 0;

/** A write John Doe made in the workbench of this host. */
function write(body: MutationBody): MutationEnvelope {
  minted += 1;
  return {
    mutationId: `m-${minted}`,
    hlc: { physicalMs: minted, logical: 0, nodeId: 'workbench-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId: 'ws-1',
    orgId: 'org-test',
    mutatorVersion: 1,
    body,
  };
}

function kept(item: NotAcceptedItem & { name: string }, body: MutationBody, hoursAgo: number): NotAcceptedEntry {
  return { ...item, writes: [write(body)], refusedAt: Date.now() - hoursAgo * HOUR };
}

const LOGIN = { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login' };
const INVITE = { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-invite' };
const TEAM_HEADER = { itemType: RULE_ENTITY_TYPE, itemId: 'rule-team-header' };
const TEAM_FOLDER = { itemType: FOLDER_ENTITY_TYPE, itemId: 'folder-team' };
const VAULT = { itemType: VAULT_ENTITY_TYPE, itemId: VAULT_ID };

/**
 * A rename, a new request, a deleted rule, a renamed rule folder and a
 * vault entry John Doe made and the server refused.
 */
function fiveKept(): NotAcceptedEntry[] {
  return [
    kept(
      { ...LOGIN, name: 'Sign in' },
      { kind: 'setField', type: LOGIN.itemType, id: LOGIN.itemId, path: 'name', value: 'Sign in' },
      1,
    ),
    kept(
      { ...INVITE, name: 'Invite' },
      { kind: 'create', type: INVITE.itemType, id: INVITE.itemId, payload: { name: 'Invite' } },
      2,
    ),
    kept(
      { ...TEAM_HEADER, name: 'Team header rule' },
      { kind: 'delete', type: TEAM_HEADER.itemType, id: TEAM_HEADER.itemId },
      3,
    ),
    kept(
      { ...TEAM_FOLDER, name: 'Team' },
      { kind: 'setField', type: TEAM_FOLDER.itemType, id: TEAM_FOLDER.itemId, path: 'name', value: 'Team' },
      4,
    ),
    kept(
      { ...VAULT, name: 'Vault' },
      { kind: 'addToSet', type: VAULT.itemType, id: VAULT.itemId, path: 'entries', itemId: 'e1', item: {} },
      5,
    ),
  ];
}

/** The sign-in request as John Doe left it: renamed, with its address. */
const SIGN_IN: Request = {
  ...buildEmptyRequest({ uid: 'req-login', path: 'requests/sign-in-req-login', name: 'Sign in' }),
  url: 'https://api.openheaders.io/login',
};

const theVersion = (deletedSince = false): NotAcceptedVersionRead => ({
  found: true,
  version: { itemType: REQUEST_ENTITY_TYPE, item: SIGN_IN },
  deletedSince,
});

/** What the host answers a read of an entry's version. */
let hostReads: () => Promise<NotAcceptedVersionRead>;
/** The opener the workbench hands the panel. */
const openItem = vi.fn<(itemType: string, itemId: string) => void>();
/** The editors standing in this case, to take down after it. */
let leaving: Array<() => void>;

/** An editor of `item`, mounted from here on: what it was handed, in order. */
function anEditorOf(item: NotAcceptedItem): HandedDraft[] {
  const handed: HandedDraft[] = [];
  leaving.push(subscribeHandedDrafts(item.itemType, item.itemId, (one) => handed.push(one)));
  return handed;
}

beforeEach(() => {
  page.lookingAs = null;
  page.workspace = 'ws-1';
  leaving = [];
  hostReads = async () => theVersion();
  openItem.mockReset();
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation(() => () => undefined);
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string) => {
    if (type === 'oh.sync.snapshotNotAccepted') return { entries: [{ entries: fiveKept() }] };
    if (type === 'oh.sync.readNotAcceptedVersion') return hostReads();
    throw new Error(`unexpected rpc ${type}`);
  });
});

afterEach(() => {
  cleanup();
  disposeAllNotAcceptedSyncMirrors();
  // A version nobody took waits for its item's editor: one mounts here and leaves, so no case hands the next one.
  anEditorOf(LOGIN);
  for (const leave of leaving) leave();
});

const closePanel = (): void => undefined;

const thePanel = (handed: 'an opener' | 'no opener') => (
  <ConfigProvider theme={{ token: { motion: false } }}>
    <AntApp>
      <ActivityFeedPanel
        info={INFO}
        onClose={closePanel}
        onViewEntity={handed === 'an opener' ? openItem : undefined}
      />
    </AntApp>
  </ConfigProvider>
);

/** Mounts the panel as `person`, waits for the workspace's record and opens the list. */
async function openTheListAs(person: HeldActs, handed: 'an opener' | 'no opener' = 'an opener') {
  page.lookingAs = person;
  const mounted = render(thePanel(handed));
  await act(async () => {
    await getNotAcceptedSyncMirrorForWorkspace('ws-1').hydrated;
  });
  fireEvent.click(screen.getByRole('radio', { name: /^Not accepted/ }));
  return mounted;
}

const rows = () => screen.getAllByTestId('not-accepted-row');
const rowOf = (item: NotAcceptedItem): HTMLElement => {
  const row = rows().find((one) => one.getAttribute('data-item') === `${item.itemType}:${item.itemId}`);
  if (!row) throw new Error(`no row of ${item.itemId}`);
  return row;
};
const linksOf = (item: NotAcceptedItem): (string | null)[] =>
  within(rowOf(item))
    .getAllByRole('button')
    .map((link) => link.textContent);
const openOn = (item: NotAcceptedItem) => within(rowOf(item)).queryByTestId('not-accepted-open');
const pressOpenOn = (item: NotAcceptedItem): void => {
  fireEvent.click(within(rowOf(item)).getByTestId('not-accepted-open'));
};
const askedOfTheHost = () =>
  mockCall.mock.calls.filter(([type]) => type === 'oh.sync.readNotAcceptedVersion').map(([, request]) => request);
const saidAnything = () =>
  [DELETED_SINCE, NOTHING_TO_SHOW, TYPING_KEPT, FAILED].filter((sentence) => screen.queryByText(sentence) !== null);

describe('Open, by what the row holds', () => {
  it('is the first link of an Edited row whose editor holds a draft, for a person who only reads', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    expect(linksOf(LOGIN)).toEqual(['Open', 'Copy', 'Discard']);
  });

  it('stays the first link beside Apply again, for a person who holds everything', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(linksOf(LOGIN)).toEqual(['Open', 'Copy', 'Apply again', 'Discard']);
  });

  it("is on no Created row and no rule folder's row, where Copy stays", async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    expect(linksOf(INVITE)).toEqual(['Copy', 'Discard']);
    expect(linksOf(TEAM_FOLDER)).toEqual(['Copy', 'Discard']);
  });

  it('is on no Deleted row and on no row of a kind with no version', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(openOn(TEAM_HEADER)).toBeNull();
    expect(openOn(VAULT)).toBeNull();
    expect(askedOfTheHost()).toEqual([]);
  });

  it('is on no row of a panel handed no opener, where Copy stays', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS, 'no opener');

    expect(linksOf(LOGIN)).toEqual(['Copy', 'Discard']);
  });
});

describe('a press of Open', () => {
  it("names its item to the host, opens the item's tab and hands its editor the version", async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);
    const handed = anEditorOf(LOGIN);

    pressOpenOn(LOGIN);

    await waitFor(() => expect(handed).toHaveLength(1));
    expect(askedOfTheHost()).toEqual([{ workspaceId: 'ws-1', ...LOGIN }]);
    expect(openItem.mock.calls).toEqual([[REQUEST_ENTITY_TYPE, 'req-login']]);
    expect(handed[0].version).toEqual({ itemType: REQUEST_ENTITY_TYPE, item: SIGN_IN });
  });

  it('says nothing of a draft that shows, and leaves the row listed', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);
    const handed = anEditorOf(LOGIN);

    pressOpenOn(LOGIN);
    await waitFor(() => expect(handed).toHaveLength(1));
    act(() => handed[0].tell('shown'));

    expect(saidAnything()).toEqual([]);
    expect(rows()).toHaveLength(5);
  });

  it('keeps the version for an editor that mounts after its tab opened', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressOpenOn(LOGIN);
    await waitFor(() => expect(openItem).toHaveBeenCalledTimes(1));

    const handed = anEditorOf(LOGIN);
    expect(handed).toHaveLength(1);
    expect(handed[0].version).toEqual({ itemType: REQUEST_ENTITY_TYPE, item: SIGN_IN });
  });

  it('says an item deleted on the server since, and opens nothing', async () => {
    hostReads = async () => theVersion(true);
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressOpenOn(LOGIN);

    expect(await screen.findByText(DELETED_SINCE)).toBeTruthy();
    expect(openItem).not.toHaveBeenCalled();
    expect(anEditorOf(LOGIN)).toEqual([]);
    expect(rows()).toHaveLength(5);
  });

  it('says an editor that shows nothing of the change', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);
    const handed = anEditorOf(LOGIN);

    pressOpenOn(LOGIN);
    await waitFor(() => expect(handed).toHaveLength(1));
    act(() => handed[0].tell('nothing-to-show'));

    expect(await screen.findByText(NOTHING_TO_SHOW)).toBeTruthy();
    expect(saidAnything()).toEqual([NOTHING_TO_SHOW]);
  });

  it('says an editor that kept its unsaved typing', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);
    const handed = anEditorOf(LOGIN);

    pressOpenOn(LOGIN);
    await waitFor(() => expect(handed).toHaveLength(1));
    act(() => handed[0].tell('typing-kept'));

    expect(await screen.findByText(TYPING_KEPT)).toBeTruthy();
    expect(saidAnything()).toEqual([TYPING_KEPT]);
  });

  it('says a version the host does not have, and opens nothing', async () => {
    hostReads = async () => ({ found: false, reason: 'not-listed' });
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressOpenOn(LOGIN);

    expect(await screen.findByText(FAILED)).toBeTruthy();
    expect(openItem).not.toHaveBeenCalled();
    expect(anEditorOf(LOGIN)).toEqual([]);
  });

  it('says a call that did not reach the host, and opens nothing', async () => {
    hostReads = async () => {
      throw new Error('the host went away');
    };
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressOpenOn(LOGIN);

    expect(await screen.findByText(FAILED)).toBeTruthy();
    expect(openItem).not.toHaveBeenCalled();
    expect(anEditorOf(LOGIN)).toEqual([]);
  });

  it('opens nothing where the person moved to another workspace before the host answered', async () => {
    let answer: (read: NotAcceptedVersionRead) => void = () => undefined;
    hostReads = () =>
      new Promise((resolve) => {
        answer = resolve;
      });
    const mounted = await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressOpenOn(LOGIN);
    await waitFor(() => expect(askedOfTheHost()).toHaveLength(1));
    page.workspace = 'ws-2';
    mounted.rerender(thePanel('an opener'));
    await act(async () => {
      answer(theVersion());
      await getNotAcceptedSyncMirrorForWorkspace('ws-2').hydrated;
    });

    expect(openItem).not.toHaveBeenCalled();
    expect(anEditorOf(LOGIN)).toEqual([]);
    expect(saidAnything()).toEqual([]);
  });
});
