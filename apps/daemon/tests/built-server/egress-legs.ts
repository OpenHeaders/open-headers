/**
 * What the egress rule's suites over a built server share: the rule's
 * three sentences as a person reads them (written here whole, imported
 * from nowhere — a change of wording must come here too), the rigs a
 * server is kept from or let reach, and the ways a leg asks: a person's
 * send by the tools' door, a script and a session's dial over another
 * host's wire.
 */

import type { DelegatedSocketEvent, DelegatedSocketOpenResult } from '@openheaders/core/protocol';
import { expect } from 'vitest';
import { grpcRig, ownPrivateAddress, type Rig, type SocketRig, silentRig, socketRig, webRig } from './rigs';
import type { BuiltServer } from './start';
import type { Wire } from './wire';

export const ownMachine = (address: string) => `This server does not send to its own machine (${address}).`;
export const metadata = (address: string) =>
  `This server does not send to a link-local or cloud metadata address (${address}).`;
export const notAllowed = (address: string) =>
  `This server does not send to the private address ${address} — its administrator has not allowed it.`;

/** A name's refusal names the address its lookup handed over first: either loopback. */
export const LOOPBACK_BY_NAME = [ownMachine('127.0.0.1'), ownMachine('::1')];

export const METADATA_ADDRESS = '169.254.169.254';

/** A private address no suite lists. */
export const UNLISTED = '10.1.2.3';

/** This machine's own private address and its range, or `null` where it has none: its legs skip there. */
export const OWN = ownPrivateAddress();

export const TEST_TIMEOUT_MS = 20_000;
export const START_TIMEOUT_MS = 30_000;

export type Fields = Record<string, unknown>;

export interface Stand {
  /** HTTP and WebSocket on IPv4 loopback. */
  web: Rig;
  /** The same on IPv6 loopback. */
  web6: Rig;
  /** The same on this machine's private address, where it has one. */
  own: Rig | null;
  /** The same on a local socket. */
  socket: SocketRig;
  grpc: Rig;
  /** Accepts and says nothing: an MQTT broker, a TLS port, a proxy. */
  silent: Rig;
}

export async function standRigs(): Promise<Stand> {
  return {
    web: await webRig('127.0.0.1'),
    web6: await webRig('::1'),
    own: OWN === null ? null : await webRig(OWN.address),
    socket: await socketRig(),
    grpc: await grpcRig('127.0.0.1'),
    silent: await silentRig('127.0.0.1'),
  };
}

export async function closeRigs(stand: Stand): Promise<void> {
  await Promise.all(Object.values(stand).map((rig: Rig | null) => rig?.close()));
}

/** What every rig has seen: equal before and after, nothing was dialed. */
export function seen(stand: Stand): Record<string, { connections: number; requests: number } | null> {
  return Object.fromEntries(Object.entries(stand).map(([name, rig]) => [name, rig === null ? null : rig.seen()]));
}

interface Saved {
  workspaceId: string;
  request: { uid: string };
}

export interface Sent {
  sent: boolean;
  error?: string;
  response?: { status: number; body: string };
}

export interface ScriptRun {
  succeeded: boolean;
  error?: { message: string };
  consoleLog: Array<{ args: string[] }>;
}

interface Executed {
  snapshot: { status: number; scripts?: { preRequest?: ScriptRun } };
}

export interface GrpcInvoked {
  success: boolean;
  error?: string;
  response?: { httpStatus: number };
}

const REQUEST = {
  method: 'GET',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
  timeoutMs: 4000,
};

let serial = 0;

function save(server: BuiltServer, fields: Fields): Promise<Saved> {
  serial += 1;
  return server.callTool<Saved>('requests_save', { request: { ...REQUEST, name: `egress ${serial}`, ...fields } });
}

/** A person's send, by the tools' door. */
export async function send(server: BuiltServer, fields: Fields): Promise<Sent> {
  const saved = await save(server, fields);
  return server.callTool<Sent>('requests_send', { uid: saved.request.uid });
}

/** The workspace a fresh server seeded: where a session's dial is asked for. */
export async function workspaceOf(server: BuiltServer): Promise<string> {
  return (await save(server, { url: 'http://outside.openheaders.io/' })).workspaceId;
}

/**
 * A stored request run for another host, its Pre-request script in the
 * server's room with the full tier: the script's run, and the status
 * the request itself came to.
 */
export async function runScript(
  server: BuiltServer,
  url: string,
  script: string[],
): Promise<{ run: ScriptRun | undefined; status: number }> {
  const saved = await save(server, { url, preRequestScript: script.join('\n') });
  const wire = await server.openWire();
  try {
    const executed = await wire.call<Executed>({
      type: 'executeRequest',
      requestUid: saved.request.uid,
      workspaceId: saved.workspaceId,
    });
    return { run: executed.snapshot.scripts?.preRequest, status: executed.snapshot.status };
  } finally {
    wire.close();
  }
}

export function said(run: ScriptRun | undefined): string[] {
  return (run?.consoleLog ?? []).map((line) => line.args.join(' '));
}

/** The log's lines of refused dials, each without its timestamp. */
export function refusedDials(server: BuiltServer): string[] {
  return server
    .logLines()
    .filter((line) => line.includes('[egress]'))
    .map((line) => line.slice(line.indexOf(' ') + 1));
}

export function startLine(server: BuiltServer): string {
  return server.logLines().find((line) => line.includes('[oh-daemon] starting v')) ?? '';
}

export type SessionKind = 'delegateWsOpen' | 'delegateMqttOpen' | 'delegateGrpcOpen';

let dials = 0;

/** One session's dial asked through the wire: the id of the socket its place registered. */
export async function dial(wire: Wire, workspaceId: string, kind: SessionKind, request: Fields): Promise<string> {
  dials += 1;
  const socketId = `egress-built-${dials}`;
  const opened = await wire.call<DelegatedSocketOpenResult>({ type: kind, socketId, workspaceId, request });
  expect(opened.success).toBe(true);
  return socketId;
}

/** The sentence a dial ended with, having opened nothing. */
export async function refusal(wire: Wire, socketId: string): Promise<string | undefined> {
  const events = await wire.until(socketId, 'end');
  expect(events.map((event) => event.kind)).toEqual(['end']);
  const [end] = events;
  return end?.kind === 'end' ? end.error?.message : undefined;
}

/** What a dial that went came to first; its socket is ended behind it. */
export async function reached(
  wire: Wire,
  socketId: string,
  kind: DelegatedSocketEvent['kind'],
): Promise<DelegatedSocketEvent | undefined> {
  const [first] = await wire.until(socketId, kind);
  await wire.call({ type: 'delegateSocketAbort', socketId });
  await wire.until(socketId, 'end');
  return first;
}

/** One gRPC call through the wire, with no message. */
export function invokeGrpc(wire: Wire, workspaceId: string, request: Fields): Promise<GrpcInvoked> {
  dials += 1;
  return wire.call<GrpcInvoked>({
    type: 'delegateGrpcInvoke',
    sendId: `egress-built-${dials}`,
    workspaceId,
    request: { ...request, messageBase64: '', maxBodyBytes: 65_536 },
  });
}

export const webSocket = (url: string, knobs: Fields = {}): Fields => ({
  url,
  headers: [],
  subprotocols: [],
  timeoutMs: 4000,
  ...knobs,
});

export const mqtt = (url: string): Fields => ({ url, timeoutMs: 4000 });

export const grpc = (authority: string, knobs: Fields = {}): Fields => ({
  authority,
  tls: false,
  path: '/rig.v1.Rig/Ping',
  metadata: [],
  timeoutMs: 4000,
  ...knobs,
});

/** The web rig's address that sends its caller on to `to`, without its scheme. */
export const hop = (port: number, to: string) => `127.0.0.1:${port}/hop?to=${encodeURIComponent(to)}`;

/** A proxy a request names for itself. */
export const throughProxy = (proxyUrl: string): Fields => ({ proxyMode: 'url', proxyUrl });
