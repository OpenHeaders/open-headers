/**
 * Trust at arrival, on the tab's wire — a tab resolves its own send and
 * its own session, and its server opens the socket on what the tab
 * handed it. So what a held tab leaves out never leaves the tab: its
 * server is handed the secret's reference as written and nothing a
 * script would have added. A spawned headless server serves the built web
 * app; a headless browser signs in to it; every frame the tab sends up
 * its wire is kept, and one listener this spec hosts keeps what the
 * server then asked it for, as a request and as a WebSocket handshake.
 *
 *   W1  A Send while the tab holds the joined workspace: the frame up
 *       carries the reference as written, the listener is asked exactly
 *       that with no header of the script's, and the answer names the
 *       script not run and the reference not read.
 *   W2  A WebSocket session while it is held: the same, on the frame that
 *       opens the socket and in the handshake the listener was reached
 *       with; the Before connect hook is named as not run.
 *   W3  Trusted, the same Send carries the secret's value and the
 *       script's header, and nothing is said of a hold.
 *   W4  Trusted, the same session does too.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { createHash } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  type InvitedPerson,
  invokeTab,
  signInOnNewDevice,
  storedInTab,
  trustWorkspacesJoined,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24137;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

const SECRET_NAME = 'WIRE_SECRET';
const SECRET_VALUE = 'john-doe-secret-value';
const AS_WRITTEN = `{{${SECRET_NAME}}}`;
const NOT_READ = {
  reference: SECRET_NAME,
  hint: 'Not read: this device has not trusted this request yet.',
  kind: 'held',
};
const SEND_NAME = 'arrival trust: a send on the wire';
const SESSION_NAME = 'arrival trust: a session on the wire';

/** The fixed text a WebSocket handshake's key is hashed with for its answer (RFC 6455). */
const WEBSOCKET_ACCEPT_TEXT = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
/** A Close frame from the listener's side: a normal closure. */
const NORMAL_CLOSURE = Buffer.from([0x88, 0x02, 0x03, 0xe8]);

/** What the listener was reached with: the address as it came on the wire and the two headers the legs read. */
interface Reached {
  url: string;
  secret: string | null;
  script: string | null;
}

/** The part of a frame the tab sent up its wire that a leg reads. */
interface FrameUp {
  type?: string;
  request?: { url: string; headers: Array<{ key: string; value: string }> };
}

/** The part of a send's or a session's snapshot that a leg reads. */
interface Said {
  heldBack?: unknown;
  sentAsWritten?: unknown;
  outcome?: { kind: string };
  status?: number;
}

interface Answer {
  success: boolean;
  error?: string;
  snapshot?: Said;
}

interface Asked {
  answer: Answer;
  /** Every frame the tab sent up its wire while the call ran, read as JSON; `{}` for one that is not. */
  sent: FrameUp[];
  /** The same frames as the text that went up the wire. */
  sentText: string[];
  /** Every time the listener was reached while the call ran. */
  reached: Reached[];
}

let server: ServedServer;
let rig: http.Server;
let rigPort: number;
let page: Page;
let workspaceId: string;
const reached: Reached[] = [];
const framesUp: FrameUp[] = [];
const framesUpText: string[] = [];

function one(value: string | string[] | undefined): string | null {
  return typeof value === 'string' ? value : null;
}

function reachedWith(request: http.IncomingMessage): Reached {
  return {
    url: request.url ?? '',
    secret: one(request.headers['x-secret']),
    script: one(request.headers['x-from-script']),
  };
}

function headerOf(frame: FrameUp, key: string): string | null {
  return frame.request?.headers.find((header) => header.key === key)?.value ?? null;
}

function sendDraft(leg: number) {
  return {
    schemaVersion: 5,
    uid: `wire-send-${leg}`,
    path: `requests/wire/send-${leg}`,
    name: SEND_NAME,
    method: 'GET',
    url: `http://127.0.0.1:${rigPort}/echo?leg=${leg}&t=${AS_WRITTEN}`,
    headers: [{ key: 'x-secret', value: AS_WRITTEN, enabled: true }],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    preRequestScript: "oh.setHeader('x-from-script', 'ran');",
  };
}

function sessionDraft(leg: number) {
  return {
    schemaVersion: 5,
    uid: `wire-session-${leg}`,
    path: `requests/wire/session-${leg}`,
    name: SESSION_NAME,
    url: `ws://127.0.0.1:${rigPort}/live?leg=${leg}&t=${AS_WRITTEN}`,
    flavor: 'raw',
    subprotocols: [],
    headers: [{ key: 'x-secret', value: AS_WRITTEN, enabled: true }],
    params: [],
    message: '',
    messageFormat: 'text',
    scripts: { 'ws-before-connect': "oh.setHeader('x-from-script', 'ran');" },
  };
}

/** One call through the tab's own door, with what the tab sent up and what the listener was reached with meanwhile. */
async function ask(message: Record<string, unknown>): Promise<Asked> {
  const sentBefore = framesUp.length;
  const reachedBefore = reached.length;
  const answer = await invokeTab<Answer>(page, message);
  return {
    answer,
    sent: framesUp.slice(sentBefore),
    sentText: framesUpText.slice(sentBefore),
    reached: reached.slice(reachedBefore),
  };
}

function send(leg: number): Promise<Asked> {
  return ask({ type: 'executeRequest', draft: sendDraft(leg) });
}

/** The listener ends the session once its handshake is answered, so the call settles by itself. */
function openSession(leg: number): Promise<Asked> {
  return ask({ type: 'executeWebSocketRequest', draft: sessionDraft(leg), sendId: `wire-session-${leg}` });
}

/** The one frame of `type` among those a call sent up. */
function handed(asked: Asked, type: string): FrameUp {
  const frames = asked.sent.filter((frame) => frame.type === type);
  expect(frames).toHaveLength(1);
  return frames[0];
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  rig = http.createServer((request, response) => {
    reached.push(reachedWith(request));
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end('{}');
  });
  rig.on('upgrade', (request, socket) => {
    reached.push(reachedWith(request));
    const accept = createHash('sha1')
      .update(`${request.headers['sec-websocket-key']}${WEBSOCKET_ACCEPT_TEXT}`)
      .digest('base64');
    socket.on('error', () => {});
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    socket.end(NORMAL_CLOSURE);
  });
  await new Promise<void>((resolve) => rig.listen(0, '127.0.0.1', resolve));
  rigPort = (rig.address() as AddressInfo).port;

  // The first write mints the server's workspace; the secret is a variable of it.
  server = await startServedServer({ port: SERVER_PORT, label: 'arrival-trust-wire' });
  await server.callTool('requests_save', {
    request: {
      name: 'arrival trust: the wire spec’s seed',
      method: 'GET',
      url: `http://127.0.0.1:${rigPort}/echo`,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  });
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();
  workspaceId = listed.workspaces[0].id;
  await server.callTool('variables_set', { name: SECRET_NAME, value: SECRET_VALUE, type: 'secret', workspaceId });

  // John is the server's admin too: a server with none draws the setup card, not the sign-in form.
  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: JOHN.name,
      email: JOHN.email,
      password: JOHN.password,
      grants: [{ workspaceId, role: 'owner' }],
    },
  ]);
  const admitted = created.payload as { ok: boolean; error?: string; userId?: string };
  expect(admitted.ok, admitted.error).toBe(true);
  const [promoted] = await server.adminOverWire([
    { type: 'oh.daemon.users.setDaemonAdmin', userId: admitted.userId, allowed: true },
  ]);
  expect((promoted.payload as { ok: boolean }).ok).toBe(true);

  // The first wire opened inside the sign-in; a reload opens one whose every frame is kept.
  page = await signInOnNewDevice(browser, server.origin, JOHN);
  page.on('websocket', (socket) => {
    socket.on('framesent', (frame) => {
      const text = String(frame.payload);
      framesUpText.push(text);
      try {
        framesUp.push(JSON.parse(text) as FrameUp);
      } catch {
        framesUp.push({});
      }
    });
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Settings menu' })).toBeVisible({ timeout: 10_000 });

  // The workspace stands held on this device, and its secret has come down, before a leg reads either.
  await expect
    .poll(() => storedInTab(page, [`oh.ws.${workspaceId}.arrivalTrust`]), { timeout: 15_000 })
    .toEqual([{ workspaceHeld: true, heldCollections: [] }]);
  await expect
    .poll(
      async () => {
        const [kept] = await storedInTab(page, [`oh.ws.${workspaceId}.workspaceVars`]);
        return (kept as { variables?: Array<{ name: string }> } | null)?.variables?.map((variable) => variable.name);
      },
      { timeout: 15_000 },
    )
    .toContain(SECRET_NAME);
});

test.afterAll(async () => {
  await page?.context().close();
  await server?.stop();
  rig?.closeAllConnections();
  rig?.close();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('W1 — a held tab’s Send hands its server the reference as written and no header of the script’s', async () => {
  const asked = await send(1);

  expect(asked.answer.success, asked.answer.error).toBe(true);
  expect(asked.answer.snapshot?.status).toBe(200);
  expect(asked.answer.snapshot?.heldBack).toEqual({
    scripts: [{ kind: 'pre-request', level: 'request', uid: 'wire-send-1', name: SEND_NAME }],
  });
  expect(asked.answer.snapshot?.sentAsWritten).toEqual([NOT_READ]);

  const frame = handed(asked, 'delegateRequest');
  expect(frame.request?.url).toBe(`http://127.0.0.1:${rigPort}/echo?leg=1&t=${AS_WRITTEN}`);
  expect(headerOf(frame, 'x-secret')).toBe(AS_WRITTEN);
  expect(headerOf(frame, 'x-from-script')).toBeNull();
  // Nothing the tab sent meanwhile, on any frame, carries the secret.
  expect(asked.sentText.join('\n')).not.toContain(SECRET_VALUE);

  expect(asked.reached).toEqual([{ url: `/echo?leg=1&t=${AS_WRITTEN}`, secret: AS_WRITTEN, script: null }]);
});

test('W2 — a held tab’s WebSocket session opens its server’s socket on the reference as written, its hook not run', async () => {
  const asked = await openSession(2);

  expect(asked.answer.success, asked.answer.error).toBe(true);
  expect(asked.answer.snapshot?.outcome).toEqual({ kind: 'connected' });
  expect(asked.answer.snapshot?.heldBack).toEqual({
    scripts: [{ kind: 'ws-before-connect', level: 'request', uid: 'wire-session-2', name: SESSION_NAME }],
  });
  expect(asked.answer.snapshot?.sentAsWritten).toEqual([NOT_READ]);

  const frame = handed(asked, 'delegateWsOpen');
  expect(frame.request?.url).toBe(`ws://127.0.0.1:${rigPort}/live?leg=2&t=${AS_WRITTEN}`);
  expect(headerOf(frame, 'x-secret')).toBe(AS_WRITTEN);
  expect(headerOf(frame, 'x-from-script')).toBeNull();
  expect(asked.sentText.join('\n')).not.toContain(SECRET_VALUE);

  expect(asked.reached).toEqual([{ url: `/live?leg=2&t=${AS_WRITTEN}`, secret: AS_WRITTEN, script: null }]);
});

test('W3 — trusted, the same Send carries the secret’s value and the script’s header, and says nothing of a hold', async () => {
  await trustWorkspacesJoined(page, [workspaceId]);
  const asked = await send(3);

  expect(asked.answer.success, asked.answer.error).toBe(true);
  expect(asked.answer.snapshot?.status).toBe(200);
  expect(asked.answer.snapshot?.heldBack).toBeUndefined();
  expect(asked.answer.snapshot?.sentAsWritten).toBeUndefined();

  const frame = handed(asked, 'delegateRequest');
  expect(frame.request?.url).toBe(`http://127.0.0.1:${rigPort}/echo?leg=3&t=${SECRET_VALUE}`);
  expect(headerOf(frame, 'x-secret')).toBe(SECRET_VALUE);
  expect(headerOf(frame, 'x-from-script')).toBe('ran');

  expect(asked.reached).toEqual([{ url: `/echo?leg=3&t=${SECRET_VALUE}`, secret: SECRET_VALUE, script: 'ran' }]);
});

test('W4 — trusted, the same session’s handshake carries the secret’s value and the hook’s header', async () => {
  const asked = await openSession(4);

  expect(asked.answer.success, asked.answer.error).toBe(true);
  expect(asked.answer.snapshot?.outcome).toEqual({ kind: 'connected' });
  expect(asked.answer.snapshot?.heldBack).toBeUndefined();
  expect(asked.answer.snapshot?.sentAsWritten).toBeUndefined();

  const frame = handed(asked, 'delegateWsOpen');
  expect(frame.request?.url).toBe(`ws://127.0.0.1:${rigPort}/live?leg=4&t=${SECRET_VALUE}`);
  expect(headerOf(frame, 'x-secret')).toBe(SECRET_VALUE);
  expect(headerOf(frame, 'x-from-script')).toBe('ran');

  expect(asked.reached).toEqual([{ url: `/live?leg=4&t=${SECRET_VALUE}`, secret: SECRET_VALUE, script: 'ran' }]);
});
