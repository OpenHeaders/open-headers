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
 * The desktop app's row has no address to type: {@link beginDesktopRow}
 * sends the hand-off that has the desktop app verify this browser, and
 * what it grants lands the same way. Where it does not pair, the row
 * rests on its fallback, and the hand-off, a pairing code or a token is
 * tried from there.
 *
 * A listed connection whose credential its place no longer takes is
 * repaired the same way in, on its own row ({@link beginRepair}): a
 * server's stored address is asked and its sign-in opened, the desktop
 * app's hand-off sent. The record keeps its old credential until the new
 * one was welcomed, and then takes it in place — no second record, and
 * ending the row leaves the record as it was.
 *
 * A listed server's address is changed on its own row too
 * ({@link beginAddressChange}), in phases of its own: the new address is
 * typed and asked, and the record keeps its address, and its wire, until
 * that one answered as the same server and was saved.
 *
 * One row at a time: {@link beginRow}, {@link beginDesktopRow},
 * {@link beginRepair} and {@link beginAddressChange} refuse while one is
 * open.
 */

import { createBackend, getBackend, getBackends, removeBackend, updateBackend } from '@openheaders/core/backends';
import { getCapability, type PairWithCodeResult, type ServerSignInStartResult } from '@openheaders/core/capabilities';
import {
  backendAddressCandidates,
  getOrgBackendBindings,
  parseBackendAddress,
  providingBackendKind,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import { WS_SERVER_URL } from '@openheaders/core/protocol';
import type { BackendConnection } from '@openheaders/core/types';
import { useSyncExternalStore } from 'react';
import {
  type AddressCheck,
  backendAddressText,
  checkBackendAddress,
  type LiveConnectionRefusal,
  liveConnectionRefusal,
} from '../../../shared/backend';
import { getCurrentHost, viewerHostKind } from '../../../shared/host-vocabulary';
import { nmIdentityRequiredFor } from '../schema/backend';
import { isRejoin, probeForEnable, waitForJoin, waitForRedial } from './backend-enable-gate';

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
/**
 * How long a repaired row waits for its wire to come back with the new
 * credential. Past it the listed row is given back and says its own state.
 */
export const REPAIR_SETTLE_MS = 8_000;

export type ServerAddressCheck = Extract<AddressCheck, { kind: 'server' }>;

/**
 * An OpenHeaders Server a credential can be taken to: one a person signs
 * in to, or one with no administrator yet. Nobody signs in on that one's
 * page, and a token minted on its own machine, or a pairing code, still
 * connects to it.
 */
export type JoinableAddressCheck = Extract<AddressCheck, { kind: 'server' | 'unclaimed' }>;

export function isJoinableCheck(check: AddressCheck): check is JoinableAddressCheck {
  return check.kind === 'server' || check.kind === 'unclaimed';
}

type StartRefusal = Extract<ServerSignInStartResult, { ok: false }>['reason'];

/**
 * How a try ended short of a connection: the browser leg (`declined`,
 * `closed`, `expired`, `lost`), the start being refused, the signed-in
 * dial not being welcomed, this host refusing to store the record, or
 * the desktop app not answering this browser or not verifying it.
 */
export type RowEnding =
  | 'declined'
  | 'closed'
  | 'expired'
  | 'lost'
  | StartRefusal
  | LiveConnectionRefusal
  | 'not-stored'
  | 'desktop-unanswered';

/** What the person is shown while the host runs the grant: a browser window says it all, a code comes with its link. */
export type RowGrant =
  | { readonly kind: 'redirect' }
  | { readonly kind: 'device'; readonly code: string; readonly link: string };

/** Why a pairing code or a pasted token did not bring this device in. */
export type CredentialRefusal = Extract<PairWithCodeResult, { ok: false }>['reason'] | 'token';

/**
 * The listed record a row repairs: its credential is replaced when the
 * row lands. Null on a row that makes a new connection.
 */
interface ForRecord {
  readonly forRecord: string | null;
}

/**
 * A server's row: an address typed and asked, then a sign-in there. A
 * row that repairs a listed record starts on `checking` with the
 * record's own address and never holds `typing` — that phase carries no
 * record, so no field is drawn over a listed row.
 */
export type ServerRowInProgress =
  | { readonly kind: 'server'; readonly phase: 'typing'; readonly text: string; readonly invalid: boolean }
  /** `queued`: Enter was pressed — the sign-in opens when the address answers. */
  | ({
      readonly kind: 'server';
      readonly phase: 'checking';
      readonly text: string;
      readonly queued: boolean;
    } & ForRecord)
  | ({
      readonly kind: 'server';
      readonly phase: 'answered';
      readonly text: string;
      readonly check: AddressCheck;
      readonly ending: RowEnding | null;
      /** A credential is in hand; only the connection is left to make. */
      readonly signedIn: boolean;
      readonly pairing: boolean;
      readonly credentialRefusal: CredentialRefusal | null;
    } & ForRecord)
  | ({
      readonly kind: 'server';
      readonly phase: 'starting';
      readonly text: string;
      readonly check: ServerAddressCheck;
    } & ForRecord)
  | ({
      readonly kind: 'server';
      readonly phase: 'waiting';
      readonly text: string;
      readonly check: ServerAddressCheck;
      readonly grant: RowGrant;
    } & ForRecord)
  /** `person` once the signed-in dial was welcomed and named one. */
  | ({
      readonly kind: 'server';
      readonly phase: 'syncing';
      readonly text: string;
      readonly check: JoinableAddressCheck;
      readonly person: string | null;
    } & ForRecord);

/**
 * The desktop app's row. Its address is known, so no phase of it holds
 * text or a check: the hand-off is out, or the row rests on `fallback`
 * with the code or the token as the other ways in, or it is landing.
 */
export type DesktopAppRowInProgress =
  | ({ readonly kind: 'desktop-app'; readonly phase: 'hand-off' } & ForRecord)
  | ({
      readonly kind: 'desktop-app';
      readonly phase: 'fallback';
      /** How the last try ended; null where none was made — a host with no hand-off opens here. */
      readonly ending: RowEnding | null;
      readonly pairing: boolean;
      readonly credentialRefusal: CredentialRefusal | null;
    } & ForRecord)
  | ({ readonly kind: 'desktop-app'; readonly phase: 'syncing' } & ForRecord);

/** What the address check answers that is no server to move a connection to. */
export type UnfoundAddressCheck = Exclude<AddressCheck, { kind: 'server' | 'invalid' }>;

/** What a new address answered for the listed server it would move. `same` alone can be saved. */
export type AddressChangeAnswer =
  /** The record's own server answers there. `insecure` is plain http to a public name. */
  | { readonly kind: 'same'; readonly url: string; readonly insecure: boolean }
  /** The address the record already has, and a server answers there. */
  | { readonly kind: 'current'; readonly url: string }
  /** A server welcomed the record's credential, and it is another one. */
  | { readonly kind: 'different'; readonly url: string }
  /** A server answers, and the dial with the record's credential was not welcomed. */
  | { readonly kind: 'unwelcome'; readonly url: string; readonly refusal: LiveConnectionRefusal }
  | { readonly kind: 'unfound'; readonly check: UnfoundAddressCheck };

interface AddressChange {
  readonly kind: 'server';
  /** The listed record whose address is being changed. */
  readonly forRecord: string;
  readonly text: string;
}

/**
 * A listed server's address being changed. These phases are the only
 * ones that type over a listed record, and none of them signs in: the
 * record's own credential is what tells its server at the new address.
 */
export type AddressChangeRowInProgress =
  | ({ readonly phase: 'address-typing'; readonly invalid: boolean } & AddressChange)
  | ({ readonly phase: 'address-checking' } & AddressChange)
  | ({
      readonly phase: 'address-answered';
      readonly answer: AddressChangeAnswer;
      /** This host would not store the new address. */
      readonly notStored: boolean;
    } & AddressChange)
  | ({ readonly phase: 'address-saving'; readonly url: string } & AddressChange);

export type RowInProgress = ServerRowInProgress | DesktopAppRowInProgress | AddressChangeRowInProgress;

/** A row between tries: the phase a code or a token is entered on. */
type RestingRow = Extract<RowInProgress, { phase: 'answered' | 'fallback' }>;

/** Where a row connects once that is settled: the server its address answered as, or the desktop app. */
type RowPlace =
  | ({ readonly kind: 'server'; readonly text: string; readonly check: JoinableAddressCheck } & ForRecord)
  | ({ readonly kind: 'desktop-app' } & ForRecord);

/** A row that landed — what its strip says until dismissed. */
export interface RowLanding {
  readonly backendId: string;
  /** The person the credential acts as; null for a machine's token. */
  readonly person: string | null;
  /** False when the server's WELCOME was refused — the row's own notice says why. */
  readonly joined: boolean;
  /**
   * How the row was made: a connection that is new, a listed one signed
   * in to again, or a listed one moved to a new address. Only a new one
   * says what joining brought.
   */
  readonly made: 'new' | 'repaired' | 'moved';
  /** The credential is a session this row's own sign-in minted — the one kind "Not you?" may sign out. */
  readonly ownSession: boolean;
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
let credential: { readonly token: string; readonly origin: 'sign-in' | 'hand-off' | 'pairing' | 'pasted' } | null =
  null;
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
  forRecord: string | null,
  patch: { ending?: RowEnding; refusal?: CredentialRefusal } = {},
): void {
  publish({
    row: {
      kind: 'server',
      phase: 'answered',
      text,
      check,
      forRecord,
      ending: patch.ending ?? null,
      signedIn: credential !== null,
      pairing: false,
      credentialRefusal: patch.refusal ?? null,
    },
  });
}

/** The listed record `row` belongs to — repaired, or given a new address; null for a row that makes a new connection. */
export function listedRecord(row: RowInProgress | null): string | null {
  return row !== null && 'forRecord' in row ? row.forRecord : null;
}

export function isAddressChange(row: RowInProgress): row is AddressChangeRowInProgress {
  return (
    row.phase === 'address-typing' ||
    row.phase === 'address-checking' ||
    row.phase === 'address-answered' ||
    row.phase === 'address-saving'
  );
}

function rowPlace(row: RowInProgress | null): RowPlace | null {
  if (row === null) return null;
  if (row.kind === 'desktop-app') return { kind: 'desktop-app', forRecord: row.forRecord };
  return 'check' in row && isJoinableCheck(row.check)
    ? { kind: 'server', text: row.text, check: row.check, forRecord: row.forRecord }
    : null;
}

function placeUrl(place: RowPlace): string {
  return place.kind === 'server' ? place.check.url : WS_SERVER_URL;
}

/**
 * The row back where a try is made from, with how the last one went: a
 * server's on its answered address, the desktop app's on its fallback.
 * The desktop app's row keeps no credential past a try — the hand-off
 * mints a fresh one.
 */
function rest(place: RowPlace, patch: { ending?: RowEnding; refusal?: CredentialRefusal } = {}): void {
  if (place.kind === 'server') {
    answered(place.text, place.check, place.forRecord, patch);
    return;
  }
  credential = null;
  publish({
    row: {
      kind: 'desktop-app',
      phase: 'fallback',
      forRecord: place.forRecord,
      ending: patch.ending ?? null,
      pairing: false,
      credentialRefusal: patch.refusal ?? null,
    },
  });
}

/** A try ended on its own clock — said on the row, and to whoever watches for the page being away. */
function endTry(place: RowPlace, ending: RowEnding): void {
  rest(place, { ending });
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
  publish({ row: { kind: 'server', phase: 'typing', text: '', invalid: false } });
  return true;
}

/** Open the desktop app's row; the hand-off goes out at once. False while a row is already in progress. */
export function beginDesktopRow(): boolean {
  if (snapshot.row !== null) return false;
  void handOff(null);
  return true;
}

/**
 * Repair a listed connection on its own row, the same way in as the
 * first time: a server's stored address is asked at once and its sign-in
 * opens when it answers; the desktop app's hand-off goes out. False
 * while a row is already in progress, or when the list no longer holds
 * the record.
 */
export function beginRepair(backendId: string): boolean {
  if (snapshot.row !== null) return false;
  const record = getBackend(backendId);
  if (record === null) return false;
  if (providingBackendKind(viewerHostKind(getCurrentHost()), record.url) === 'desktop-app') {
    void handOff(backendId);
    return true;
  }
  publish({ row: { kind: 'server', phase: 'checking', text: record.url, queued: true, forRecord: backendId } });
  void check(true);
  return true;
}

/**
 * Have the desktop app verify this browser and pair it. Where it does
 * not — or this host has no hand-off at all — the row rests on its
 * fallback.
 */
async function handOff(forRecord: string | null): Promise<void> {
  const place: RowPlace = { kind: 'desktop-app', forRecord };
  const autoPair = getCapability('nmAutoPair');
  if (!autoPair) {
    rest(place);
    return;
  }
  const mine = ++step;
  publish({ row: { kind: 'desktop-app', phase: 'hand-off', forRecord } });
  const result = await autoPair({ url: WS_SERVER_URL });
  if (step !== mine) return;
  if (!result.ok) {
    endTry(place, 'desktop-unanswered');
    return;
  }
  credential = { token: result.token, origin: 'hand-off' };
  void land();
}

/**
 * Change a listed server's address on its own row. The field opens on
 * the address the record has, and nothing is asked until it is typed in.
 * False while a row is already in progress, when the list no longer
 * holds the record, or for the desktop app, which has no address to
 * change.
 */
export function beginAddressChange(backendId: string): boolean {
  if (snapshot.row !== null) return false;
  const record = getBackend(backendId);
  if (record === null) return false;
  if (providingBackendKind(viewerHostKind(getCurrentHost()), record.url) !== 'server') return false;
  const text = backendAddressText('server', record.url);
  publish({ row: { kind: 'server', phase: 'address-typing', forRecord: backendId, text, invalid: false } });
  return true;
}

/** After a pause in the typing: text that reads as an address is asked, and text that does not is said not to. */
function afterTypingPause(text: string, ask: () => void, settle: (invalid: boolean) => void): void {
  const typed = text.trim();
  if (typed === '') {
    clearTimer();
    return;
  }
  const reads = backendAddressCandidates(text).length > 0;
  if (reads && typed.length >= MIN_CHECKED_LENGTH) after(ADDRESS_CHECK_PAUSE_MS, ask);
  else after(ADDRESS_INVALID_PAUSE_MS, () => settle(!reads));
}

/**
 * The field changed: whatever was in flight for the old text stands down,
 * and the new text is asked after a pause. A row that repairs a listed
 * record has no field: its address is the record's.
 */
export function setRowText(text: string): void {
  const row = snapshot.row;
  if (row?.kind !== 'server') return;
  if (isAddressChange(row)) {
    if (row.phase === 'address-saving') return;
    const { forRecord } = row;
    const typing = (invalid: boolean): void => {
      publish({ row: { kind: 'server', phase: 'address-typing', forRecord, text, invalid } });
    };
    step += 1;
    typing(false);
    afterTypingPause(text, () => void checkAddressChange(), typing);
    return;
  }
  if (row.phase === 'syncing' || listedRecord(row) !== null) return;
  step += 1;
  dropFlight();
  if (row.phase === 'answered' && isJoinableCheck(row.check)) dropCredential(row.check.url);
  const typing = (invalid: boolean): void => publish({ row: { kind: 'server', phase: 'typing', text, invalid } });
  typing(false);
  afterTypingPause(text, () => void check(false), typing);
}

async function check(queued: boolean): Promise<void> {
  const row = snapshot.row;
  if (row?.phase !== 'typing' && row?.phase !== 'checking' && row?.phase !== 'answered') return;
  const { text } = row;
  const forRecord = listedRecord(row);
  clearTimer();
  const mine = ++step;
  publish({ row: { kind: 'server', phase: 'checking', text, queued, forRecord } });
  const api = signInApi();
  const result = await checkBackendAddress(text, {
    host: getCurrentHost(),
    // A repaired record's own address is not one the list "already holds".
    backends: getBackends().filter((record) => record.id !== forRecord),
    readMeta: api ? (url, path) => api.fetchMeta({ url, path }) : null,
  });
  if (step !== mine) return;
  if (result.kind === 'invalid' && forRecord === null) {
    publish({ row: { kind: 'server', phase: 'typing', text, invalid: true } });
    return;
  }
  const current = snapshot.row;
  const signInQueued = current?.phase === 'checking' && current.queued;
  answered(text, result, forRecord);
  if (signInQueued && result.kind === 'server' && result.method.kind !== 'code') void startSignIn();
}

/** Ask the address again — "Try again" on an answer that was not a server, and the return to the page. */
export function recheckRow(): void {
  void check(false);
}

/**
 * One record binds one Org: the server that welcomed the record's
 * credential is the record's own when it names the Org bound to it. A
 * record no Org is bound to yet has no identity to contradict, so an Org
 * no other record holds is taken as its server's.
 */
function answersAsRecord(backendId: string, orgId: string | null): boolean {
  const bindings = getOrgBackendBindings();
  if (orgId !== null && bindings.has(orgId)) return bindings.get(orgId) === backendId;
  return !isRejoin(backendId);
}

/**
 * A server answers at the new address: whether it is the record's own.
 * The server's page names nobody, so the address is dialed once with the
 * record's credential and the welcome says which server took it. The
 * address the record already has is not dialed.
 */
async function serverAnswer(record: BackendConnection, server: ServerAddressCheck): Promise<AddressChangeAnswer> {
  const { url } = server;
  if (url === (parseBackendAddress(record.url) ?? record.url)) return { kind: 'current', url };
  const probed = await probeForEnable({ url, authToken: record.authToken });
  if (!probed.ok) return { kind: 'unwelcome', url, refusal: liveConnectionRefusal(probed) };
  return answersAsRecord(record.id, probed.orgId)
    ? { kind: 'same', url, insecure: server.insecure }
    : { kind: 'different', url };
}

async function checkAddressChange(): Promise<void> {
  const row = snapshot.row;
  if (row?.phase !== 'address-typing' && row?.phase !== 'address-answered') return;
  const { forRecord, text } = row;
  const record = getBackend(forRecord);
  if (record === null) return;
  clearTimer();
  const mine = ++step;
  publish({ row: { kind: 'server', phase: 'address-checking', forRecord, text } });
  const api = signInApi();
  const result = await checkBackendAddress(text, {
    host: getCurrentHost(),
    backends: getBackends().filter((other) => other.id !== forRecord),
    readMeta: api ? (url, path) => api.fetchMeta({ url, path }) : null,
  });
  if (step !== mine) return;
  if (result.kind === 'invalid') {
    publish({ row: { kind: 'server', phase: 'address-typing', forRecord, text, invalid: true } });
    return;
  }
  const answer: AddressChangeAnswer =
    result.kind === 'server' ? await serverAnswer(record, result) : { kind: 'unfound', check: result };
  if (step !== mine) return;
  publish({ row: { kind: 'server', phase: 'address-answered', forRecord, text, answer, notStored: false } });
}

/**
 * Save: the record takes the address that answered as its own server,
 * and the row is given back — the connection manager dials that wire
 * again, and the listed row reads it. Once it opened, the row's strip
 * says so.
 */
async function saveAddressChange(): Promise<void> {
  const row = snapshot.row;
  if (row?.phase !== 'address-answered' || row.answer.kind !== 'same') return;
  const { forRecord, text, answer } = row;
  const before = getBackend(forRecord);
  if (before === null) return;
  const mine = ++step;
  publish({ row: { kind: 'server', phase: 'address-saving', forRecord, text, url: answer.url } });
  const saved = await updateBackend(forRecord, { url: answer.url }).catch(() => null);
  if (step !== mine) return;
  if (saved === null) {
    publish({ row: { kind: 'server', phase: 'address-answered', forRecord, text, answer, notStored: true } });
    emit({ kind: 'ended', ending: 'not-stored' });
    return;
  }
  step += 1;
  publish({ row: null });
  if (!saved.enabled || !saved.autoConnect) return;
  if (!(await waitForRedial(forRecord, before.lastConnectedAt, REPAIR_SETTLE_MS))) return;
  const landing: RowLanding = { backendId: forRecord, person: null, joined: true, made: 'moved', ownSession: false };
  const others = snapshot.landings.filter((earlier) => earlier.backendId !== forRecord);
  publish({ landings: [...others, landing] });
  emit({ kind: 'landed', landing });
}

/**
 * Enter, and the row's primary button: ask the address now and sign in
 * when it answers; sign in on an address that already answered; or make
 * the connection a credential in hand is waiting for — at a server with
 * no administrator yet too, where there is no sign-in to open. On the
 * desktop app's row it sends the hand-off again. A repaired row that
 * asks its address again signs in when it answers, as when it opened. On
 * a row that changes an address it asks the address now, and saves one
 * that answered as the same server.
 */
export function submitRow(): void {
  const row = snapshot.row;
  if (row === null) return;
  if (row.kind === 'desktop-app') {
    if (row.phase === 'fallback' && !row.pairing) void handOff(row.forRecord);
    return;
  }
  if (isAddressChange(row)) {
    if (row.phase === 'address-typing') {
      if (backendAddressCandidates(row.text).length > 0) void checkAddressChange();
    } else if (row.phase === 'address-answered') {
      if (row.answer.kind === 'same') void saveAddressChange();
      else if (row.answer.kind === 'unfound') void checkAddressChange();
    }
    return;
  }
  if (row.phase === 'typing') {
    if (backendAddressCandidates(row.text).length > 0) void check(true);
    return;
  }
  if (row.phase === 'checking') {
    publish({ row: { ...row, queued: true } });
    return;
  }
  if (row.phase !== 'answered' || row.pairing) return;
  if (credential !== null && isJoinableCheck(row.check)) {
    void land();
    return;
  }
  if (row.check.kind !== 'server') {
    void check(row.forRecord !== null);
    return;
  }
  if (row.check.method.kind !== 'code') void startSignIn();
}

async function startSignIn(): Promise<void> {
  const row = snapshot.row;
  if (row?.phase !== 'answered' || row.check.kind !== 'server') return;
  const { text, check: server, forRecord } = row;
  const place: RowPlace = { kind: 'server', text, check: server, forRecord };
  const api = signInApi();
  if (api === null) {
    endTry(place, 'error');
    return;
  }
  const mine = ++step;
  publish({ row: { kind: 'server', phase: 'starting', text, check: server, forRecord } });
  const started = await api.start({ url: server.url });
  if (step !== mine) {
    if (started.ok) void api.cancel({ handle: started.handle });
    return;
  }
  if (!started.ok) {
    endTry(place, started.reason);
    return;
  }
  flight = { handle: started.handle, expiresAt: started.expiresAt };
  if (started.kind === 'device') {
    void getCapability('openExternalUrl')?.(started.verificationUriComplete);
    const grant: RowGrant = { kind: 'device', code: started.userCode, link: started.verificationUriComplete };
    publish({ row: { kind: 'server', phase: 'waiting', text, check: server, forRecord, grant } });
    after(Math.min(started.intervalSeconds * 1_000, MAX_POLL_MS), () => void poll());
    return;
  }
  publish({ row: { kind: 'server', phase: 'waiting', text, check: server, forRecord, grant: { kind: 'redirect' } } });
  after(MIN_POLL_MS, () => void poll());
}

async function poll(): Promise<void> {
  const row = snapshot.row;
  const api = signInApi();
  if (row?.phase !== 'waiting' || flight === null || api === null) return;
  const place: RowPlace = { kind: 'server', text: row.text, check: row.check, forRecord: row.forRecord };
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
      endTry(place, 'expired');
      return;
    case 'denied':
      flight = null;
      endTry(place, 'declined');
      return;
    case 'abandoned':
      flight = null;
      endTry(place, 'closed');
      return;
    case 'expired':
      flight = null;
      endTry(place, 'expired');
      return;
    case 'unknown':
      flight = null;
      endTry(place, 'lost');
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
  answered(row.text, row.check, row.forRecord);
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

/**
 * The row as a code or a token can be entered on it, with where that
 * credential goes: an answered server, one with no administrator yet
 * included, or the desktop app's fallback — unless "Require verified
 * pairing" leaves the hand-off as the one way to pair this browser with
 * it.
 */
function credentialEntry(): { row: RestingRow; place: RowPlace } | null {
  const row = snapshot.row;
  if ((row?.phase !== 'answered' && row?.phase !== 'fallback') || row.pairing) return null;
  const place = rowPlace(row);
  if (place === null) return null;
  if (place.kind === 'desktop-app' && nmIdentityRequiredFor(WS_SERVER_URL)) return null;
  return { row, place };
}

/** Exchange a pairing code — an administrator's, or the desktop app's own — for this device's token, and connect with it. */
export async function pairRowWithCode(code: string): Promise<void> {
  const entry = credentialEntry();
  const exchange = getCapability('pairWithCode');
  if (entry === null || !exchange) return;
  const { row, place } = entry;
  const mine = ++step;
  publish({ row: { ...row, pairing: true, credentialRefusal: null, ending: null } });
  const result = await exchange({ url: placeUrl(place), code });
  if (step !== mine) return;
  if (!result.ok) {
    // The desktop app is a place, not an address: nobody at its port is the app not answering.
    if (place.kind === 'desktop-app' && result.reason === 'unreachable') endTry(place, 'desktop-unanswered');
    else rest(place, { refusal: result.reason });
    return;
  }
  credential = { token: result.token, origin: 'pairing' };
  void land();
}

/** Connect with a token that was handed over. */
export function connectRowWithToken(token: string): void {
  const pasted = token.trim();
  if (credentialEntry() === null || pasted === '') return;
  credential = { token: pasted, origin: 'pasted' };
  void land();
}

function syncing(place: RowPlace, person: string | null): RowInProgress {
  const { forRecord } = place;
  return place.kind === 'server'
    ? { kind: 'server', phase: 'syncing', text: place.text, check: place.check, forRecord, person }
    : { kind: 'desktop-app', phase: 'syncing', forRecord };
}

/** A landing's record, and whether its join went through. */
interface Stored {
  readonly backendId: string;
  readonly joined: boolean;
}

/**
 * A new connection, stored: the record created and enabled, and kept off
 * the list until its join settled. Null when this host would not store it.
 */
async function storeConnection(url: string, token: string): Promise<Stored | null> {
  const created = await createBackend({ url, authToken: token }).catch(() => null);
  if (created === null) return null;
  publish({ pendingRecordId: created.id });
  const flippedAtMs = Date.now();
  const enabled = await updateBackend(created.id, { enabled: true }).catch(() => null);
  if (enabled === null) {
    await removeBackend(created.id).catch(() => false);
    publish({ pendingRecordId: null });
    return null;
  }
  const joined = await waitForJoin({ backendId: created.id, flippedAtMs, adopt: adoptIntoSurface });
  return { backendId: created.id, joined: joined === 'joined' };
}

/**
 * A repair, stored: the listed record takes the welcomed credential, and
 * the connection manager dials its wire again with it. A record that
 * joined before adopts nothing, so the wait is for that wire's green or
 * a refusal, and no longer than {@link REPAIR_SETTLE_MS}. Null when the
 * record is gone or this host would not store the credential.
 */
async function replaceCredential(backendId: string, token: string): Promise<Stored | null> {
  const flippedAtMs = Date.now();
  const updated = await updateBackend(backendId, { authToken: token }).catch(() => null);
  if (updated === null) return null;
  const joined = await waitForJoin({
    backendId,
    flippedAtMs,
    adopt: isRejoin(backendId) ? null : adoptIntoSurface,
    settleMs: REPAIR_SETTLE_MS,
  });
  return { backendId, joined: joined === 'joined' };
}

/**
 * How a dial that was not welcomed ends the try. The desktop app has no
 * proxy in front of it and no person's sign-in to turn down: a socket
 * that did not open and a credential it did not take both read as the
 * app not answering this browser.
 */
function refusedDialEnding(place: RowPlace, refusal: LiveConnectionRefusal): RowEnding {
  const unanswered = refusal === 'blocked' || refusal === 'credential-refused';
  return place.kind === 'desktop-app' && unanswered ? 'desktop-unanswered' : refusal;
}

/**
 * The credential is in hand: dial once with it, and only on a welcome
 * store it — a new record created and enabled, or the repaired record's
 * credential replaced — and wait out the join.
 */
async function land(): Promise<void> {
  const place = rowPlace(snapshot.row);
  const held = credential;
  if (held === null || place === null) return;
  const url = placeUrl(place);
  clearTimer();
  const mine = ++step;
  publish({ row: syncing(place, null) });
  const probed = await probeForEnable({ url, authToken: held.token });
  if (step !== mine) return;
  if (!probed.ok) {
    const refusal = liveConnectionRefusal(probed);
    if (refusal === 'credential-refused') credential = null;
    if (refusal === 'credential-refused' && held.origin === 'pasted') rest(place, { refusal: 'token' });
    else endTry(place, refusedDialEnding(place, refusal));
    return;
  }
  // The desktop app is joined as this computer's own, not as a person.
  const person = place.kind === 'server' ? (probed.user?.displayName ?? null) : null;
  publish({ row: syncing(place, person) });
  const stored =
    place.forRecord === null
      ? await storeConnection(url, held.token)
      : await replaceCredential(place.forRecord, held.token);
  if (stored === null) {
    endTry(place, 'not-stored');
    return;
  }
  // A surface keeps its own copy of the joined Orgs, read a moment after
  // the wire was welcomed. The row is given to the list once that copy
  // holds its place, so it opens under its name with what joining brought.
  if (stored.joined) await refreshIdentitySnapshotFromHostStorage().catch(() => null);
  credential = null;
  step += 1;
  const landing: RowLanding = {
    ...stored,
    person,
    made: place.forRecord === null ? 'new' : 'repaired',
    ownSession: held.origin === 'sign-in',
  };
  const others = snapshot.landings.filter((earlier) => earlier.backendId !== landing.backendId);
  publish({ row: null, pendingRecordId: null, landings: [...others, landing] });
  emit({ kind: 'landed', landing });
}

/**
 * The row's ✕, and Esc in one of its fields. Whatever is in flight is
 * forgotten; a session this row's sign-in minted is signed out. A row
 * whose record is already joining cannot be ended — it lands — and
 * neither can one whose new address is being stored. A repaired record
 * is left as it was, its old credential included; so is one whose
 * address was not saved.
 */
export function endRow(): void {
  const row = snapshot.row;
  if (row === null || row.phase === 'syncing' || row.phase === 'address-saving') return;
  step += 1;
  clearTimer();
  dropFlight();
  const place = rowPlace(row);
  if (place?.kind === 'server') dropCredential(place.check.url);
  credential = null;
  publish({ row: null });
}

/** The landed row's strip was dismissed, or its record is gone. */
export function dismissRowLanding(backendId: string): void {
  if (!snapshot.landings.some((landing) => landing.backendId === backendId)) return;
  publish({ landings: snapshot.landings.filter((landing) => landing.backendId !== backendId) });
}

/**
 * "Not you?" on a landed row's strip: the session that row's own sign-in
 * minted is signed out on the server, and the sign-in opens again on the
 * row. Nothing for a credential that was pasted or paired — it is not a
 * person's session to end — or while a row is in progress.
 */
export function signOutRowLanding(backendId: string): void {
  const landing = snapshot.landings.find((candidate) => candidate.backendId === backendId);
  const record = getBackend(backendId);
  if (snapshot.row !== null || !landing?.ownSession || record === null) return;
  void signInApi()?.signOut({ url: record.url, token: record.authToken });
  dismissRowLanding(backendId);
  beginRepair(backendId);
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
