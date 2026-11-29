/**
 * The row in progress — the one connection being made in "Synced with",
 * and the flow that drives it: an address typed, checked, the sign-in
 * started and polled, the credential in hand, the record created and
 * enabled, landed — or any of the ways it ends short of that.
 *
 * It lives here, at module level, and not in the Settings page: Settings
 * closes on Esc and on a click on the dimmed area, and a sign-in the
 * person is finishing in the browser must not be lost to either. The
 * page draws from {@link useRowInProgress} while it is mounted; the flow
 * runs whether it is or not, and {@link subscribeRowOutcomes} tells the
 * workbench shell what happened while nobody was looking.
 *
 * Nothing is stored until the sign-in lands. The address and the
 * credential are held here; the record is created only once the one
 * signed-in dial was welcomed (`backend-enable-gate.ts`), and the list
 * keeps it off screen ({@link RowInProgressSnapshot.pendingRecordId})
 * until its join settled. Ending the row with a sign-in's credential in
 * hand signs that session out on the server.
 *
 * One row at a time: {@link beginRow} refuses while one is open.
 */

import { createBackend, getBackends, removeBackend, updateBackend } from '@openheaders/core/backends';
import { getCapability, type PairWithCodeResult, type ServerSignInStartResult } from '@openheaders/core/capabilities';
import { backendAddressCandidates } from '@openheaders/core/identity';
import { useSyncExternalStore } from 'react';
import {
  type AddressCheck,
  checkBackendAddress,
  type LiveConnectionRefusal,
  liveConnectionRefusal,
} from '../../../shared/backend';
import { getCurrentHost } from '../../../shared/host-vocabulary';
import { probeForEnable, waitForJoin } from './backend-enable-gate';

/** The pause after the last keystroke before the address is asked. */
export const ADDRESS_CHECK_PAUSE_MS = 700;
/** The pause before text that does not read as an address is said to be one. */
export const ADDRESS_INVALID_PAUSE_MS = 900;
/** Fewer characters than this are a name still being typed, not one to ask. */
const MIN_CHECKED_LENGTH = 3;
/** Between polls when the host did not answer one — worth polling past until the flow's own expiry. */
const OFFLINE_POLL_MS = 2_000;
const MIN_POLL_MS = 500;
const MAX_POLL_MS = 5_000;

export type ServerAddressCheck = Extract<AddressCheck, { kind: 'server' }>;

type StartRefusal = Extract<ServerSignInStartResult, { ok: false }>['reason'];

/**
 * How a try ended short of a connection: the browser leg (`declined`,
 * `closed`, `expired`, `lost`), the start being refused, the signed-in
 * dial not being welcomed, or this host refusing to store the record.
 */
export type RowEnding =
  | 'declined'
  | 'closed'
  | 'expired'
  | 'lost'
  | StartRefusal
  | LiveConnectionRefusal
  | 'not-stored';

/** What the person is shown while the host runs the grant: a browser window says it all, a code comes with its link. */
export type RowGrant =
  | { readonly kind: 'redirect' }
  | { readonly kind: 'device'; readonly code: string; readonly link: string };

/** Why a pairing code or a pasted token did not bring this device in. */
export type CredentialRefusal = Extract<PairWithCodeResult, { ok: false }>['reason'] | 'token';

export type RowInProgress =
  | { readonly phase: 'typing'; readonly text: string; readonly invalid: boolean }
  /** `queued`: Enter was pressed — the sign-in opens when the address answers. */
  | { readonly phase: 'checking'; readonly text: string; readonly queued: boolean }
  | {
      readonly phase: 'answered';
      readonly text: string;
      readonly check: AddressCheck;
      readonly ending: RowEnding | null;
      /** A credential is in hand; only the connection is left to make. */
      readonly signedIn: boolean;
      readonly pairing: boolean;
      readonly credentialRefusal: CredentialRefusal | null;
    }
  | { readonly phase: 'starting'; readonly text: string; readonly check: ServerAddressCheck }
  | {
      readonly phase: 'waiting';
      readonly text: string;
      readonly check: ServerAddressCheck;
      readonly grant: RowGrant;
    }
  /** `person` once the signed-in dial was welcomed and named one. */
  | {
      readonly phase: 'syncing';
      readonly text: string;
      readonly check: ServerAddressCheck;
      readonly person: string | null;
    };

/** A row that landed — what its strip says until dismissed. */
export interface RowLanding {
  readonly backendId: string;
  /** The person the credential acts as; null for a machine's token. */
  readonly person: string | null;
  /** False when the server's WELCOME was refused — the row's own notice says why. */
  readonly joined: boolean;
}

export interface RowInProgressSnapshot {
  readonly row: RowInProgress | null;
  /** The record of a row that is landing — the list keeps it off screen until it has. */
  readonly pendingRecordId: string | null;
  readonly landings: readonly RowLanding[];
}

export type RowOutcome =
  | { readonly kind: 'landed'; readonly landing: RowLanding }
  | { readonly kind: 'ended'; readonly ending: RowEnding };

let snapshot: RowInProgressSnapshot = { row: null, pendingRecordId: null, landings: [] };
const listeners = new Set<() => void>();
const outcomeListeners = new Set<(outcome: RowOutcome) => void>();

/** Bumped by every step that supersedes what is in flight — a late answer checks it and stands down. */
let step = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let credential: { readonly token: string; readonly origin: 'sign-in' | 'pairing' | 'pasted' } | null = null;
let flight: { readonly handle: string; readonly expiresAt: number } | null = null;
let surfaceMounted = false;
let adoptIntoSurface: (() => Promise<void>) | null = null;

function publish(next: Partial<RowInProgressSnapshot>): void {
  snapshot = { ...snapshot, ...next };
  for (const listener of [...listeners]) listener();
}

function emit(outcome: RowOutcome): void {
  for (const listener of [...outcomeListeners]) listener(outcome);
}

function clearTimer(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

function after(ms: number, run: () => void): void {
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    run();
  }, ms);
}

function signInApi() {
  return getCapability('serverSignIn')?.() ?? null;
}

function answered(
  text: string,
  check: AddressCheck,
  patch: { ending?: RowEnding; refusal?: CredentialRefusal } = {},
): void {
  publish({
    row: {
      phase: 'answered',
      text,
      check,
      ending: patch.ending ?? null,
      signedIn: credential !== null,
      pairing: false,
      credentialRefusal: patch.refusal ?? null,
    },
  });
}

/** A try ended on its own clock — said on the row, and to whoever watches for the page being away. */
function endTry(text: string, check: ServerAddressCheck, ending: RowEnding): void {
  answered(text, check, { ending });
  emit({ kind: 'ended', ending });
}

/** Forget the credential in hand; a session this row's own sign-in minted is signed out on the server. */
function dropCredential(url: string): void {
  const held = credential;
  credential = null;
  if (held?.origin === 'sign-in') void signInApi()?.signOut({ url, token: held.token });
}

function dropFlight(): void {
  const held = flight;
  flight = null;
  if (held) void signInApi()?.cancel({ handle: held.handle });
}

export function getRowInProgress(): RowInProgressSnapshot {
  return snapshot;
}

export function subscribeRowInProgress(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRowInProgress(): RowInProgressSnapshot {
  return useSyncExternalStore(subscribeRowInProgress, getRowInProgress, getRowInProgress);
}

/** What happened to a row on its own — it landed, or a try ended — for whoever speaks while the page is away. */
export function subscribeRowOutcomes(listener: (outcome: RowOutcome) => void): () => void {
  outcomeListeners.add(listener);
  return () => {
    outcomeListeners.delete(listener);
  };
}

/** The page that draws the row says when it is on screen; an outcome is said aloud only while it is not. */
export function setRowSurfaceMounted(mounted: boolean): void {
  surfaceMounted = mounted;
}

export function isRowSurfaceMounted(): boolean {
  return surfaceMounted;
}

/** The workbench surface's re-pin onto the workspace a first join adopts; null where no surface follows one. */
export function setRowSurfaceAdopt(adopt: (() => Promise<void>) | null): void {
  adoptIntoSurface = adopt;
}

/** Open the draft row. False while a row is already in progress. */
export function beginRow(): boolean {
  if (snapshot.row !== null) return false;
  publish({ row: { phase: 'typing', text: '', invalid: false } });
  return true;
}

/** The field changed: whatever was in flight for the old text stands down, and the new text is asked after a pause. */
export function setRowText(text: string): void {
  const row = snapshot.row;
  if (row === null || row.phase === 'syncing') return;
  step += 1;
  dropFlight();
  if (row.phase === 'answered' && row.check.kind === 'server') dropCredential(row.check.url);
  publish({ row: { phase: 'typing', text, invalid: false } });
  const typed = text.trim();
  if (typed === '') {
    clearTimer();
    return;
  }
  const reads = backendAddressCandidates(text).length > 0;
  if (reads && typed.length >= MIN_CHECKED_LENGTH) after(ADDRESS_CHECK_PAUSE_MS, () => void check(false));
  else after(ADDRESS_INVALID_PAUSE_MS, () => publish({ row: { phase: 'typing', text, invalid: !reads } }));
}

async function check(queued: boolean): Promise<void> {
  const row = snapshot.row;
  if (row?.phase !== 'typing' && row?.phase !== 'checking' && row?.phase !== 'answered') return;
  const { text } = row;
  clearTimer();
  const mine = ++step;
  publish({ row: { phase: 'checking', text, queued } });
  const api = signInApi();
  const result = await checkBackendAddress(text, {
    host: getCurrentHost(),
    backends: getBackends(),
    readMeta: api ? (url, path) => api.fetchMeta({ url, path }) : null,
  });
  if (step !== mine) return;
  if (result.kind === 'invalid') {
    publish({ row: { phase: 'typing', text, invalid: true } });
    return;
  }
  const current = snapshot.row;
  const signInQueued = current?.phase === 'checking' && current.queued;
  answered(text, result);
  if (signInQueued && result.kind === 'server' && result.method.kind !== 'code') void startSignIn();
}

/** Ask the address again — "Try again" on an answer that was not a server, and the return to the page. */
export function recheckRow(): void {
  void check(false);
}

/**
 * Enter, and the row's primary button: ask the address now and sign in
 * when it answers; sign in on an address that already answered; or make
 * the connection a credential in hand is waiting for.
 */
export function submitRow(): void {
  const row = snapshot.row;
  if (row === null) return;
  if (row.phase === 'typing') {
    if (backendAddressCandidates(row.text).length > 0) void check(true);
    return;
  }
  if (row.phase === 'checking') {
    publish({ row: { ...row, queued: true } });
    return;
  }
  if (row.phase !== 'answered' || row.pairing) return;
  if (row.check.kind !== 'server') {
    void check(false);
    return;
  }
  if (credential !== null) void land();
  else if (row.check.method.kind !== 'code') void startSignIn();
}

async function startSignIn(): Promise<void> {
  const row = snapshot.row;
  if (row?.phase !== 'answered' || row.check.kind !== 'server') return;
  const { text, check: server } = row;
  const api = signInApi();
  if (api === null) {
    endTry(text, server, 'error');
    return;
  }
  const mine = ++step;
  publish({ row: { phase: 'starting', text, check: server } });
  const started = await api.start({ url: server.url });
  if (step !== mine) {
    if (started.ok) void api.cancel({ handle: started.handle });
    return;
  }
  if (!started.ok) {
    endTry(text, server, started.reason);
    return;
  }
  flight = { handle: started.handle, expiresAt: started.expiresAt };
  if (started.kind === 'device') {
    void getCapability('openExternalUrl')?.(started.verificationUriComplete);
    const grant: RowGrant = { kind: 'device', code: started.userCode, link: started.verificationUriComplete };
    publish({ row: { phase: 'waiting', text, check: server, grant } });
    after(Math.min(started.intervalSeconds * 1_000, MAX_POLL_MS), () => void poll());
    return;
  }
  publish({ row: { phase: 'waiting', text, check: server, grant: { kind: 'redirect' } } });
  after(MIN_POLL_MS, () => void poll());
}

async function poll(): Promise<void> {
  const row = snapshot.row;
  const api = signInApi();
  if (row?.phase !== 'waiting' || flight === null || api === null) return;
  const { text, check: server } = row;
  const { handle, expiresAt } = flight;
  const mine = step;
  const polled = await api.poll({ handle });
  if (step !== mine) return;
  switch (polled.status) {
    case 'approved':
      flight = null;
      credential = { token: polled.secret, origin: 'sign-in' };
      void land();
      return;
    case 'pending':
      after(Math.min(Math.max(polled.retryAfterMs, MIN_POLL_MS), MAX_POLL_MS), () => void poll());
      return;
    case 'offline':
      if (Date.now() <= expiresAt) {
        after(OFFLINE_POLL_MS, () => void poll());
        return;
      }
      flight = null;
      endTry(text, server, 'expired');
      return;
    case 'denied':
      flight = null;
      endTry(text, server, 'declined');
      return;
    case 'abandoned':
      flight = null;
      endTry(text, server, 'closed');
      return;
    case 'expired':
      flight = null;
      endTry(text, server, 'expired');
      return;
    case 'unknown':
      flight = null;
      endTry(text, server, 'lost');
      return;
  }
}

/** The wait's Cancel: the host forgets the handle and the row is back on its answered address. */
export function cancelRowSignIn(): void {
  const row = snapshot.row;
  if (row?.phase !== 'waiting' && row?.phase !== 'starting') return;
  step += 1;
  clearTimer();
  dropFlight();
  answered(row.text, row.check);
}

/**
 * "Open the page again" while waiting. The device grant's link opens as
 * often as asked; a browser window the host opened itself cannot be
 * reopened, so that leg is ended and started afresh.
 */
export function reopenRowSignInPage(): void {
  const row = snapshot.row;
  if (row?.phase !== 'waiting') return;
  if (row.grant.kind === 'device') {
    void getCapability('openExternalUrl')?.(row.grant.link);
    return;
  }
  cancelRowSignIn();
  void startSignIn();
}

/** Exchange an administrator's pairing code for this device's token, and connect with it. */
export async function pairRowWithCode(code: string): Promise<void> {
  const row = snapshot.row;
  const exchange = getCapability('pairWithCode');
  if (row?.phase !== 'answered' || row.check.kind !== 'server' || row.pairing || !exchange) return;
  const { text, check: server } = row;
  const mine = ++step;
  publish({ row: { ...row, pairing: true, credentialRefusal: null, ending: null } });
  const result = await exchange({ url: server.url, code });
  if (step !== mine) return;
  if (!result.ok) {
    answered(text, server, { refusal: result.reason });
    return;
  }
  credential = { token: result.token, origin: 'pairing' };
  void land();
}

/** Connect with a token an administrator handed over. */
export function connectRowWithToken(token: string): void {
  const row = snapshot.row;
  const pasted = token.trim();
  if (row?.phase !== 'answered' || row.check.kind !== 'server' || row.pairing || pasted === '') return;
  credential = { token: pasted, origin: 'pasted' };
  void land();
}

/**
 * The credential is in hand: dial once with it, and only on a welcome
 * create the record, enable it and wait out the join.
 */
async function land(): Promise<void> {
  const row = snapshot.row;
  const held = credential;
  if (held === null || row === null || !('check' in row) || row.check.kind !== 'server') return;
  const { text, check: server } = row;
  clearTimer();
  const mine = ++step;
  publish({ row: { phase: 'syncing', text, check: server, person: null } });
  const probed = await probeForEnable({ url: server.url, authToken: held.token });
  if (step !== mine) return;
  if (!probed.ok) {
    const refusal = liveConnectionRefusal(probed);
    if (refusal === 'credential-refused') {
      credential = null;
      if (held.origin === 'pasted') answered(text, server, { refusal: 'token' });
      else endTry(text, server, refusal);
      return;
    }
    endTry(text, server, refusal);
    return;
  }
  const person = probed.user?.displayName ?? null;
  publish({ row: { phase: 'syncing', text, check: server, person } });
  const created = await createBackend({ url: server.url, authToken: held.token }).catch(() => null);
  if (created === null) {
    endTry(text, server, 'not-stored');
    return;
  }
  publish({ pendingRecordId: created.id });
  const flippedAtMs = Date.now();
  const enabled = await updateBackend(created.id, { enabled: true }).catch(() => null);
  if (enabled === null) {
    await removeBackend(created.id).catch(() => false);
    publish({ pendingRecordId: null });
    endTry(text, server, 'not-stored');
    return;
  }
  const joined = await waitForJoin({ backendId: created.id, flippedAtMs, adopt: adoptIntoSurface });
  credential = null;
  step += 1;
  const landing: RowLanding = { backendId: created.id, person, joined: joined === 'joined' };
  publish({ row: null, pendingRecordId: null, landings: [...snapshot.landings, landing] });
  emit({ kind: 'landed', landing });
}

/**
 * The row's ✕, and Esc in one of its fields. Whatever is in flight is
 * forgotten; a session this row's sign-in minted is signed out. A row
 * whose record is already joining cannot be ended — it lands.
 */
export function endRow(): void {
  const row = snapshot.row;
  if (row === null || row.phase === 'syncing') return;
  step += 1;
  clearTimer();
  dropFlight();
  if ('check' in row && row.check.kind === 'server') dropCredential(row.check.url);
  credential = null;
  publish({ row: null });
}

/** The landed row's strip was dismissed, or its record is gone. */
export function dismissRowLanding(backendId: string): void {
  if (!snapshot.landings.some((landing) => landing.backendId === backendId)) return;
  publish({ landings: snapshot.landings.filter((landing) => landing.backendId !== backendId) });
}

/** Drop everything held here. Test-only. */
export function __resetRowInProgressForTests(): void {
  step += 1;
  clearTimer();
  credential = null;
  flight = null;
  surfaceMounted = false;
  adoptIntoSurface = null;
  snapshot = { row: null, pendingRecordId: null, landings: [] };
  listeners.clear();
  outcomeListeners.clear();
}
