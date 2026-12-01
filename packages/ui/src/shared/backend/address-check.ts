/**
 * What a typed address is — the one read behind the Sync page's row in
 * progress. The row renders from the union; nothing here draws.
 *
 * What is already known is read first, with no dial: the desktop app's
 * own address (the port rule) and an address the list already holds.
 * Then the server's page, over the host's meta read: the three meta
 * routes of each address to try (`backendAddressCandidates`), asked
 * together so a silently dropped port costs one wait, the earlier
 * candidate preferred. `/auth/setup/meta` is the one route every
 * OpenHeaders Server composes on every deployment, so its JSON is what
 * tells a server from something else at the address, and another
 * answer from no answer at all.
 *
 * The check never opens the socket. A handshake without a credential is
 * refused the same way on every server state — it says nothing the page
 * does not — and the server counts each one as a failed sign-in attempt
 * against the caller's address. The live connection is dialed once,
 * with the credential, when the sign-in lands;
 * {@link liveConnectionRefusal} reads a dial that did not welcome this
 * device.
 */

import { desktopAppRecord } from '@openheaders/core/backends';
import type { ServerMetaRead } from '@openheaders/core/capabilities';
import {
  backendAddressCandidates,
  isPrivateBackendHost,
  metaReadPayload,
  parseBackendAddress,
  providingBackendKind,
} from '@openheaders/core/identity';
import type { BackendConnection } from '@openheaders/core/types';
import { type Host, viewerHostKind } from '../host-vocabulary';
import {
  gateModeOf,
  OIDC_META_PATH,
  PASSWORD_META_PATH,
  parseOidcMeta,
  parsePasswordMeta,
  parseSetupMeta,
  SETUP_META_PATH,
} from './gate-mode';
import type { ProbeFailure } from './probe-connection';

/** How a person signs in on the server's page; `code` when only an administrator's code or token brings a device in. */
export type ServerSignInMethod =
  | { readonly kind: 'password' }
  | { readonly kind: 'sso'; readonly provider: string }
  | { readonly kind: 'code' };

export type AddressCheck =
  /** Does not read as an address. */
  | { readonly kind: 'invalid' }
  /** The desktop app on this computer; `backendId` once it has a row. */
  | { readonly kind: 'desktop-app'; readonly backendId: string | null }
  /** The list already holds this address. */
  | { readonly kind: 'connected'; readonly backendId: string }
  /** An OpenHeaders Server at `url`. `insecure` is plain http to a public name. */
  | {
      readonly kind: 'server';
      readonly url: string;
      readonly method: ServerSignInMethod;
      readonly insecure: boolean;
    }
  /** An OpenHeaders Server that has no administrator yet. */
  | { readonly kind: 'unclaimed'; readonly url: string }
  /** The server refuses this device's address for now — too many failed attempts from it. */
  | { readonly kind: 'throttled'; readonly url: string }
  /**
   * Something answers and refuses the request. An OpenHeaders Server
   * does this to a name it was not told it answers to (a hosts-file
   * entry, a DNS name missing from its allowed hosts); its IP address
   * is always accepted.
   */
  | { readonly kind: 'refused'; readonly url: string }
  /** Something answers at `url`, and it is not an OpenHeaders Server. */
  | { readonly kind: 'other'; readonly url: string }
  /** Nothing answered. */
  | { readonly kind: 'silent'; readonly url: string };

type MetaRead = (url: string, path: string) => Promise<ServerMetaRead>;

export interface AddressCheckInput {
  readonly host: Host;
  readonly backends: readonly Pick<BackendConnection, 'id' | 'url'>[];
  /**
   * The host's GET of a meta route. Null where no process can make it:
   * the address is then taken as a server that pairs by code, the one
   * way in such a host has.
   */
  readonly readMeta: MetaRead | null;
}

type Unfound = 'throttled' | 'refused' | 'other' | 'silent';

type PageAnswer =
  | { readonly kind: 'server'; readonly method: ServerSignInMethod }
  | { readonly kind: 'unclaimed' | Unfound };

const SILENT: ServerMetaRead = { answer: 'none' };

/** The admission matrix's two refusals, by status: a blocked peer, then a forbidden Host or Origin. */
function refusalOf(status: number): Unfound {
  if (status === 429) return 'throttled';
  return status === 403 ? 'refused' : 'other';
}

/** The setup route's own shape — the mark of an OpenHeaders Server's page. */
function isSetupMeta(payload: unknown): boolean {
  if (payload === null || typeof payload !== 'object') return false;
  return typeof (payload as { unclaimed?: unknown }).unclaimed === 'boolean';
}

async function readServerPage(url: string, readMeta: MetaRead): Promise<PageAnswer> {
  const read = (path: string): Promise<ServerMetaRead> => readMeta(url, path).catch(() => SILENT);
  const [oidc, setup, password] = await Promise.all([
    read(OIDC_META_PATH),
    read(SETUP_META_PATH),
    read(PASSWORD_META_PATH),
  ]);
  if (setup.answer === 'none') return { kind: 'silent' };
  if (setup.answer === 'other') return { kind: refusalOf(setup.status) };
  if (!isSetupMeta(setup.payload)) return { kind: 'other' };
  const mode = gateModeOf(
    parseOidcMeta(metaReadPayload(oidc)),
    parseSetupMeta(setup.payload),
    parsePasswordMeta(metaReadPayload(password)),
  );
  switch (mode.kind) {
    case 'setup':
      return { kind: 'unclaimed' };
    case 'sso':
      return { kind: 'server', method: { kind: 'sso', provider: mode.provider } };
    case 'password':
      return { kind: 'server', method: { kind: 'password' } };
    case 'no-login':
      return { kind: 'server', method: { kind: 'code' } };
  }
}

/** Which answer names the address when no candidate is a server: a refusal, then anything, then silence. */
const UNFOUND_RANK: Record<Unfound, number> = { throttled: 3, refused: 2, other: 1, silent: 0 };

function isInsecure(url: string): boolean {
  const parsed = new URL(url);
  return parsed.protocol === 'ws:' && !isPrivateBackendHost(parsed.hostname);
}

export async function checkBackendAddress(text: string, input: AddressCheckInput): Promise<AddressCheck> {
  const candidates = backendAddressCandidates(text);
  const first = candidates[0];
  if (first === undefined) return { kind: 'invalid' };

  const viewer = viewerHostKind(input.host);
  if (candidates.some((url) => providingBackendKind(viewer, url) === 'desktop-app')) {
    return { kind: 'desktop-app', backendId: desktopAppRecord(input.host, input.backends)?.id ?? null };
  }
  const held = input.backends.find((record) => candidates.includes(parseBackendAddress(record.url) ?? record.url));
  if (held) return { kind: 'connected', backendId: held.id };

  const { readMeta } = input;
  if (readMeta === null) return { kind: 'server', url: first, method: { kind: 'code' }, insecure: isInsecure(first) };

  const pages = candidates.map((url) => readServerPage(url, readMeta));
  let unfound: { url: string; kind: Unfound } = { url: first, kind: 'silent' };
  for (const [index, url] of candidates.entries()) {
    const page = await pages[index];
    if (page.kind === 'server') return { kind: 'server', url, method: page.method, insecure: isInsecure(url) };
    if (page.kind === 'unclaimed') return { kind: 'unclaimed', url };
    if (UNFOUND_RANK[page.kind] > UNFOUND_RANK[unfound.kind]) unfound = { url, kind: page.kind };
  }
  return unfound;
}

/** Why the one credentialed dial did not welcome this device. */
export type LiveConnectionRefusal =
  /** The server speaks a newer protocol than this client does. */
  | 'server-newer'
  /** The server speaks an older one. */
  | 'server-older'
  /** The server did not accept the credential. */
  | 'credential-refused'
  /** The page answers and the socket does not — a proxy in front that passes no WebSocket. */
  | 'blocked';

export function liveConnectionRefusal(failure: ProbeFailure): LiveConnectionRefusal {
  if (failure.reason === 'handshake-rejected') {
    if (failure.rejectReason === 'protocol-too-old') return 'server-newer';
    if (failure.rejectReason === 'protocol-too-new') return 'server-older';
    if (failure.rejectReason === 'auth-required') return 'credential-refused';
  }
  return 'blocked';
}
