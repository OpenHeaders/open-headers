// @vitest-environment jsdom
/**
 * Copy on Activity's "Not accepted" list. Pins:
 *   - Copy is the first link of an "Edited" and of a "Created" row whose
 *     kind has a version, for a person who only reads as for one who
 *     holds everything;
 *   - a row whose change deletes the item has none, and neither has a
 *     row of a kind with no version;
 *   - a press names its item to the host, asks nothing first, puts the
 *     item on the clipboard as JSON with its signing secret left out,
 *     says so in one toast and leaves the row listed;
 *   - an item deleted on the server since is copied the same way;
 *   - a version the host does not have, a call that did not reach the
 *     host and a clipboard that did not take the text are each said in
 *     one sentence, and the first two write nothing to the clipboard.
 */

// The panel's switch measures itself.
import '../../helpers/resize-observer';

import type { NotAcceptedVersionRead } from '@openheaders/core/protocol';
import {
  type MutationBody,
  type MutationEnvelope,
  type NotAcceptedEntry,
  type NotAcceptedItem,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
} from '@openheaders/core/sync';
import type { OAuth2Auth, Request } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';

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
import ActivityFeedPanel from '@openheaders/ui/workbench/components/panels/ActivityFeedPanel';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const HOUR = 60 * 60_000;
const INFO = { title: 'Activity', summary: 'test' };
const SECRET = 'super-sensitive-DO-NOT-COPY';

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
const VAULT = { itemType: VAULT_ENTITY_TYPE, itemId: VAULT_ID };

/** A rename, a new request, a deleted rule and a vault entry John Doe made and the server refused. */
function fourKept(): NotAcceptedEntry[] {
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
      { ...VAULT, name: 'Vault' },
      { kind: 'addToSet', type: VAULT.itemType, id: VAULT.itemId, path: 'entries', itemId: 'e1', item: {} },
      4,
    ),
  ];
}

const OAUTH: OAuth2Auth = {
  type: 'oauth2',
  credentialRef: 'cred-1',
  flow: 'client-credentials',
  tokenEndpoint: 'https://example.openheaders.io/token',
  clientId: 'client-id-public',
  clientSecret: SECRET,
  scopes: ['read'],
};

/** The sign-in request as John Doe left it: renamed, signing with a client secret. */
const SIGN_IN: Request = {
  ...buildEmptyRequest({ uid: 'req-login', path: 'requests/sign-in-req-login', name: 'Sign in' }),
  url: 'https://api.openheaders.io/login',
  auth: OAUTH,
};

const theVersion = (deletedSince = false): NotAcceptedVersionRead => ({
  found: true,
  version: { itemType: REQUEST_ENTITY_TYPE, item: SIGN_IN },
  deletedSince,
});

/** What the host answers a read of an entry's version. */
let hostReads: () => Promise<NotAcceptedVersionRead>;
/** What the clipboard does with a text. */
const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  page.lookingAs = null;
  hostReads = async () => theVersion();
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation(() => () => undefined);
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string) => {
    if (type === 'oh.sync.snapshotNotAccepted') return { entries: [{ entries: fourKept() }] };
    if (type === 'oh.sync.readNotAcceptedVersion') return hostReads();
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
const linksOf = (item: NotAcceptedItem): (string | null)[] =>
  within(rowOf(item))
    .getAllByRole('button')
    .map((link) => link.textContent);
const copyOn = (item: NotAcceptedItem) => within(rowOf(item)).queryByTestId('not-accepted-copy');
const pressCopyOn = (item: NotAcceptedItem): void => {
  fireEvent.click(within(rowOf(item)).getByTestId('not-accepted-copy'));
};
const askedOfTheHost = () =>
  mockCall.mock.calls.filter(([type]) => type === 'oh.sync.readNotAcceptedVersion').map(([, request]) => request);

describe('Copy, by what the row holds', () => {
  it('is the first link of an Edited and of a Created row, for a person who only reads', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    expect(linksOf(LOGIN)).toEqual(['Copy', 'Discard']);
    expect(linksOf(INVITE)).toEqual(['Copy', 'Discard']);
  });

  it('stays the first link beside Apply again, for a person who holds everything', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(linksOf(LOGIN)).toEqual(['Copy', 'Apply again', 'Discard']);
    expect(linksOf(INVITE)).toEqual(['Copy', 'Apply again', 'Discard']);
  });

  it('is on no row whose change deletes the item, and on no row of a kind with no version', async () => {
    await openTheListAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(copyOn(TEAM_HEADER)).toBeNull();
    expect(copyOn(VAULT)).toBeNull();
    expect(askedOfTheHost()).toEqual([]);
  });
});

describe('a press of Copy', () => {
  it('names its item to the host, asks nothing first, and puts the item on the clipboard as JSON without its secret', async () => {
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressCopyOn(LOGIN);

    expect(await screen.findByText('Copied as JSON')).toBeTruthy();
    expect(askedOfTheHost()).toEqual([{ workspaceId: 'ws-1', ...LOGIN }]);
    expect(screen.queryByRole('tooltip')).toBeNull();

    expect(writeText).toHaveBeenCalledTimes(1);
    const [text] = writeText.mock.calls[0];
    expect(text).not.toContain(SECRET);
    const { clientSecret: _left, ...signInWithoutItsSecret } = OAUTH;
    expect(JSON.parse(text)).toEqual({ ...SIGN_IN, auth: signInWithoutItsSecret });
    expect(text).toContain('\n  "name": "Sign in"');

    expect(rows()).toHaveLength(4);
  });

  it('copies an item deleted on the server since the same way', async () => {
    hostReads = async () => theVersion(true);
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressCopyOn(LOGIN);

    expect(await screen.findByText('Copied as JSON')).toBeTruthy();
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('says a version the host does not have, and writes nothing to the clipboard', async () => {
    hostReads = async () => ({ found: false, reason: 'no-version' });
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressCopyOn(INVITE);

    expect(await screen.findByText('Could not copy this change.')).toBeTruthy();
    expect(writeText).not.toHaveBeenCalled();
    expect(rows()).toHaveLength(4);
  });

  it('says a call that did not reach the host, and writes nothing to the clipboard', async () => {
    hostReads = async () => {
      throw new Error('the host went away');
    };
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressCopyOn(LOGIN);

    expect(await screen.findByText('Could not copy this change.')).toBeTruthy();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('says a clipboard that did not take the text', async () => {
    writeText.mockRejectedValue(new Error('the page is not focused'));
    await openTheListAs(A_PERSON_WHO_ONLY_READS);

    pressCopyOn(LOGIN);

    expect(await screen.findByText('Could not copy this change.')).toBeTruthy();
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Copied as JSON')).toBeNull();
  });
});
