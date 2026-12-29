/**
 * A script in the served tab's rooms — the tab is a context, so a
 * request's script runs IN the browser tab its server serves: in an
 * engine of its own, on a worker inside the tab's sandboxed frame. A
 * spawned headless server serves the built web app; a headless browser
 * signs in to it; a small HTTP rig this spec hosts answers each send
 * with the headers it was sent.
 *
 * What only a browser has is held here, in the built tab, and in more
 * than one engine (the config's projects): the frame's policy, a worker
 * from a blob inside an opaque frame, hashing by the frame's page for
 * its workers, the end of a worker under a script no deadline reaches,
 * and the words a thread says when its own stack runs out.
 *
 *   R1  No frame stands in a tab that ran no script. The first script
 *       mounts the sandbox document inline, under its policy, and runs.
 *   R2  A script hashes and signs: a digest and an HMAC signature read
 *       their published values.
 *   R3  A script inside a built-in nothing can stop is ended a second
 *       behind its time; a send beside it runs meanwhile, and the next.
 *   R4  A script that goes too deep reads that its calls went too deep,
 *       or the engine's own error, never a fault of the host's side; the
 *       next script runs.
 *   R5  The frame itself loads nothing and builds no code: an image, a
 *       font and a text handed to a timer, tried from inside it, are
 *       each refused by its policy.
 *   R6  The script editor says what the room has not: a use of `Intl`
 *       is underlined with its sentence.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { DEFAULT_SCRIPT_TIMEOUT_MS, SCRIPT_SANDBOX_DOCUMENT_CSP } from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { ROOM_FRAME_TEST_ID } from '@openheaders/oracle-host-browser/live/room-frame-link';
import { ROOM_FAILED, STACK_RAN_OUT } from '@openheaders/script-room/run-result';
import { engineStackRanOut } from '@openheaders/script-room/stack-ran-out';
import { KILL_BEHIND_MS } from '@openheaders/script-room/threaded-runs';
import { expect, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  collapseRightSidebar,
  type InvitedPerson,
  invokeTab,
  openRequest,
  showRequestsView,
  signInOnNewDevice,
  trustWorkspacesJoined,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 23337;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

let server: ServedServer;
let rig: http.Server;
let rigUrl: string;
let page: Page;
let editorRequestUid: string;

interface ScriptOutcome {
  succeeded: boolean;
  error?: { name: string; message: string };
  assertions?: Array<{ name: string; passed: boolean }>;
  consoleLog: Array<{ level: string; args: string[] }>;
  durationMs: number;
}

interface SentSnapshot {
  error: string | null;
  status: number;
  body: string;
  scripts?: { mode?: string; preRequest?: ScriptOutcome; postResponse?: ScriptOutcome };
}

/** Answers every request with the headers it was sent, on a port of its own. */
async function startEchoRig(): Promise<http.Server> {
  const echo = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ headers: req.headers }));
  });
  await new Promise<void>((resolve) => echo.listen(0, '127.0.0.1', resolve));
  return echo;
}

let sends = 0;

/** One send from the tab with these scripts around it; the wire answered, and the scripts' outcomes came back. */
async function sendScripted(scripts: {
  preRequestScript?: string;
  postResponseScript?: string;
}): Promise<SentSnapshot> {
  sends += 1;
  const result = await invokeTab<{ success: boolean; error?: string; snapshot?: SentSnapshot }>(page, {
    type: 'executeRequest',
    draft: {
      schemaVersion: 5,
      uid: `script-rooms-${sends}`,
      path: `requests/script-rooms/send-${sends}`,
      name: 'script rooms e2e',
      method: 'GET',
      url: rigUrl,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
      ...scripts,
    },
  });
  expect(result.success, result.error).toBe(true);
  const snapshot = result.snapshot;
  if (snapshot === undefined) throw new Error('the send answered with no snapshot');
  expect(snapshot.error ?? null).toBeNull();
  expect(snapshot.status).toBe(200);
  return snapshot;
}

/** The pre-request script's outcome of one send. */
async function runBeforeSend(source: string): Promise<ScriptOutcome> {
  const pre = (await sendScripted({ preRequestScript: source })).scripts?.preRequest;
  if (pre === undefined) throw new Error('the send carries no pre-request outcome');
  return pre;
}

function roomsFrame() {
  return page.getByTestId(ROOM_FRAME_TEST_ID);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  rig = await startEchoRig();
  rigUrl = `http://127.0.0.1:${(rig.address() as AddressInfo).port}/echo`;

  // The first write mints the server's workspace: the request the editor leg opens.
  server = await startServedServer({ port: SERVER_PORT, label: 'script-rooms' });
  const saved = (await server.callTool('requests_save', {
    request: {
      name: 'script rooms: editor',
      method: 'GET',
      url: rigUrl,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  })) as { request: { uid: string } };
  editorRequestUid = saved.request.uid;
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();

  // John is the server's admin too: a server with none draws the setup card, not the sign-in form.
  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: JOHN.name,
      email: JOHN.email,
      password: JOHN.password,
      grants: [{ workspaceId: listed.workspaces[0].id, role: 'owner' }],
    },
  ]);
  const admitted = created.payload as { ok: boolean; error?: string; userId?: string };
  expect(admitted.ok, admitted.error).toBe(true);
  const [promoted] = await server.adminOverWire([
    { type: 'oh.daemon.users.setDaemonAdmin', userId: admitted.userId, allowed: true },
  ]);
  expect((promoted.payload as { ok: boolean }).ok).toBe(true);

  page = await signInOnNewDevice(browser, server.origin, JOHN);
  // The server's workspace arrived on this device: it runs no script here until John trusts it.
  await trustWorkspacesJoined(page, [listed.workspaces[0].id]);
  await showRequestsView(page);
  await collapseRightSidebar(page);
});

test.afterAll(async () => {
  await page?.context().close();
  await server?.stop();
  rig?.closeAllConnections();
  rig?.close();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('R1 — no frame stands in a tab that ran no script; the first script mounts the sandbox document inline, under its policy, and runs', async () => {
  await expect(roomsFrame()).toHaveCount(0);

  const snapshot = await sendScripted({
    preRequestScript: "oh.setHeader('x-from-script', 'in the room');",
    postResponseScript: [
      'const echoed = JSON.parse(oh.response.body);',
      "await oh.test('the script header reached the wire', () => {",
      "  oh.expect(echoed.headers['x-from-script']).toBe('in the room');",
      '});',
    ].join('\n'),
  });
  expect(snapshot.scripts?.mode).toBe('safe');
  expect(snapshot.scripts?.preRequest?.succeeded).toBe(true);
  expect(snapshot.scripts?.postResponse?.assertions).toEqual([
    expect.objectContaining({ name: 'the script header reached the wire', passed: true }),
  ]);

  const frame = roomsFrame();
  await expect(frame).toHaveCount(1);
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
  expect(await frame.getAttribute('src')).toBeNull();
  expect(await frame.getAttribute('srcdoc')).toContain(
    `<meta http-equiv="Content-Security-Policy" content="${SCRIPT_SANDBOX_DOCUMENT_CSP}">`,
  );
});

test('R2 — a script hashes and signs: a digest and an HMAC signature read their published values', async () => {
  // A room's worker is given hashing by no browser alike: the frame's
  // page computes for it, which only a built tab shows.
  const pre = await runBeforeSend(`
const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
const text = (value) => new TextEncoder().encode(value);
console.log(hex(await crypto.subtle.digest('SHA-256', text('abc'))));
const key = await crypto.subtle.importKey('raw', text('Jefe'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const signature = await crypto.subtle.sign('HMAC', key, text('what do ya want for nothing?'));
console.log(hex(signature));
console.log(await crypto.subtle.verify('HMAC', key, signature, text('what do ya want for nothing?')));`);
  expect(pre.error ?? null).toBeNull();
  expect(pre.consoleLog.map((entry) => entry.args)).toEqual([
    ['ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'],
    ['true'],
  ]);
});

test('R3 — a script inside a built-in nothing can stop is ended a second behind its time, the sends beside and after it running', async () => {
  // A room ends a script at its time between the engine's steps. Inside
  // one long built-in there is no step, so the room's worker is ended
  // under the script instead, a second later. Left alone this search
  // takes minutes: an answer at all is the worker's end.
  const WELL_BEFORE_THE_SEARCH_ENDS_BY_ITSELF_MS = 30_000;
  test.setTimeout(60_000);
  let stuckAnswered = false;
  const stuck = runBeforeSend(`
    await oh.variables.set('e2e_went_into_the_search', 'yes');
    'x'.repeat(2 ** 24).indexOf('x'.repeat(2 ** 12) + 'y');
  `).finally(() => {
    stuckAnswered = true;
  });

  // A send beside it runs meanwhile: its script reads what the stuck
  // one wrote on its way in.
  await expect
    .poll(async () => {
      const beside = await runBeforeSend(`console.log(await oh.variables.get('e2e_went_into_the_search'));`);
      return beside.consoleLog.map((entry) => entry.args);
    })
    .toEqual([['yes']]);
  expect(stuckAnswered).toBe(false);

  const pre = await stuck;
  expect(pre.succeeded).toBe(false);
  expect(pre.error?.message).toBe(outlastedItsTime(DEFAULT_SCRIPT_TIMEOUT_MS));
  // A timer may fire up to a millisecond before its delay by the precise clock.
  expect(pre.durationMs).toBeGreaterThanOrEqual(DEFAULT_SCRIPT_TIMEOUT_MS + KILL_BEHIND_MS - 1);
  expect(pre.durationMs).toBeLessThan(WELL_BEFORE_THE_SEARCH_ENDS_BY_ITSELF_MS);

  expect((await runBeforeSend(`console.log('after the worker ended');`)).succeeded).toBe(true);
});

test('R4 — a script that goes too deep reads that its calls went too deep, or the engine’s own error, never a fault of the host’s side', async () => {
  // A browser gives a worker no stack of a chosen size, so the worker's
  // own stack may run out under the engine before the engine's does:
  // which of the two comes first is the browser's, and each is the
  // script's own stop. No call here is a tail call.
  const pre = await runBeforeSend('const deeper = (depth) => deeper(depth + 1) + 1; deeper(0);');
  expect(pre.succeeded).toBe(false);
  const read = pre.error ?? { name: '', message: '' };
  expect(read.message).not.toBe(ROOM_FAILED);
  const stackSaid = read.name === 'Error' && read.message === STACK_RAN_OUT;
  expect(stackSaid || engineStackRanOut(read.name, read.message), JSON.stringify(read)).toBe(true);

  expect((await runBeforeSend(`console.log('after the stack ran out');`)).succeeded).toBe(true);
});

test('R5 — the frame loads nothing and builds no code: an image, a font and run-time code tried from inside it are refused', async () => {
  // The wall behind the engine: whatever ran on the frame's own page
  // could load nothing and build no code. The TEST tries, from inside
  // the frame the tab mounted: the document's policy refuses the image,
  // the font and a text handed to a timer (a `new Function` tried here
  // would be the debugger's own evaluation, which no page policy
  // holds). The frame reports each refusal; the rig answers no image,
  // so a load that fails says nothing by itself.
  const mounted = await (await roomsFrame().elementHandle())?.contentFrame();
  if (!mounted) throw new Error("the script rooms' frame has no content frame");
  const came = await mounted.evaluate(async (target) => {
    const refused: string[] = [];
    document.addEventListener('securitypolicyviolation', (event) => refused.push(event.effectiveDirective));
    const image = new Image();
    const imageSettled = new Promise((resolve) => {
      image.onload = () => resolve('loaded');
      image.onerror = () => resolve('failed');
    });
    image.src = `${target}?leak=image`;
    await imageSettled;
    try {
      await new FontFace('leak', `url(${target}?leak=font)`).load();
    } catch {}
    const scope = globalThis as { ohE2eRanFromText?: boolean };
    setTimeout('globalThis.ohE2eRanFromText = true', 0);
    await new Promise((resolve) => setTimeout(resolve, 100));
    return { refused, ranFromText: scope.ohE2eRanFromText === true };
  }, rigUrl);
  expect(came.refused).toContain('img-src');
  expect(came.refused).toContain('font-src');
  expect(came.refused).toContain('script-src');
  expect(came.ranFromText).toBe(false);
});

test('R6 — the script editor says what the room has not: a use of Intl is underlined with its sentence', async () => {
  await openRequest(page, editorRequestUid);
  await page
    .getByRole('tab', { name: /Scripts/ })
    .filter({ visible: true })
    .first()
    .click();
  // One line, inserted whole: typed keys would meet the editor's own bracket and indent rules.
  await page.locator('.monaco-editor').filter({ visible: true }).first().click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.insertText(`const made = new Intl.NumberFormat('en'); const text = 'Intl'; // Intl`);
  await page.keyboard.press('Escape');

  const underline = page.locator('.monaco-editor .squiggly-warning').filter({ visible: true });
  await expect(underline).toHaveCount(1);
  await page
    .locator('.monaco-editor .view-line span')
    .filter({ hasText: /^Intl$/ })
    .first()
    .hover();
  await expect(page.locator('.monaco-hover').filter({ visible: true }).first()).toContainText(
    'A script has no Intl here.',
  );
});
