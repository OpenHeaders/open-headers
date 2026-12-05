/**
 * What the desktop app's Safe window keeps a script from — held in the
 * BUILT app, since only a real window has a page policy and a network
 * stack to refuse with. A scripted send from the workbench runs its
 * script in an engine's room, on a worker inside the hidden Safe
 * window: the script has the engine's names and none of the page's. So
 * each wall of the page is tried by the spec FROM THE PAGE ITSELF, as
 * whatever got past the engine would meet it; a rig this spec hosts (an
 * HTTP listener and a datagram socket, both on loopback) hears whatever
 * got out.
 *
 *   W1  A script holds none of the page's names. The page's policy
 *       refuses a worker started from a file on the machine, and code
 *       made from a text; the file's code reaches nothing.
 *   W2  A peer connection made on the page sends no datagram toward the
 *       rig's socket.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop` first. It
 * dials no playground and shows no window: the app starts hidden, as
 * from a login item, and the workbench is driven by its bridge alone.
 */

import { createSocket, type Socket } from 'node:dgram';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { type ElectronApplication, expect, type Page, test } from '@playwright/test';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: off every prior suite's ports.
const DAEMON_PORT = 23737;
// A peer connection asks its servers as soon as it gathers; left free,
// its first datagrams arrive well inside this.
const GATHERING_MS = 1500;
// A worker left to start fetches the rig on loopback well inside this.
const WORKER_MS = 500;

let electronApp: ElectronApplication;
let workbench: Page;
let scratchDir: string;
let rig: http.Server;
let rigUrl: string;
let datagramSocket: Socket;
let stunAddress: string;

const heardByRig: string[] = [];
let datagrams = 0;

interface ScriptOutcome {
  succeeded: boolean;
  error?: { name: string; message: string };
  consoleLog: Array<{ level: string; args: string[] }>;
}

interface SentSnapshot {
  error: string | null;
  status: number;
  scripts?: { mode?: string; preRequest?: ScriptOutcome } | null;
}

async function invoke<T>(message: Record<string, unknown>): Promise<T> {
  return (await workbench.evaluate(async (msg) => {
    const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
    return await bridge.invoke(msg);
  }, message)) as T;
}

let sends = 0;

/** The Safe window's page. The window stands from the first script on, and for a while after the last. */
async function roomsPage(): Promise<Page> {
  const isRoomsPage = (page: Page): boolean => page.url().endsWith('/sandbox.html');
  await expect.poll(() => electronApp.windows().some(isRoomsPage)).toBe(true);
  const page = electronApp.windows().find(isRoomsPage);
  if (page === undefined) throw new Error("the script rooms' window is gone");
  return page;
}

/** One send from the workbench with this script ahead of it; the script's outcome, run in the Safe window. */
async function runBeforeSend(source: string): Promise<ScriptOutcome> {
  sends += 1;
  const result = await invoke<{ success: boolean; error?: string; snapshot?: SentSnapshot }>({
    type: 'executeRequest',
    draft: {
      schemaVersion: 5,
      uid: `safe-scripts-${sends}`,
      path: `requests/safe-scripts/send-${sends}`,
      name: 'safe scripts e2e',
      method: 'GET',
      url: rigUrl,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
      preRequestScript: source,
    },
  });
  expect(result.success, result.error).toBe(true);
  const snapshot = result.snapshot;
  if (snapshot === undefined) throw new Error('the send answered with no snapshot');
  expect(snapshot.error ?? null).toBeNull();
  expect(snapshot.status).toBe(200);
  expect(snapshot.scripts?.mode).toBe('safe');
  const pre = snapshot.scripts?.preRequest;
  if (pre === undefined) throw new Error('the send carries no pre-request outcome');
  return pre;
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(120_000);
  scratchDir = await mkdtemp(path.join(tmpdir(), 'oh-safe-scripts-e2e-'));

  rig = http.createServer((req, res) => {
    heardByRig.push(req.url ?? '');
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{}');
  });
  await new Promise<void>((resolve) => rig.listen(0, '127.0.0.1', resolve));
  rigUrl = `http://127.0.0.1:${(rig.address() as AddressInfo).port}/echo`;

  datagramSocket = createSocket('udp4');
  datagramSocket.on('message', () => {
    datagrams += 1;
  });
  await new Promise<void>((resolve) => datagramSocket.bind(0, '127.0.0.1', resolve));
  stunAddress = `stun:127.0.0.1:${datagramSocket.address().port}`;

  const userData = path.join(scratchDir, 'profile');
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: { 'oh.settings.user': { 'backend.bindPort': DAEMON_PORT } },
      secrets: {},
    }),
  );
  electronApp = await launchDesktopApp(APP_ROOT, userData, {}, ['--hidden']);
  workbench = await electronApp.firstWindow();
  await expect
    .poll(
      async () => {
        try {
          const res = await invoke<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' });
          return typeof res.activeWorkspaceId === 'string';
        } catch {
          return false;
        }
      },
      { timeout: 45_000 },
    )
    .toBe(true);
});

test.afterAll(async () => {
  await electronApp?.close();
  rig?.closeAllConnections();
  rig?.close();
  datagramSocket?.close();
  if (scratchDir) await rm(scratchDir, { recursive: true, force: true });
});

test('W1 — a script holds none of the page’s names, and the page itself refuses a worker from a file and code from a text', async () => {
  const pre = await runBeforeSend(`
const held = ['window', 'document', 'Worker', 'fetch', 'XMLHttpRequest', 'WebSocket', 'RTCPeerConnection'];
console.log(held.filter((name) => name in globalThis).join(',') || 'none of them');`);
  expect(pre.error ?? null).toBeNull();
  expect(pre.consoleLog.map((entry) => entry.args)).toEqual([['none of them']]);

  // A worker started from a file inherits no policy of the page that
  // started it: left to start, this one reaches the rig. A `new
  // Function` tried here would be the debugger's own evaluation, which
  // no page policy holds: a text handed to a timer is the page's own.
  const workerFile = path.join(scratchDir, 'from-a-file.js');
  await writeFile(
    workerFile,
    `fetch(${JSON.stringify(`${rigUrl}?by=worker`)}, { mode: 'no-cors' }).then(
  () => postMessage('reached the rig'),
  () => postMessage('reached nothing'),
);`,
  );
  const came = await (await roomsPage()).evaluate(
    async ({ workerAddress, waitMs }) => {
      const refused: string[] = [];
      document.addEventListener('securitypolicyviolation', (event) => refused.push(event.effectiveDirective));
      let workerSaid = 'nothing';
      const worker = new Worker(workerAddress);
      worker.onmessage = (event) => {
        workerSaid = `the worker ran and ${event.data}`;
      };
      const scope = globalThis as { ohE2eRanFromText?: boolean };
      setTimeout('globalThis.ohE2eRanFromText = true', 0);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      return { refused, workerSaid, ranFromText: scope.ohE2eRanFromText === true };
    },
    { workerAddress: pathToFileURL(workerFile).href, waitMs: WORKER_MS },
  );
  expect(came.workerSaid).toBe('nothing');
  expect(came.ranFromText).toBe(false);
  expect(came.refused).toContain('worker-src');
  expect(came.refused).toContain('script-src');
  expect(heardByRig.filter((url) => url.includes('by=worker'))).toEqual([]);
});

test('W2 — a peer connection made on the page itself sends no datagram', async () => {
  // No page policy holds a peer connection's datagrams: the window
  // itself keeps one off plain datagrams.
  expect((await runBeforeSend(`console.log('the window stands');`)).succeeded).toBe(true);
  await (await roomsPage()).evaluate(
    async ({ stun, gatheringMs }) => {
      const peer = new RTCPeerConnection({ iceServers: [{ urls: stun }] });
      peer.createDataChannel('out');
      await peer.setLocalDescription(await peer.createOffer());
      await new Promise((resolve) => setTimeout(resolve, gatheringMs));
      peer.close();
    },
    { stun: stunAddress, gatheringMs: GATHERING_MS },
  );
  expect(datagrams).toBe(0);
});
