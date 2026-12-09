/**
 * The dial policy → wire — ONE mapping for every dial the node host
 * makes, the TLS policy bag's sibling: the resolve-to-address pin as a
 * `lookup` seat (the HTTP dispatcher's connect bag, the WebSocket
 * connector, the gRPC HTTP/2 session, the MQTT socket), and the
 * failure prose a pinned or proxied dial classifies with, so a
 * refused connect names the setting that sent it there on every
 * request kind. Pure — testable without a live socket.
 *
 * A host's egress rule stands at the same seat. The runtime never asks
 * a `lookup` about a host written as a number, so the rule is two
 * checks: the host as written before the wire
 * ({@link writtenHostRefusal}), and every address a name resolves to,
 * inside the `lookup` the dial is handed
 * ({@link dialLookupOptionsFor}) — the dial connects to what was
 * checked, nothing resolves twice. With no rule every function here
 * answers what it always did.
 */

import { lookup as resolveName } from 'node:dns';
import { isIP, type LookupFunction } from 'node:net';
import { EgressRefusedError, egressRefusalOf } from './egress-rule/refusal';
import type { EgressRule } from './egress-rule/rule';
import { proxyConnectRejectedStatus } from './request-transport/connect-tunnel';
import type { SessionProxyAttempt } from './system-proxy/session-route';

/**
 * Resolver pinned to one address: answers EVERY hostname it is asked
 * about with `address`, in both callback shapes Node's `net.connect`
 * uses (`all: true` Happy-Eyeballs mode expects an address list; the
 * family-pinned path expects `(err, address, family)`). The dial
 * derives `servername` from the URL's hostname BEFORE connecting, so
 * SNI, the Host header, and certificate verification all keep the
 * original name — the pin only changes where the socket goes.
 */
export function pinnedLookup(address: string): LookupFunction {
  const family = isIP(address);
  return (_hostname, options, callback) => {
    if (options.all) {
      callback(null, [{ address, family }]);
      return;
    }
    callback(null, address, family);
  };
}

/** The `lookup` seat a request's pin maps to — an empty bag without
 *  one, so every dial spreads it beside its own fields. */
export function pinnedLookupOptionsFor(request: { resolveToAddress?: string }): { lookup?: LookupFunction } {
  return request.resolveToAddress !== undefined ? { lookup: pinnedLookup(request.resolveToAddress) } : {};
}

/**
 * What holds one send's dials on a host with an egress rule: the rule,
 * and whether the proxy the send rides is one the request itself named.
 * The operator's own proxy is theirs to point anywhere; a request's is
 * an address a person wrote, held like any other.
 */
export interface SendEgress {
  rule: EgressRule;
  proxyNamedByRequest: boolean;
}

/**
 * What holds one attempt of a SESSION dial (WebSocket, gRPC, MQTT): the
 * session route says whose proxy the attempt rides — the request plane's
 * is one the request named, the system plane's is the operator's own.
 */
export function sessionEgressFor(rule: EgressRule | null, attempt: SessionProxyAttempt): SendEgress | null {
  if (rule === null) return null;
  return { rule, proxyNamedByRequest: attempt.proxy !== undefined && attempt.route?.plane === 'request' };
}

/** A refusal made under `rule`, told to whoever the rule tells. Every
 *  refusal of this seat passes here, once, where it is made. */
function refusedUnder(rule: EgressRule, refusal: EgressRefusedError): EgressRefusedError {
  rule.onRefused?.(refusal);
  return refusal;
}

/** The rule's refusal of a dial to `address`, or `undefined` when it
 *  may go or is a name. */
function addressRefusal(rule: EgressRule, address: string): EgressRefusedError | undefined {
  const kind = rule.refusalFor(address);
  return kind !== undefined ? refusedUnder(rule, new EgressRefusedError(kind, address)) : undefined;
}

/**
 * A resolver that hands a dial only what the rule lets through: the
 * request's pin when it has one, else every address the runtime's
 * resolver answers — refused when ANY of them is, so a name cannot
 * carry a refused address behind an allowed one.
 */
function checkedLookup(
  rule: EgressRule,
  pinned: string | undefined,
  resolve: LookupFunction = resolveName,
): LookupFunction {
  if (pinned !== undefined) {
    const pin = pinnedLookup(pinned);
    return (hostname, options, callback) => {
      const refusal = addressRefusal(rule, pinned);
      if (refusal !== undefined) {
        callback(refusal, '');
        return;
      }
      pin(hostname, options, callback);
    };
  }
  return (hostname, options, callback) => {
    resolve(hostname, options, (err, address, family) => {
      if (err !== null) {
        callback(err, address, family);
        return;
      }
      for (const answered of typeof address === 'string' ? [address] : address.map((entry) => entry.address)) {
        const refusal = addressRefusal(rule, answered);
        if (refusal !== undefined) {
          callback(refusal, '');
          return;
        }
      }
      callback(null, address, family);
    });
  };
}

/**
 * The `lookup` seat a dial must use. With no rule it is the pin's bag
 * ({@link pinnedLookupOptionsFor}); under a rule every dial gets a
 * lookup, the checked one. `resolve` is the runtime's resolver unless a
 * case hands in its own.
 */
export function dialLookupOptionsFor(
  request: { resolveToAddress?: string },
  rule: EgressRule | null,
  resolve?: LookupFunction,
): { lookup?: LookupFunction } {
  if (rule === null) return pinnedLookupOptionsFor(request);
  return { lookup: checkedLookup(rule, request.resolveToAddress, resolve) };
}

/**
 * The `lookup` seat of a send's PROXY leg: checked for a proxy the
 * request named, none for the operator's own and under no rule.
 */
export function proxyLegLookupOptionsFor(
  egress: SendEgress | null,
  resolve?: LookupFunction,
): { lookup?: LookupFunction } {
  if (egress === null || !egress.proxyNamedByRequest) return {};
  return { lookup: checkedLookup(egress.rule, undefined, resolve) };
}

/** A URL's hostname as a dial reads it — an IPv6 literal out of its
 *  brackets. */
function dialedHost(hostname: string): string {
  return hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
}

/**
 * The rule's answer for a host as a URL writes it, before the wire: a
 * refusal when it is an address the rule refuses, `undefined` when it
 * may go or is a name (whose addresses the lookup checks).
 */
export function writtenHostRefusal(rule: EgressRule, hostname: string): EgressRefusedError | undefined {
  return addressRefusal(rule, dialedHost(hostname));
}

/** A local socket or named pipe has no address at all: it is this
 *  machine, whatever the path. */
export function localSocketRefusal(socketPath: string): EgressRefusedError {
  return new EgressRefusedError('own-machine', socketPath);
}

/** A URL's hostname as it is written, or `undefined` for a text that is
 *  no URL. */
export function writtenHostnameOf(url: string): string | undefined {
  return URL.canParse(url) ? new URL(url).hostname : undefined;
}

/** One dial as it is WRITTEN — what a request says of where it goes
 *  before anything resolves. Every field is said, `undefined` where the
 *  dial has none. */
export interface WrittenDial {
  unixSocketPath: string | undefined;
  /** The target's host as a URL has it (an IPv6 literal in its
   *  brackets); `undefined` for a text that is no URL — the wire refuses
   *  that one in its own words. */
  hostname: string | undefined;
  /** The proxy this dial rides, whoever named it. */
  proxyUrl: string | undefined;
}

/**
 * What the rule refuses of a dial as written, before any socket: a
 * local socket, a target written as a number, and the host of a proxy
 * the request named. Behind a proxy no connector of ours ever sees the
 * target, so this cannot stand lower than the dial's own start. A name
 * is the lookup's to check ({@link dialLookupOptionsFor},
 * {@link proxyLegLookupOptionsFor}). Under no rule nothing is refused.
 */
export function writtenDialRefusal(egress: SendEgress | null, dial: WrittenDial): EgressRefusedError | undefined {
  if (egress === null) return undefined;
  // A local socket is this machine. Where the rule lets that through the
  // host and the proxy as written are still held: nothing here trusts a
  // pipeline to dial the socket and nothing else.
  if (dial.unixSocketPath !== undefined && egress.rule.reachesOwnMachine !== true) {
    return refusedUnder(egress.rule, localSocketRefusal(dial.unixSocketPath));
  }
  const target = dial.hostname !== undefined ? writtenHostRefusal(egress.rule, dial.hostname) : undefined;
  if (target !== undefined) return target;
  if (dial.proxyUrl === undefined || !egress.proxyNamedByRequest) return undefined;
  const proxy = writtenHostnameOf(dial.proxyUrl);
  return proxy !== undefined ? writtenHostRefusal(egress.rule, proxy) : undefined;
}

/**
 * The address for a dial that cannot take a `lookup` — the HTTP/3
 * helper resolves by itself, outside this process. Under a rule the
 * name is resolved here, every answer checked, and the first handed
 * over in the pin's place; a pin is checked as written. A host written
 * as a number with no pin is checked and answered `undefined`: the
 * helper dials it as written. Rejects with the refusal, or with the
 * resolver's own failure.
 */
export function checkedDialAddress(
  rule: EgressRule,
  hostname: string,
  pinned: string | undefined,
  resolve?: LookupFunction,
): Promise<string | undefined> {
  const host = dialedHost(hostname);
  if (pinned === undefined && isIP(host) !== 0) {
    const refusal = writtenHostRefusal(rule, host);
    return refusal !== undefined ? Promise.reject(refusal) : Promise.resolve(undefined);
  }
  return new Promise((resolveAddress, reject) => {
    checkedLookup(rule, pinned, resolve)(host, { all: true }, (err, address) => {
      const first = typeof address === 'string' ? address : address[0]?.address;
      if (err !== null || first === undefined || first === '') {
        reject(err ?? Object.assign(new Error(`getaddrinfo ENOTFOUND ${host}`), { code: 'ENOTFOUND' }));
        return;
      }
      resolveAddress(first);
    });
  });
}

/** `host[:port]` of a proxy URL, for error messages. */
function proxyHostOf(proxyUrl: string): string {
  try {
    return new URL(proxyUrl).host;
  } catch {
    return proxyUrl;
  }
}

/** The failure's meaningful code, walking the `cause` chain. */
function failureCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let depth = 0; depth < 8 && current !== null && typeof current === 'object'; depth++) {
    const record = current as { code?: unknown; cause?: unknown };
    if (typeof record.code === 'string') return record.code;
    current = record.cause;
  }
  return undefined;
}

/** What the session dial is called in the prose — the WS / MQTT
 *  session, the gRPC call. */
export type SessionDialNoun = 'session' | 'call';

/**
 * Classify a failure on a PROXIED session dial against the proxy leg —
 * the attempt's route names the plane, so the prose names what sent
 * the dial there: the request's own proxy setting (and its credential
 * ref on a 407), or this machine's proxy configuration. A rejected
 * CONNECT is the proxy's own answer; a dial-level failure can only be
 * the proxy itself (target dialing happens at the proxy). `undefined`
 * when the attempt is direct or the failure is past the tunnel — by
 * then the proxy is a transparent pipe and the target-leg prose
 * applies.
 */
/** A classified dial failure — the fact, and the advice (what to
 *  check) as its own field so a surface paints it in its own tone. */
export interface ClassifiedDialFailure {
  message: string;
  advice?: string;
}

/**
 * A dial the host's egress rule refused never reached a wire: its own
 * sentence is the whole story, whichever leg it was refused on — what
 * every session classifier answers before any other reading. `undefined`
 * for every other failure.
 */
export function classifyEgressRefusal(err: unknown): ClassifiedDialFailure | undefined {
  const refusal = egressRefusalOf(err);
  return refusal !== undefined ? { message: refusal.message } : undefined;
}

export function classifyProxyLegFailure(
  target: string,
  err: unknown,
  attempt: SessionProxyAttempt | undefined,
  noun: SessionDialNoun,
  credentialRef?: string,
): ClassifiedDialFailure | undefined {
  if (attempt?.proxy === undefined) return undefined;
  const proxyHost = proxyHostOf(attempt.proxy.url);
  const requestPlane = attempt.route?.plane === 'request';
  const via = requestPlane
    ? `the request's proxy setting routes this ${noun} through it`
    : `this machine's proxy configuration routes this ${noun} through it`;
  const rejected = proxyConnectRejectedStatus(err);
  if (rejected === 407) {
    if (!requestPlane) {
      return {
        message: `The proxy at ${proxyHost} requires authentication (407) — ${via}.`,
        advice: "Check the system plane's proxy credentials in the app settings.",
      };
    }
    return credentialRef !== undefined
      ? {
          message: `The proxy at ${proxyHost} rejected the credentials (407).`,
          advice: `Check the request's proxy-credentials setting — the vault entry "${credentialRef}" may hold the wrong user:password.`,
        }
      : {
          message: `The proxy at ${proxyHost} requires authentication (407).`,
          advice: "Set the request's proxy-credentials setting to a vault string entry holding user:password.",
        };
  }
  if (rejected !== undefined) {
    return {
      message: `The proxy at ${proxyHost} could not open a tunnel to ${target} (HTTP ${rejected}).`,
      advice: 'The proxy is reachable — the failure is between the proxy and the target.',
    };
  }
  switch (failureCode(err)) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return { message: `Could not resolve the proxy host ${proxyHost} — ${via}.` };
    case 'ECONNREFUSED':
      return { message: `Connection refused by the proxy at ${proxyHost} — ${via}.`, advice: 'Is the proxy running?' };
    case 'EHOSTUNREACH':
    case 'ENETUNREACH':
      return { message: `No route to the proxy at ${proxyHost} (${failureCode(err)}) — ${via}.` };
    case 'ETIMEDOUT':
    case 'UND_ERR_CONNECT_TIMEOUT':
      return { message: `Connection to the proxy at ${proxyHost} timed out — ${via}.` };
    default:
      return undefined;
  }
}

/**
 * Classify a dial-level failure on an ADDRESS-PINNED direct dial —
 * the refused / unroutable / timed-out connect happened at the pinned
 * address, so the prose names the resolve-to-address setting that sent
 * it there (the HTTP classifier's pinned prose). `undefined` without a
 * pin or for codes outside the dial set.
 */
export function classifyPinnedDialFailure(
  host: string,
  pinned: string | undefined,
  err: unknown,
): ClassifiedDialFailure | undefined {
  if (pinned === undefined) return undefined;
  const code = failureCode(err);
  switch (code) {
    case 'ECONNREFUSED':
      return {
        message: `Connection refused at ${pinned} — the request's resolve-to-address setting points ${host} there.`,
        advice: "Is the service listening on that address and the URL's port?",
      };
    case 'EHOSTUNREACH':
    case 'ENETUNREACH':
      return {
        message: `No route to ${pinned} (${code}) — the request's resolve-to-address setting points ${host} there.`,
      };
    case 'ETIMEDOUT':
    case 'UND_ERR_CONNECT_TIMEOUT':
      return {
        message: `Connection to ${host} timed out — the request's resolve-to-address setting points it at ${pinned}.`,
      };
    default:
      return undefined;
  }
}
