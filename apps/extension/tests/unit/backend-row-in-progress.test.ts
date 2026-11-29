/**
 * The row in progress (`backend-row-in-progress.ts`) — the one
 * connection being made in "Synced with", held outside the Settings
 * page. Pins the flow from a typed address to a landed record, each way
 * a try ends, that nothing is stored before the signed-in dial is
 * welcomed, that the flow runs with nobody subscribed, and that ending
 * a row with a sign-in's credential in hand signs it out, and that a
 * row lands knowing its place. And a server
 * with no administrator yet: no sign-in is opened there, and a code or a
 * token connects all the same. And the desktop app's row: the hand-off, the same landing, the fallback each
 * refusal reaches, and the code and the token from there. And the
 * repair of a listed connection: the same way in on the record's own
 * address, the credential replaced only after the welcome, the record
 * left as it was by every ending, and "Not you?" on a landing. And a
 * listed server's address changed: nothing asked until it is typed, the
 * same server told by the Org one dial with the record's own credential
 * is welcomed as, the address written only at Save, and the record and
 * its wire untouched by everything short of that.
 */

import {
  __clearBackendsForTests,
  createBackend,
  getBackends,
  refreshBackendsFromHostStorage,
  removeBackend,
  updateBackend,
} from '@openheaders/core/backends';
import { getHostBridge, type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import {
  type NmAutoPairResult,
  type PairWithCodeResult,
  registerCapability,
  type ServerMetaRead,
  type ServerSignInApi,
  type ServerSignInPollResult,
  type ServerSignInStartResult,
  unregisterCapability,
} from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  getOrgBackendBindings,
  type ProbeConnectionResult,
  recordJoinedOrg,
} from '@openheaders/core/identity';
import { getHostStorage, type HostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { BackendConnection, BackendSyncStatusSnapshot, Org } from '@openheaders/core/types';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import {
  __resetRowInProgressForTests,
  ADDRESS_CHECK_PAUSE_MS,
  ADDRESS_INVALID_PAUSE_MS,
  beginAddressChange,
  beginDesktopRow,
  beginRepair,
  beginRow,
  cancelRowSignIn,
  connectRowWithToken,
  dismissRowLanding,
  endRow,
  getRowInProgress,
  isRowSurfaceMounted,
  pairRowWithCode,
  REPAIR_SETTLE_MS,
  type RowOutcome,
  reopenRowSignInPage,
  setRowSurfaceAdopt,
  setRowSurfaceMounted,
  setRowText,
  signOutRowLanding,
  submitRow,
  subscribeRowInProgress,
  subscribeRowOutcomes,
} from '@openheaders/ui/workbench/settings/components/backend-row-in-progress';
import { set as setSetting } from '@openheaders/ui/workbench/settings/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ADDRESS = 'https://team.openheaders.io';
const URL_WS = 'wss://team.openheaders.io';
const LINK = 'https://team.openheaders.io/auth/oauth/verify?user_code=BCDF-GHJK';
const DESKTOP_WS = 'ws://127.0.0.1:8137';

let refuseWrites = false;

function createHostStorageFake(): HostStorage {
  const map = new Map<string, unknown>();
  return {
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      if (refuseWrites) throw new Error('no keyring on this host');
      map.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) map.set(spec.key, value);
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) map.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => undefined,
  };
}

const json = (payload: unknown): ServerMetaRead => ({ answer: 'json', payload });
const PASSWORD_SERVER: Record<string, ServerMetaRead> = {
  '/auth/setup/meta': json({ unclaimed: false, requiresCode: false }),
  '/auth/password/meta': json({ enabled: true }),
};
const CODE_ONLY_SERVER: Record<string, ServerMetaRead> = {
  '/auth/setup/meta': json({ unclaimed: false, requiresCode: false }),
};
const UNCLAIMED_SERVER: Record<string, ServerMetaRead> = {
  '/auth/setup/meta': json({ unclaimed: true, requiresCode: false }),
};

const REDIRECT: ServerSignInStartResult = { ok: true, kind: 'redirect', handle: 'h1', expiresAt: Date.now() + 600_000 };
const DEVICE: ServerSignInStartResult = {
  ok: true,
  kind: 'device',
  handle: 'h1',
  userCode: 'BCDF-GHJK',
  verificationUri: 'https://team.openheaders.io/auth/oauth/verify',
  verificationUriComplete: LINK,
  expiresAt: Date.now() + 300_000,
  intervalSeconds: 5,
};
const PENDING: ServerSignInPollResult = { status: 'pending', retryAfterMs: 1_000 };
const APPROVED: ServerSignInPollResult = { status: 'approved', secret: 'oh_session' };
const GRANTED: NmAutoPairResult = { ok: true, token: 'nm_session', browser: 'chrome' };

const WELCOMED: ProbeConnectionResult = {
  ok: true,
  latencyMs: 4,
  protocolVersion: 1,
  role: 'daemon',
  agent: 'daemon',
  orgId: 'org-acme',
  orgName: 'Acme',
  user: { displayName: 'John Doe', email: 'john.doe@openheaders.io' },
};
/** What a landing says of a new connection a person signed in to on the server's page. */
const SIGNED_IN = { person: 'John Doe', joined: true, made: 'new', ownSession: true } as const;
const ACME: Org = { id: 'org-acme', name: 'Acme', hostKind: 'desktop', isPrivate: false };

interface Rig {
  /** The addresses a server's page answers at. */
  answering: string[];
  meta: Record<string, ServerMetaRead>;
  start: ReturnType<typeof vi.fn<ServerSignInApi['start']>>;
  poll: ReturnType<typeof vi.fn<ServerSignInApi['poll']>>;
  cancel: ReturnType<typeof vi.fn<ServerSignInApi['cancel']>>;
  signOut: ReturnType<typeof vi.fn<ServerSignInApi['signOut']>>;
  probe: ReturnType<typeof vi.fn<(url: string, opts: { authToken?: string }) => Promise<ProbeConnectionResult>>>;
  pair: ReturnType<typeof vi.fn<(input: { url: string; code: string }) => Promise<PairWithCodeResult>>>;
  open: ReturnType<typeof vi.fn<(url: string) => Promise<{ ok: boolean }>>>;
  handOff: ReturnType<typeof vi.fn<(input: { url: string }) => Promise<NmAutoPairResult>>>;
  outcomes: RowOutcome[];
}

function makeRig(): Rig {
  const rig: Rig = {
    answering: [URL_WS],
    meta: PASSWORD_SERVER,
    start: vi.fn(async () => REDIRECT),
    poll: vi.fn(async () => PENDING),
    cancel: vi.fn(async () => undefined),
    signOut: vi.fn(async () => ({ ok: true })),
    probe: vi.fn(async () => WELCOMED),
    pair: vi.fn(async (): Promise<PairWithCodeResult> => ({ ok: true, token: 'oh_paired', tokenId: 't1' })),
    open: vi.fn(async () => ({ ok: true })),
    handOff: vi.fn(async (): Promise<NmAutoPairResult> => GRANTED),
    outcomes: [],
  };
  const api: ServerSignInApi = {
    start: rig.start,
    poll: rig.poll,
    cancel: rig.cancel,
    signOut: rig.signOut,
    fetchMeta: async ({ url, path }) =>
      rig.answering.includes(url) ? (rig.meta[path] ?? { answer: 'other', status: 200 }) : { answer: 'none' },
  };
  registerCapability('serverSignIn', () => api);
  registerCapability('backendProbe', rig.probe);
  registerCapability('pairWithCode', rig.pair);
  registerCapability('openExternalUrl', rig.open);
  registerCapability('nmAutoPair', rig.handOff);
  subscribeRowOutcomes((outcome) => rig.outcomes.push(outcome));
  return rig;
}

const row = () => getRowInProgress().row;
const advance = (ms: number): Promise<void> => vi.advanceTimersByTimeAsync(ms).then(() => undefined);

/** The draft row, the address typed, and the pause that asks it — answered. */
async function typeAndAnswer(text = ADDRESS): Promise<void> {
  beginRow();
  setRowText(text);
  await advance(ADDRESS_CHECK_PAUSE_MS);
}

/** Through the sign-in: Enter on the answered address, then the poll that the queue answers. */
async function signInAndPoll(): Promise<void> {
  submitRow();
  await advance(0);
  await advance(1_000);
}

let rig: Rig;

beforeEach(async () => {
  vi.useFakeTimers();
  refuseWrites = false;
  setCurrentHost('extension');
  setHostStorage(createHostStorageFake());
  __clearBackendsForTests();
  await refreshBackendsFromHostStorage();
  clearIdentitySnapshot();
  __resetRowInProgressForTests();
  setRowSurfaceAdopt(async () => undefined);
  rig = makeRig();
});

afterEach(() => {
  for (const name of ['serverSignIn', 'backendProbe', 'pairWithCode', 'openExternalUrl', 'nmAutoPair'] as const) {
    unregisterCapability(name);
  }
  vi.useRealTimers();
});

describe('the draft row and its address', () => {
  it('opens on an empty field, and one row at a time', () => {
    expect(row()).toBeNull();
    expect(beginRow()).toBe(true);
    expect(row()).toEqual({ kind: 'server', phase: 'typing', text: '', invalid: false });
    expect(beginRow()).toBe(false);
    expect(beginDesktopRow()).toBe(false);
  });

  it('asks the address after a pause in the typing, and says what answered', async () => {
    beginRow();
    setRowText('https://team.openhead');
    await advance(ADDRESS_CHECK_PAUSE_MS - 1);
    setRowText(ADDRESS);
    await advance(ADDRESS_CHECK_PAUSE_MS - 1);
    expect(row()).toMatchObject({ phase: 'typing' });
    await advance(1);
    expect(row()).toMatchObject({
      phase: 'answered',
      check: { kind: 'server', url: URL_WS, method: { kind: 'password' } },
      ending: null,
      signedIn: false,
    });
  });

  it('says so, after a longer pause, when the text does not read as an address — and asks nobody', async () => {
    beginRow();
    setRowText('nope host');
    await advance(ADDRESS_INVALID_PAUSE_MS);
    expect(row()).toEqual({ kind: 'server', phase: 'typing', text: 'nope host', invalid: true });
    setRowText('');
    await advance(ADDRESS_INVALID_PAUSE_MS);
    expect(row()).toEqual({ kind: 'server', phase: 'typing', text: '', invalid: false });
    expect(rig.start).not.toHaveBeenCalled();
  });

  it('Enter asks at once, and the sign-in opens when the address answers', async () => {
    beginRow();
    setRowText(ADDRESS);
    submitRow();
    expect(row()).toEqual({ kind: 'server', phase: 'checking', text: ADDRESS, queued: true, forRecord: null });
    await advance(0);
    expect(rig.start).toHaveBeenCalledWith({ url: URL_WS });
    expect(row()).toMatchObject({ phase: 'waiting', grant: { kind: 'redirect' } });
  });

  it('Enter during the look queues the sign-in; a server that takes a code only opens none', async () => {
    beginRow();
    setRowText(ADDRESS);
    await advance(ADDRESS_CHECK_PAUSE_MS - 1);
    rig.meta = CODE_ONLY_SERVER;
    submitRow();
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', check: { method: { kind: 'code' } } });
    expect(rig.start).not.toHaveBeenCalled();
  });

  it('an answer that is not a server is asked again by the primary', async () => {
    rig.meta = {};
    await typeAndAnswer();
    expect(row()).toMatchObject({ phase: 'answered', check: { kind: 'other' } });
    rig.meta = PASSWORD_SERVER;
    submitRow();
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', check: { kind: 'server' } });
  });

  it('new text stands the old answer down', async () => {
    await typeAndAnswer();
    setRowText('https://team.openheaders.io/x');
    expect(row()).toEqual({
      kind: 'server',
      phase: 'typing',
      text: 'https://team.openheaders.io/x',
      invalid: false,
    });
  });
});

describe('the sign-in', () => {
  it('lands: the signed-in dial, then the record with its address and credential, enabled', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    const pending: Array<string | null> = [];
    const unsubscribe = subscribeRowInProgress(() => pending.push(getRowInProgress().pendingRecordId));
    await typeAndAnswer();
    expect(getBackends()).toEqual([]);
    await signInAndPoll();
    unsubscribe();

    expect(rig.probe).toHaveBeenCalledWith(URL_WS, expect.objectContaining({ authToken: 'oh_session' }));
    const [record] = getBackends();
    expect(record).toMatchObject({ url: URL_WS, authToken: 'oh_session', enabled: true, label: '' });
    expect(pending).toContain(record.id);
    expect(getRowInProgress()).toEqual({
      row: null,
      pendingRecordId: null,
      landings: [{ backendId: record.id, ...SIGNED_IN }],
    });
    expect(rig.outcomes).toEqual([{ kind: 'landed', landing: { backendId: record.id, ...SIGNED_IN } }]);
    expect(rig.signOut).not.toHaveBeenCalled();
  });

  it('names the person while the workspaces sync', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    const people = new Set<string | null>();
    subscribeRowInProgress(() => {
      const current = row();
      if (current?.kind === 'server' && current.phase === 'syncing') people.add(current.person);
    });
    await typeAndAnswer();
    await signInAndPoll();
    expect([...people]).toEqual([null, 'John Doe']);
  });

  it('keeps polling at the pace the host names, past an answer that did not arrive', async () => {
    rig.poll
      .mockResolvedValueOnce(PENDING)
      .mockResolvedValueOnce({ status: 'offline' })
      .mockResolvedValueOnce(APPROVED);
    await typeAndAnswer();
    await signInAndPoll();
    expect(rig.poll).toHaveBeenCalledTimes(1);
    await advance(1_000);
    expect(rig.poll).toHaveBeenCalledTimes(2);
    await advance(2_000);
    expect(rig.poll).toHaveBeenCalledTimes(3);
    expect(getBackends()).toHaveLength(1);
  });

  it.each([
    ['denied', 'declined'],
    ['abandoned', 'closed'],
    ['expired', 'expired'],
    ['unknown', 'lost'],
  ] as const)(
    'a %s sign-in ends the try as %s, on the answered address, and stores nothing',
    async (status, ending) => {
      rig.poll.mockResolvedValueOnce({ status });
      await typeAndAnswer();
      await signInAndPoll();
      expect(row()).toMatchObject({ phase: 'answered', ending, signedIn: false, check: { kind: 'server' } });
      expect(rig.outcomes).toEqual([{ kind: 'ended', ending }]);
      expect(getBackends()).toEqual([]);
    },
  );

  it('a start the server refuses ends the try with its reason', async () => {
    rig.start.mockResolvedValueOnce({ ok: false, reason: 'too-many-pending' });
    await typeAndAnswer();
    submitRow();
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', ending: 'too-many-pending' });
  });

  it('the next try clears the last ending', async () => {
    rig.poll.mockResolvedValueOnce({ status: 'denied' });
    await typeAndAnswer();
    await signInAndPoll();
    submitRow();
    await advance(0);
    expect(row()).toMatchObject({ phase: 'waiting' });
    expect(rig.start).toHaveBeenCalledTimes(2);
  });

  it('a code grant opens its link, shows the code, and opens the link again when asked', async () => {
    rig.start.mockResolvedValueOnce(DEVICE);
    await typeAndAnswer();
    submitRow();
    await advance(0);
    expect(row()).toMatchObject({ phase: 'waiting', grant: { kind: 'device', code: 'BCDF-GHJK', link: LINK } });
    expect(rig.open).toHaveBeenCalledWith(LINK);
    reopenRowSignInPage();
    expect(rig.open).toHaveBeenCalledTimes(2);
    expect(rig.start).toHaveBeenCalledTimes(1);
    expect(rig.poll).not.toHaveBeenCalled();
    await advance(5_000);
    expect(rig.poll).toHaveBeenCalledTimes(1);
  });

  it('a browser window cannot be reopened: that leg is forgotten and a fresh one started', async () => {
    await typeAndAnswer();
    submitRow();
    await advance(0);
    rig.start.mockResolvedValueOnce({ ...REDIRECT, handle: 'h2' });
    reopenRowSignInPage();
    await advance(0);
    expect(rig.cancel).toHaveBeenCalledWith({ handle: 'h1' });
    expect(rig.start).toHaveBeenCalledTimes(2);
    expect(row()).toMatchObject({ phase: 'waiting' });
  });

  it('Cancel forgets the handle and a late verdict is never read', async () => {
    let answer: (result: ServerSignInPollResult) => void = () => undefined;
    rig.poll.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await typeAndAnswer();
    await signInAndPoll();
    cancelRowSignIn();
    expect(rig.cancel).toHaveBeenCalledWith({ handle: 'h1' });
    expect(row()).toMatchObject({ phase: 'answered', ending: null });
    answer(APPROVED);
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered' });
    expect(getBackends()).toEqual([]);
  });
});

describe('leaving the page mid-wait', () => {
  it('the flow lands with nobody subscribed, and the landing is there on return', async () => {
    rig.poll.mockResolvedValueOnce(PENDING).mockResolvedValueOnce(APPROVED);
    const unsubscribe = subscribeRowInProgress(() => undefined);
    setRowSurfaceMounted(true);
    await typeAndAnswer();
    await signInAndPoll();
    unsubscribe();
    setRowSurfaceMounted(false);
    expect(isRowSurfaceMounted()).toBe(false);
    expect(row()).toMatchObject({ phase: 'waiting' });

    await advance(1_000);
    const [record] = getBackends();
    expect(record.enabled).toBe(true);
    expect(getRowInProgress().landings).toEqual([{ backendId: record.id, ...SIGNED_IN }]);
    dismissRowLanding(record.id);
    expect(getRowInProgress().landings).toEqual([]);
  });
});

describe('what the page knows when a row lands', () => {
  it("the page's own copy of the joined place is read before the row is given to the list", async () => {
    await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-11-29T00:00:00.000Z' });
    // The background records the joined place in storage while the join runs; nothing refreshes the page's copy.
    setRowSurfaceAdopt(async () => {
      const backendId = getRowInProgress().pendingRecordId;
      if (backendId !== null) await getHostStorage()?.set(OH.joinedOrgs, [{ org: ACME, backendId }]);
    });
    const boundAtLanding: Array<string | undefined> = [];
    subscribeRowOutcomes((outcome) => {
      if (outcome.kind === 'landed') boundAtLanding.push(getOrgBackendBindings().get(ACME.id));
    });
    rig.poll.mockResolvedValueOnce(APPROVED);
    await typeAndAnswer();
    await signInAndPoll();

    expect(row()).toBeNull();
    expect(boundAtLanding).toEqual([getBackends()[0].id]);
  });
});

describe('the credential in hand', () => {
  it('a blocked live connection keeps the sign-in: nothing stored, and the primary connects again without one', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    await typeAndAnswer();
    await signInAndPoll();
    expect(row()).toMatchObject({ phase: 'answered', ending: 'blocked', signedIn: true });
    expect(getBackends()).toEqual([]);
    expect(rig.outcomes).toEqual([{ kind: 'ended', ending: 'blocked' }]);

    submitRow();
    await advance(0);
    expect(rig.start).toHaveBeenCalledTimes(1);
    expect(getBackends()).toHaveLength(1);
    expect(row()).toBeNull();
  });

  it("ending the row signs the sign-in's session out on the server", async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'timeout' });
    await typeAndAnswer();
    await signInAndPoll();
    endRow();
    expect(rig.signOut).toHaveBeenCalledWith({ url: URL_WS, token: 'oh_session' });
    expect(row()).toBeNull();
    expect(getBackends()).toEqual([]);
  });

  it('retyping the address with a session in hand signs it out too', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'timeout' });
    await typeAndAnswer();
    await signInAndPoll();
    setRowText('https://other.openheaders.io');
    expect(rig.signOut).toHaveBeenCalledWith({ url: URL_WS, token: 'oh_session' });
  });

  it('a session the server no longer welcomes is dropped, with the reason', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'handshake-rejected', rejectReason: 'auth-required' });
    await typeAndAnswer();
    await signInAndPoll();
    expect(row()).toMatchObject({ phase: 'answered', ending: 'credential-refused', signedIn: false });
  });

  it('a host that cannot store the record says so and keeps nothing', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    refuseWrites = true;
    await typeAndAnswer();
    await signInAndPoll();
    expect(row()).toMatchObject({ phase: 'answered', ending: 'not-stored', signedIn: true });
    expect(getRowInProgress().pendingRecordId).toBeNull();
    expect(getBackends()).toEqual([]);
  });

  it('ending the row while waiting forgets the handle; a row that is syncing cannot be ended', async () => {
    await typeAndAnswer();
    submitRow();
    await advance(0);
    endRow();
    expect(rig.cancel).toHaveBeenCalledWith({ handle: 'h1' });
    expect(row()).toBeNull();
    expect(rig.signOut).not.toHaveBeenCalled();

    let welcome: (result: ProbeConnectionResult) => void = () => undefined;
    rig.probe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    rig.poll.mockResolvedValueOnce(APPROVED);
    await typeAndAnswer();
    await signInAndPoll();
    expect(row()).toMatchObject({ phase: 'syncing' });
    endRow();
    expect(row()).toMatchObject({ phase: 'syncing' });
    welcome(WELCOMED);
    await advance(0);
    expect(getBackends()).toHaveLength(1);
  });
});

describe('a pairing code or a token', () => {
  beforeEach(() => {
    rig.meta = CODE_ONLY_SERVER;
  });

  it('a code is exchanged at the address and connects with the token it mints', async () => {
    await typeAndAnswer();
    await pairRowWithCode('123456');
    await advance(0);
    expect(rig.pair).toHaveBeenCalledWith({ url: URL_WS, code: '123456' });
    expect(getBackends()[0]).toMatchObject({ url: URL_WS, authToken: 'oh_paired', enabled: true });
    expect(row()).toBeNull();
  });

  it('a refused code says why and keeps the row', async () => {
    rig.pair.mockResolvedValueOnce({ ok: false, reason: 'expired' });
    await typeAndAnswer();
    await pairRowWithCode('000000');
    expect(row()).toMatchObject({ phase: 'answered', credentialRefusal: 'expired', pairing: false, signedIn: false });
    expect(getBackends()).toEqual([]);
  });

  it('a pasted token connects; one the server refuses is said under the field, and nothing is signed out', async () => {
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'handshake-rejected', rejectReason: 'auth-required' });
    await typeAndAnswer();
    connectRowWithToken('  oh_wrong  ');
    await advance(0);
    expect(rig.probe).toHaveBeenCalledWith(URL_WS, expect.objectContaining({ authToken: 'oh_wrong' }));
    expect(row()).toMatchObject({ phase: 'answered', credentialRefusal: 'token', ending: null, signedIn: false });

    connectRowWithToken('oh_right');
    await advance(0);
    expect(getBackends()[0]).toMatchObject({ authToken: 'oh_right', enabled: true });
    expect(rig.signOut).not.toHaveBeenCalled();
  });

  it("ending the row with a paired token in hand leaves the server's ledger alone", async () => {
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    await typeAndAnswer();
    await pairRowWithCode('123456');
    await advance(0);
    expect(row()).toMatchObject({ ending: 'blocked', signedIn: true });
    endRow();
    expect(rig.signOut).not.toHaveBeenCalled();
  });
});

describe('a server with no administrator yet', () => {
  beforeEach(() => {
    rig.meta = UNCLAIMED_SERVER;
  });

  it('opens no sign-in, and a token minted on its own machine connects', async () => {
    await typeAndAnswer();
    expect(row()).toMatchObject({ phase: 'answered', check: { kind: 'unclaimed', url: URL_WS }, signedIn: false });
    submitRow();
    await advance(0);
    expect(rig.start).not.toHaveBeenCalled();
    expect(row()).toMatchObject({ phase: 'answered', check: { kind: 'unclaimed' } });

    connectRowWithToken('oh_operator');
    await advance(0);
    expect(rig.probe).toHaveBeenCalledWith(URL_WS, expect.objectContaining({ authToken: 'oh_operator' }));
    expect(getBackends()[0]).toMatchObject({ url: URL_WS, authToken: 'oh_operator', enabled: true });
    expect(row()).toBeNull();
    expect(rig.signOut).not.toHaveBeenCalled();
  });

  it('a code pairs there, and a token it refuses is said under the field', async () => {
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'handshake-rejected', rejectReason: 'auth-required' });
    await typeAndAnswer();
    connectRowWithToken('oh_wrong');
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', credentialRefusal: 'token', ending: null, signedIn: false });
    expect(getBackends()).toEqual([]);

    await pairRowWithCode('123456');
    await advance(0);
    expect(rig.pair).toHaveBeenCalledWith({ url: URL_WS, code: '123456' });
    expect(getBackends()[0]).toMatchObject({ url: URL_WS, authToken: 'oh_paired', enabled: true });
  });

  it('a blocked live connection keeps the token: the primary connects again with it', async () => {
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    await typeAndAnswer();
    connectRowWithToken('oh_operator');
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', ending: 'blocked', signedIn: true });
    expect(getBackends()).toEqual([]);

    submitRow();
    await advance(0);
    expect(rig.probe).toHaveBeenLastCalledWith(URL_WS, expect.objectContaining({ authToken: 'oh_operator' }));
    expect(getBackends()).toHaveLength(1);
    expect(row()).toBeNull();
  });

  it('retyping the address forgets a token in hand', async () => {
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    await typeAndAnswer();
    connectRowWithToken('oh_operator');
    await advance(0);
    expect(row()).toMatchObject({ signedIn: true });

    rig.answering = ['wss://other.openheaders.io'];
    setRowText('https://other.openheaders.io');
    await advance(ADDRESS_CHECK_PAUSE_MS);
    expect(row()).toMatchObject({ phase: 'answered', check: { kind: 'unclaimed' }, signedIn: false });
    submitRow();
    await advance(0);
    expect(rig.probe).toHaveBeenCalledTimes(1);
  });
});

describe("the desktop app's row", () => {
  const FALLBACK = { kind: 'desktop-app', phase: 'fallback', forRecord: null, pairing: false } as const;

  afterEach(() => {
    setSetting('backend.requireNmIdentity', false);
  });

  it('opens with the hand-off out, stores nothing, and is the one row in progress', () => {
    rig.handOff.mockReturnValueOnce(new Promise(() => undefined));
    expect(beginDesktopRow()).toBe(true);
    expect(row()).toEqual({ kind: 'desktop-app', phase: 'hand-off', forRecord: null });
    expect(rig.handOff).toHaveBeenCalledWith({ url: DESKTOP_WS });
    expect(beginDesktopRow()).toBe(false);
    expect(beginRow()).toBe(false);
    setRowText('team.openheaders.io');
    expect(row()).toEqual({ kind: 'desktop-app', phase: 'hand-off', forRecord: null });
    expect(getBackends()).toEqual([]);
  });

  it('a granted hand-off lands: nothing stored before the welcome, then the record, enabled, with no person', async () => {
    let welcome: (result: ProbeConnectionResult) => void = () => undefined;
    rig.probe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    beginDesktopRow();
    await advance(0);
    expect(row()).toEqual({ kind: 'desktop-app', phase: 'syncing', forRecord: null });
    expect(rig.probe).toHaveBeenCalledWith(DESKTOP_WS, expect.objectContaining({ authToken: 'nm_session' }));
    expect(getBackends()).toEqual([]);

    welcome(WELCOMED);
    await advance(0);
    const [record] = getBackends();
    expect(record).toMatchObject({ url: DESKTOP_WS, authToken: 'nm_session', enabled: true, label: '' });
    const landing = { backendId: record.id, person: null, joined: true, made: 'new', ownSession: false };
    expect(getRowInProgress()).toEqual({ row: null, pendingRecordId: null, landings: [landing] });
    expect(rig.outcomes).toEqual([{ kind: 'landed', landing }]);
  });

  it.each(['refused', 'unreachable', 'unavailable'] as const)(
    'a hand-off that is %s rests on the fallback, says so, and dials nothing',
    async (reason) => {
      rig.handOff.mockResolvedValueOnce({ ok: false, reason });
      beginDesktopRow();
      await advance(0);
      expect(row()).toEqual({ ...FALLBACK, ending: 'desktop-unanswered', credentialRefusal: null });
      expect(rig.outcomes).toEqual([{ kind: 'ended', ending: 'desktop-unanswered' }]);
      expect(rig.probe).not.toHaveBeenCalled();
      expect(getBackends()).toEqual([]);
    },
  );

  it('a host with no hand-off opens on the fallback, with no try to speak of', () => {
    unregisterCapability('nmAutoPair');
    beginDesktopRow();
    expect(row()).toEqual({ ...FALLBACK, ending: null, credentialRefusal: null });
    expect(rig.outcomes).toEqual([]);
  });

  it('the primary sends the hand-off again', async () => {
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'unreachable' });
    beginDesktopRow();
    await advance(0);
    submitRow();
    await advance(0);
    expect(rig.handOff).toHaveBeenCalledTimes(2);
    expect(getBackends()[0]).toMatchObject({ url: DESKTOP_WS, authToken: 'nm_session', enabled: true });
    expect(row()).toBeNull();
  });

  it("a code is exchanged at the desktop app's address; a refused one is said and the row stays", async () => {
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'refused' });
    rig.pair.mockResolvedValueOnce({ ok: false, reason: 'expired' });
    beginDesktopRow();
    await advance(0);
    await pairRowWithCode('000000');
    expect(rig.pair).toHaveBeenCalledWith({ url: DESKTOP_WS, code: '000000' });
    expect(row()).toEqual({ ...FALLBACK, ending: null, credentialRefusal: 'expired' });

    await pairRowWithCode('123456');
    await advance(0);
    expect(getBackends()[0]).toMatchObject({ url: DESKTOP_WS, authToken: 'oh_paired', enabled: true });
    expect(row()).toBeNull();
  });

  it('a code that finds nobody at the port reads as the desktop app not answering', async () => {
    unregisterCapability('nmAutoPair');
    rig.pair.mockResolvedValueOnce({ ok: false, reason: 'unreachable' });
    beginDesktopRow();
    await pairRowWithCode('123456');
    expect(row()).toEqual({ ...FALLBACK, ending: 'desktop-unanswered', credentialRefusal: null });
  });

  it('a pasted token connects; one the desktop app refuses is said under the field', async () => {
    unregisterCapability('nmAutoPair');
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'handshake-rejected', rejectReason: 'auth-required' });
    beginDesktopRow();
    connectRowWithToken('oh_wrong');
    await advance(0);
    expect(row()).toEqual({ ...FALLBACK, ending: null, credentialRefusal: 'token' });

    connectRowWithToken('oh_right');
    await advance(0);
    expect(getBackends()[0]).toMatchObject({ url: DESKTOP_WS, authToken: 'oh_right', enabled: true });
  });

  it('a dial that is not welcomed keeps no credential: the fallback, and the hand-off mints another', async () => {
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    beginDesktopRow();
    await advance(0);
    expect(row()).toEqual({ ...FALLBACK, ending: 'desktop-unanswered', credentialRefusal: null });
    expect(getBackends()).toEqual([]);

    rig.handOff.mockResolvedValueOnce({ ok: true, token: 'nm_second', browser: 'chrome' });
    submitRow();
    await advance(0);
    expect(getBackends()[0]).toMatchObject({ authToken: 'nm_second', enabled: true });
  });

  it('"Require verified pairing" leaves the hand-off as the one way in', async () => {
    setSetting('backend.requireNmIdentity', true);
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'refused' });
    beginDesktopRow();
    await advance(0);
    await pairRowWithCode('123456');
    connectRowWithToken('oh_token');
    await advance(0);
    expect(rig.pair).not.toHaveBeenCalled();
    expect(rig.probe).not.toHaveBeenCalled();
    expect(row()).toEqual({ ...FALLBACK, ending: 'desktop-unanswered', credentialRefusal: null });
  });

  it('ending the row signs nobody out and a late grant is never read; a row that is syncing cannot be ended', async () => {
    let grant: (result: NmAutoPairResult) => void = () => undefined;
    rig.handOff.mockReturnValueOnce(new Promise((resolve) => (grant = resolve)));
    beginDesktopRow();
    endRow();
    expect(row()).toBeNull();
    grant(GRANTED);
    await advance(0);
    expect(row()).toBeNull();
    expect(rig.probe).not.toHaveBeenCalled();
    expect(rig.signOut).not.toHaveBeenCalled();

    let welcome: (result: ProbeConnectionResult) => void = () => undefined;
    rig.probe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    beginDesktopRow();
    await advance(0);
    endRow();
    expect(row()).toEqual({ kind: 'desktop-app', phase: 'syncing', forRecord: null });
    welcome(WELCOMED);
    await advance(0);
    expect(getBackends()).toHaveLength(1);
  });
});

describe('repairing a listed connection', () => {
  const SILENT: Record<string, ServerMetaRead> = { '/auth/setup/meta': { answer: 'none' } };
  let restoreBridge: () => void = () => undefined;

  /** A listed connection its place no longer takes the credential of: enabled, joined before, the old token stored. */
  async function expired(url = URL_WS): Promise<BackendConnection> {
    const created = await createBackend({ url, authToken: 'oh_old' });
    await updateBackend(created.id, { enabled: true });
    await recordJoinedOrg(ACME, created.id);
    return created;
  }

  /** A bridge whose per-backend slots this pin turns green. */
  function installSlots(): (backendId: string) => void {
    const previous = getHostBridge();
    const listeners = new Set<(payload: BackendSyncStatusSnapshot) => void>();
    const bridge: HostBridge = {
      call: () => Promise.reject(new Error('not implemented')),
      broadcast: () => {},
      subscribe: (type, handler) => {
        const fn = handler as (payload: BackendSyncStatusSnapshot) => void;
        if (type === 'backendSyncStatusUpdated') listeners.add(fn);
        return () => listeners.delete(fn);
      },
      presence: () => () => {},
    };
    setHostBridge(bridge);
    restoreBridge = () => {
      if (previous) setHostBridge(previous);
    };
    return (backendId) => {
      for (const fn of [...listeners]) fn({ [backendId]: { state: 'green', message: 'Synced' } });
    };
  }

  /** The repair through its sign-in: the address answered, the page opened, the poll that the queue answers. */
  async function repairAndPoll(backendId: string): Promise<void> {
    beginRepair(backendId);
    await advance(0);
    await advance(1_000);
  }

  beforeEach(async () => {
    await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-11-29T00:00:00.000Z' });
  });

  afterEach(() => {
    restoreBridge();
    restoreBridge = () => undefined;
    setSetting('backend.requireNmIdentity', false);
  });

  it("asks the record's own address at once and opens the sign-in when it answers — the one row in progress, with no field", async () => {
    const record = await expired();
    expect(beginRepair(record.id)).toBe(true);
    expect(row()).toEqual({ kind: 'server', phase: 'checking', text: URL_WS, queued: true, forRecord: record.id });
    expect(beginRepair(record.id)).toBe(false);
    expect(beginRow()).toBe(false);
    expect(beginDesktopRow()).toBe(false);

    await advance(0);
    expect(rig.start).toHaveBeenCalledWith({ url: URL_WS });
    expect(row()).toMatchObject({ phase: 'waiting', forRecord: record.id, check: { kind: 'server', url: URL_WS } });
    setRowText('https://other.openheaders.io');
    expect(row()).toMatchObject({ phase: 'waiting', forRecord: record.id });
  });

  it('refuses a record the list no longer holds', () => {
    expect(beginRepair('gone')).toBe(false);
    expect(row()).toBeNull();
  });

  it('lands by replacing the credential: the record untouched before the welcome, no second record, never off the list', async () => {
    const record = await expired();
    let welcome: (result: ProbeConnectionResult) => void = () => undefined;
    rig.probe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    rig.poll.mockResolvedValueOnce(APPROVED);
    const pending = new Set<string | null>();
    subscribeRowInProgress(() => pending.add(getRowInProgress().pendingRecordId));

    await repairAndPoll(record.id);
    expect(row()).toMatchObject({ phase: 'syncing', forRecord: record.id, person: null });
    expect(rig.probe).toHaveBeenCalledWith(URL_WS, expect.objectContaining({ authToken: 'oh_session' }));
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'oh_old' }]);

    welcome(WELCOMED);
    await advance(0);
    expect(getBackends()).toMatchObject([{ id: record.id, url: URL_WS, authToken: 'oh_session', enabled: true }]);
    expect(row()).toMatchObject({ phase: 'syncing', person: 'John Doe' });

    await advance(REPAIR_SETTLE_MS);
    const landing = { backendId: record.id, person: 'John Doe', joined: true, made: 'repaired', ownSession: true };
    expect(getRowInProgress()).toEqual({ row: null, pendingRecordId: null, landings: [landing] });
    expect(rig.outcomes).toEqual([{ kind: 'landed', landing }]);
    expect([...pending]).toEqual([null]);
    expect(rig.signOut).not.toHaveBeenCalled();
  });

  it("the wire's green ends the wait", async () => {
    const turnGreen = installSlots();
    const record = await expired();
    rig.poll.mockResolvedValueOnce(APPROVED);
    await repairAndPoll(record.id);
    expect(row()).toMatchObject({ phase: 'syncing' });

    turnGreen(record.id);
    await advance(300);
    expect(row()).toBeNull();
    expect(getRowInProgress().landings).toHaveLength(1);
  });

  it.each([
    ['denied', 'declined'],
    ['abandoned', 'closed'],
    ['expired', 'expired'],
    ['unknown', 'lost'],
  ] as const)('a %s sign-in rests on the row as %s, and the record is as it was', async (status, ending) => {
    const record = await expired();
    rig.poll.mockResolvedValueOnce({ status });
    await repairAndPoll(record.id);
    expect(row()).toMatchObject({ phase: 'answered', forRecord: record.id, ending, signedIn: false });
    expect(rig.outcomes).toEqual([{ kind: 'ended', ending }]);
    expect(getBackends()).toMatchObject([{ authToken: 'oh_old', enabled: true }]);
  });

  it('a blocked live connection keeps the new sign-in and the old credential; the primary connects again', async () => {
    const record = await expired();
    rig.poll.mockResolvedValueOnce(APPROVED);
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    await repairAndPoll(record.id);
    expect(row()).toMatchObject({ phase: 'answered', forRecord: record.id, ending: 'blocked', signedIn: true });
    expect(getBackends()[0]).toMatchObject({ authToken: 'oh_old' });

    submitRow();
    await advance(0);
    expect(rig.start).toHaveBeenCalledTimes(1);
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'oh_session' }]);
  });

  it("ending the row signs out the session its own sign-in minted, and leaves the record's credential", async () => {
    const record = await expired();
    rig.poll.mockResolvedValueOnce(APPROVED);
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'timeout' });
    await repairAndPoll(record.id);
    endRow();
    expect(rig.signOut).toHaveBeenCalledTimes(1);
    expect(rig.signOut).toHaveBeenCalledWith({ url: URL_WS, token: 'oh_session' });
    expect(row()).toBeNull();
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'oh_old', enabled: true }]);
  });

  it('a server that takes a code only rests on the code, and a code replaces the credential', async () => {
    const record = await expired();
    rig.meta = CODE_ONLY_SERVER;
    beginRepair(record.id);
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', forRecord: record.id, check: { method: { kind: 'code' } } });
    expect(rig.start).not.toHaveBeenCalled();

    await pairRowWithCode('123456');
    await advance(REPAIR_SETTLE_MS);
    expect(rig.pair).toHaveBeenCalledWith({ url: URL_WS, code: '123456' });
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'oh_paired' }]);
    expect(getRowInProgress().landings).toMatchObject([{ made: 'repaired', ownSession: false }]);
  });

  it('an address that no longer answers rests on its answer; asked again, the sign-in opens when it answers', async () => {
    const record = await expired();
    rig.meta = SILENT;
    beginRepair(record.id);
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', forRecord: record.id, check: { kind: 'silent' }, ending: null });
    expect(rig.start).not.toHaveBeenCalled();

    rig.meta = PASSWORD_SERVER;
    submitRow();
    await advance(0);
    expect(rig.start).toHaveBeenCalledWith({ url: URL_WS });
    expect(row()).toMatchObject({ phase: 'waiting', forRecord: record.id });
  });

  it('a record removed meanwhile ends the try as not stored, and nothing is created in its place', async () => {
    const record = await expired();
    let welcome: (result: ProbeConnectionResult) => void = () => undefined;
    rig.probe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    rig.poll.mockResolvedValueOnce(APPROVED);
    await repairAndPoll(record.id);
    await removeBackend(record.id);
    welcome(WELCOMED);
    await advance(0);
    expect(row()).toMatchObject({ phase: 'answered', ending: 'not-stored', signedIn: true });
    expect(getBackends()).toEqual([]);
  });

  it("the desktop app's sends the hand-off, and what it grants replaces the credential", async () => {
    const record = await expired(DESKTOP_WS);
    rig.handOff.mockReturnValueOnce(new Promise(() => undefined));
    expect(beginRepair(record.id)).toBe(true);
    expect(row()).toEqual({ kind: 'desktop-app', phase: 'hand-off', forRecord: record.id });
    expect(rig.handOff).toHaveBeenCalledWith({ url: DESKTOP_WS });
    endRow();

    beginRepair(record.id);
    await advance(0);
    expect(row()).toEqual({ kind: 'desktop-app', phase: 'syncing', forRecord: record.id });
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'nm_session' }]);
    await advance(REPAIR_SETTLE_MS);
    const landing = { backendId: record.id, person: null, joined: true, made: 'repaired', ownSession: false };
    expect(getRowInProgress()).toEqual({ row: null, pendingRecordId: null, landings: [landing] });
    expect(rig.start).not.toHaveBeenCalled();
  });

  it('a desktop app that does not answer rests on its fallback with the record as it was; the primary tries again', async () => {
    const record = await expired(DESKTOP_WS);
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'unreachable' });
    beginRepair(record.id);
    await advance(0);
    expect(row()).toEqual({
      kind: 'desktop-app',
      phase: 'fallback',
      forRecord: record.id,
      ending: 'desktop-unanswered',
      pairing: false,
      credentialRefusal: null,
    });
    expect(getBackends()).toMatchObject([{ authToken: 'oh_old' }]);

    submitRow();
    await advance(0);
    expect(rig.handOff).toHaveBeenCalledTimes(2);
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'nm_session' }]);
  });

  it('"Not you?" signs the landed session out once and opens the sign-in again on the row', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    await typeAndAnswer();
    await signInAndPoll();
    const [record] = getBackends();
    expect(getRowInProgress().landings).toMatchObject([{ ownSession: true }]);

    beginRow();
    signOutRowLanding(record.id);
    expect(rig.signOut).not.toHaveBeenCalled();
    endRow();

    signOutRowLanding(record.id);
    expect(rig.signOut).toHaveBeenCalledTimes(1);
    expect(rig.signOut).toHaveBeenCalledWith({ url: URL_WS, token: 'oh_session' });
    expect(getRowInProgress().landings).toEqual([]);
    expect(row()).toMatchObject({ phase: 'checking', forRecord: record.id });
    await advance(0);
    expect(row()).toMatchObject({ phase: 'waiting', forRecord: record.id });
    expect(getBackends()).toMatchObject([{ authToken: 'oh_session' }]);

    signOutRowLanding(record.id);
    expect(rig.signOut).toHaveBeenCalledTimes(1);
  });

  it('"Not you?" is not for a token that was paired or pasted', async () => {
    rig.meta = CODE_ONLY_SERVER;
    await typeAndAnswer();
    await pairRowWithCode('123456');
    await advance(0);
    const [record] = getBackends();
    expect(getRowInProgress().landings).toMatchObject([{ ownSession: false }]);

    signOutRowLanding(record.id);
    expect(rig.signOut).not.toHaveBeenCalled();
    expect(row()).toBeNull();
    expect(getRowInProgress().landings).toHaveLength(1);
  });
});

describe("changing a listed server's address", () => {
  const NEW_ADDRESS = 'https://acme.openheaders.io';
  const NEW_WS = 'wss://acme.openheaders.io';
  const OPENED_BEFORE = '2026-11-29T10:00:00.000Z';
  const NOT_WELCOMED: ProbeConnectionResult = {
    ok: false,
    reason: 'handshake-rejected',
    rejectReason: 'auth-required',
  };

  /** A listed server that is connected: enabled, its wire opened once, joined as Acme. */
  async function connected(url = URL_WS): Promise<BackendConnection> {
    const created = await createBackend({ url, authToken: 'oh_token' });
    await updateBackend(created.id, { enabled: true, lastConnectedAt: OPENED_BEFORE });
    await recordJoinedOrg(ACME, created.id);
    return created;
  }

  /** The row open on `record`, the new address typed, and the pause that asks it — answered. */
  async function changeTo(record: BackendConnection, text = NEW_ADDRESS): Promise<void> {
    beginAddressChange(record.id);
    setRowText(text);
    await advance(ADDRESS_CHECK_PAUSE_MS);
  }

  beforeEach(async () => {
    await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-11-29T00:00:00.000Z' });
    rig.answering = [URL_WS, NEW_WS];
  });

  it('opens on the address the record has, read back as its page, asks nobody, and is the one row in progress', async () => {
    const record = await connected();
    expect(beginAddressChange(record.id)).toBe(true);
    expect(row()).toEqual({
      kind: 'server',
      phase: 'address-typing',
      forRecord: record.id,
      text: ADDRESS,
      invalid: false,
    });
    expect(beginAddressChange(record.id)).toBe(false);
    expect(beginRow()).toBe(false);
    expect(beginRepair(record.id)).toBe(false);

    await advance(ADDRESS_INVALID_PAUSE_MS);
    expect(row()).toMatchObject({ phase: 'address-typing' });
    expect(rig.probe).not.toHaveBeenCalled();
  });

  it('refuses the desktop app, which has no address to change, and a record the list no longer holds', async () => {
    const desktopApp = await createBackend({ url: DESKTOP_WS });
    expect(beginAddressChange(desktopApp.id)).toBe(false);
    expect(beginAddressChange('gone')).toBe(false);
    expect(row()).toBeNull();
  });

  it("the same server is told by one dial with the record's own credential, and nothing is written before Save", async () => {
    const record = await connected();
    await changeTo(record);

    expect(row()).toEqual({
      kind: 'server',
      phase: 'address-answered',
      forRecord: record.id,
      text: NEW_ADDRESS,
      answer: { kind: 'same', url: NEW_WS, insecure: false },
      notStored: false,
    });
    expect(rig.probe).toHaveBeenCalledTimes(1);
    expect(rig.probe).toHaveBeenCalledWith(NEW_WS, expect.objectContaining({ authToken: 'oh_token' }));
    expect(getBackends()).toMatchObject([{ id: record.id, url: URL_WS, lastConnectedAt: OPENED_BEFORE }]);
    expect(rig.start).not.toHaveBeenCalled();
  });

  it('Save writes the address and gives the row back at once; the wire opening again is what lands', async () => {
    const record = await connected();
    await changeTo(record);

    submitRow();
    await advance(0);
    expect(getBackends()).toMatchObject([{ id: record.id, url: NEW_WS, authToken: 'oh_token', enabled: true }]);
    expect(row()).toBeNull();
    expect(getRowInProgress().landings).toEqual([]);
    expect(beginRow()).toBe(true);
    endRow();

    await updateBackend(record.id, { lastConnectedAt: '2026-11-29T10:05:00.000Z' });
    await advance(0);
    const landing = { backendId: record.id, person: null, joined: true, made: 'moved', ownSession: false };
    expect(getRowInProgress().landings).toEqual([landing]);
    expect(rig.outcomes).toEqual([{ kind: 'landed', landing }]);
  });

  it('a wire that does not open again at the new address is never said to be connected there', async () => {
    const record = await connected();
    await changeTo(record);
    submitRow();
    await advance(REPAIR_SETTLE_MS);

    expect(getBackends()).toMatchObject([{ url: NEW_WS }]);
    expect(getRowInProgress().landings).toEqual([]);
    expect(rig.outcomes).toEqual([]);
  });

  it('a record that is off has no wire to wait for: saved, and nothing more said', async () => {
    const record = await connected();
    await updateBackend(record.id, { enabled: false });
    await changeTo(record);
    submitRow();
    await advance(0);
    await updateBackend(record.id, { lastConnectedAt: '2026-11-29T10:05:00.000Z' });
    await advance(REPAIR_SETTLE_MS);

    expect(getBackends()).toMatchObject([{ url: NEW_WS, enabled: false }]);
    expect(getRowInProgress()).toEqual({ row: null, pendingRecordId: null, landings: [] });
  });

  it('a server welcomed as another Org is a different one, and cannot be saved', async () => {
    const record = await connected();
    rig.probe.mockResolvedValueOnce({ ...WELCOMED, orgId: 'org-other', orgName: 'Other' });
    await changeTo(record);

    expect(row()).toMatchObject({ phase: 'address-answered', answer: { kind: 'different', url: NEW_WS } });
    submitRow();
    await advance(0);
    expect(row()).toMatchObject({ phase: 'address-answered' });
    expect(getBackends()).toMatchObject([{ url: URL_WS }]);
  });

  it('a server that names no Org is not taken as the one a record is bound to', async () => {
    const record = await connected();
    rig.probe.mockResolvedValueOnce({ ...WELCOMED, orgId: null, orgName: null });
    await changeTo(record);
    expect(row()).toMatchObject({ answer: { kind: 'different' } });
  });

  it('a record no Org is bound to yet takes the server that welcomed it, unless another record holds that Org', async () => {
    const unbound = await createBackend({ url: 'wss://lab.openheaders.io', authToken: 'oh_lab' });
    rig.probe.mockResolvedValueOnce({ ...WELCOMED, orgId: 'org-lab', orgName: 'Lab' });
    await changeTo(unbound);
    expect(row()).toMatchObject({ answer: { kind: 'same', url: NEW_WS } });
    endRow();

    await connected();
    await changeTo(unbound, 'https://acme.openheaders.io/');
    expect(row()).toMatchObject({ answer: { kind: 'different' } });
  });

  it('a credential the new address refuses is not said as a different server', async () => {
    const record = await connected();
    rig.probe.mockResolvedValueOnce(NOT_WELCOMED);
    await changeTo(record);

    expect(row()).toMatchObject({
      phase: 'address-answered',
      answer: { kind: 'unwelcome', url: NEW_WS, refusal: 'credential-refused' },
    });
    submitRow();
    await advance(0);
    expect(rig.probe).toHaveBeenCalledTimes(1);
    expect(getBackends()).toMatchObject([{ url: URL_WS, authToken: 'oh_token' }]);
  });

  it('a socket that does not open at the new address reads as blocked', async () => {
    const record = await connected();
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'timeout' });
    await changeTo(record);
    expect(row()).toMatchObject({ answer: { kind: 'unwelcome', refusal: 'blocked' } });
  });

  it('the address the record already has is not dialed', async () => {
    const record = await connected();
    await changeTo(record, 'team.openheaders.io');

    expect(row()).toMatchObject({ phase: 'address-answered', answer: { kind: 'current', url: URL_WS } });
    expect(rig.probe).not.toHaveBeenCalled();
    submitRow();
    await advance(0);
    expect(row()).toMatchObject({ phase: 'address-answered' });
  });

  it("an address nothing answers at, or another row's, rests on the check's own answer; Enter asks again", async () => {
    const record = await connected();
    const other = await createBackend({ url: 'wss://staging.openheaders.io' });
    await changeTo(record, 'https://gone.openheaders.io');
    expect(row()).toMatchObject({
      phase: 'address-answered',
      answer: { kind: 'unfound', check: { kind: 'silent', url: 'wss://gone.openheaders.io' } },
    });
    expect(rig.probe).not.toHaveBeenCalled();

    rig.answering = [...rig.answering, 'wss://gone.openheaders.io'];
    submitRow();
    expect(row()).toMatchObject({ phase: 'address-checking' });
    await advance(0);
    expect(row()).toMatchObject({ answer: { kind: 'same', url: 'wss://gone.openheaders.io' } });

    setRowText('https://staging.openheaders.io');
    await advance(ADDRESS_CHECK_PAUSE_MS);
    expect(row()).toMatchObject({ answer: { kind: 'unfound', check: { kind: 'connected', backendId: other.id } } });
  });

  it('text that does not read as an address is said not to, and Enter on it asks nobody', async () => {
    const record = await connected();
    beginAddressChange(record.id);
    setRowText('nope host');
    await advance(ADDRESS_INVALID_PAUSE_MS);
    expect(row()).toEqual({
      kind: 'server',
      phase: 'address-typing',
      forRecord: record.id,
      text: 'nope host',
      invalid: true,
    });
    submitRow();
    expect(row()).toMatchObject({ phase: 'address-typing' });
  });

  it('new text stands the old answer down, and a late welcome is never read', async () => {
    const record = await connected();
    let welcome: (result: ProbeConnectionResult) => void = () => undefined;
    rig.probe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    beginAddressChange(record.id);
    setRowText(NEW_ADDRESS);
    await advance(ADDRESS_CHECK_PAUSE_MS);
    expect(row()).toMatchObject({ phase: 'address-checking' });

    setRowText('https://acme.openhead');
    welcome(WELCOMED);
    await advance(0);
    expect(row()).toEqual({
      kind: 'server',
      phase: 'address-typing',
      forRecord: record.id,
      text: 'https://acme.openhead',
      invalid: false,
    });
  });

  it('ending the row leaves the record, its credential and its wire as they were', async () => {
    const record = await connected();
    await changeTo(record);
    endRow();

    expect(row()).toBeNull();
    expect(getBackends()).toMatchObject([
      { id: record.id, url: URL_WS, authToken: 'oh_token', enabled: true, lastConnectedAt: OPENED_BEFORE },
    ]);
    expect(rig.signOut).not.toHaveBeenCalled();
    expect(rig.outcomes).toEqual([]);
  });

  it('a host that will not store the address says so, and the row stays to be saved again', async () => {
    const record = await connected();
    await changeTo(record);
    refuseWrites = true;
    submitRow();
    await advance(0);

    expect(row()).toMatchObject({ phase: 'address-answered', answer: { kind: 'same' }, notStored: true });
    expect(rig.outcomes).toEqual([{ kind: 'ended', ending: 'not-stored' }]);
    expect(getBackends()).toMatchObject([{ url: URL_WS }]);

    refuseWrites = false;
    submitRow();
    await advance(0);
    expect(getBackends()).toMatchObject([{ url: NEW_WS }]);
  });
});
