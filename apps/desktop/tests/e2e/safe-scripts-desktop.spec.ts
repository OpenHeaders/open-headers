/**
 * What the desktop app's Safe window keeps a script from — held in the
 * BUILT app, since only a real window has a page policy and a network
 * stack to refuse with. A scripted send from the workbench runs its
 * script in the hidden Safe window; a rig this spec hosts (an HTTP
 * listener and a datagram socket, both on loopback) hears whatever got
 * out.
 *
 *   W1  A script starts a worker from a file on the machine: the page's
 *       policy refuses the worker, and the file's code reaches nothing.
 *   W2  A script opens a peer connection toward the rig's socket: no
 *       datagram arrives.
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

test('W1 — a script that starts a worker from a file is refused by the page’s policy, and the file’s code reaches nothing', async () => {
  // A worker started from a file inherits no policy of the page that
  // started it: left to start, this one reaches the rig.
  const workerFile = path.join(scratchDir, 'from-a-file.js');
  await writeFile(
    workerFile,
    `fetch(${JSON.stringify(`${rigUrl}?by=worker`)}, { mode: 'no-cors' }).then(
  () => postMessage('reached the rig'),
  () => postMessage('reached nothing'),
);`,
  );

  const pre = await runBeforeSend(`
const said = await new Promise((resolve) => {
  document.addEventListener(
    'securitypolicyviolation',
    (event) => resolve('refused by ' + event.effectiveDirective),
    { once: true },
  );
  const worker = new Worker(${JSON.stringify(pathToFileURL(workerFile).href)});
  worker.onmessage = (event) => resolve('the worker ran and ' + event.data);
});
console.log(said);`);
  expect(pre.error ?? null).toBeNull();
  expect(pre.consoleLog.map((entry) => entry.args)).toEqual([['refused by worker-src']]);
  expect(heardByRig.filter((url) => url.includes('by=worker'))).toEqual([]);
});

test('W2 — a script’s peer connection sends no datagram', async () => {
  // No page policy holds a peer connection's datagrams: the window
  // itself keeps one off plain datagrams.
  const pre = await runBeforeSend(`
const peer = new RTCPeerConnection({ iceServers: [{ urls: ${JSON.stringify(stunAddress)} }] });
peer.createDataChannel('out');
await peer.setLocalDescription(await peer.createOffer());
await new Promise((resolve) => setTimeout(resolve, ${GATHERING_MS}));
peer.close();
console.log('gathered');`);
  expect(pre.error ?? null).toBeNull();
  expect(pre.consoleLog.map((entry) => entry.args)).toEqual([['gathered']]);
  expect(datagrams).toBe(0);
});
