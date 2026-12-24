/**
 * A person's own device — the BUILT desktop app joined to the BUILT
 * server as a member who only reads there, asked as that person at a
 * terminal asks it: through the BUILT command line
 * (`apps/cli/dist/cli.js`) pointed at the app, with the app's own token.
 *
 * The device leg of the suite whose server leg is
 * `apps/daemon/tests/unit/callers-built.test.ts`, on the same stand
 * (`apps/daemon/tests/built-server/`): the server's one workspace, what
 * its operator leaves there to ask about, and the six people — the
 * device is the viewer's. Asked of the server, a viewer is refused the
 * switch of the active environment and a send; on their own device both
 * are theirs, and every write to the workspace is still refused whole:
 * `oh`'s exit code 4 and the server's sentence.
 *
 * It starts the server on every address of this machine, a listener for
 * the send, and the app hidden on a scratch profile — no browser. A
 * hidden start is no promise of no window: one that comes up is not to
 * be pressed. The device joins by a record written through the page's
 * storage bridge, carrying the viewer's token at this machine's address
 * on a private network (on loopback a join reads the server as this
 * same device); a machine with no such address skips.
 *
 * NOT held: the sign-in through Settings and the server's own page — the
 * token here is one the server's operator minted for the person.
 *
 * The cases run in order. Requires builds: `pnpm --filter
 * @openheaders/desktop build` and `pnpm turbo build
 * --filter=@openheaders/daemon --filter=@openheaders/cli`.
 */

import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Page, test } from '@playwright/test';
import { type BuiltOh, builtOh, type OhRun } from '../../../daemon/tests/built-server/built-oh';
import {
  ENVIRONMENT,
  EVERY_FAMILY_ON,
  holdsNoWrite,
  NOT_EVERYONES,
  ohSays,
  PING_PATH,
  REQUEST,
  type Stand,
  standCallers,
  WORKFLOW,
} from '../../../daemon/tests/built-server/caller-legs';
import { type AskedRig, askedRig, ownPrivateAddress } from '../../../daemon/tests/built-server/rigs';
import { type BuiltServer, startBuiltServer } from '../../../daemon/tests/built-server/start';
import { type ToolsDoor, toolsDoor } from '../../../daemon/tests/built-server/tools-door';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: off every prior suite's ports.
const DEVICE_PORT = 24337;
const DEVICE_ORIGIN = `http://127.0.0.1:${DEVICE_PORT}`;

/** This machine's address on a private network: where the device joins the server. */
const NETWORK = ownPrivateAddress();

/** The page's bridge to the app, as the preload hands it over. */
interface Bridge {
  invoke(message: Record<string, unknown>): Promise<unknown>;
  storage: { set(write: { key: string; value: unknown }): Promise<unknown> };
}

type Kind = 'environments' | 'requests' | 'workflows' | 'rules';

interface Row {
  uid: string;
  name: string;
}

let target: AskedRig;
let outside: string;
let server: BuiltServer;
let stand: Stand;
let oh: BuiltOh;
let electronApp: ElectronApplication;
let workbench: Page;
let scratchDir: string;
/** The app's own token: bound to nobody, so its own person's. */
let ownToken: string;
/** The app's tools' door, as its own person. */
let device: ToolsDoor;

/** One command of `oh` against the app, as the device's own person. */
const ask = (...command: string[]): Promise<OhRun> => oh.run(DEVICE_ORIGIN, ownToken, ...command);

/** What the listener outside was asked for while `asking` ran. */
async function askedDuring(asking: () => Promise<OhRun>): Promise<{ run: OhRun; asked: string[] }> {
  const before = target.asked().length;
  const run = await asking();
  return { run, asked: target.asked().slice(before) };
}

/** A write to the server's workspace, refused whole: who only reads there writes nothing from their own device either. */
function expectRefusedTheWrite(run: OhRun): void {
  expect(run).toEqual({ exit: 4, lines: [ohSays(holdsNoWrite(stand.workspaceId))] });
}

/** What the device lists its own person of one kind in the server's workspace; nothing until the workspace is there. */
async function onTheDevice(kind: Kind): Promise<Row[]> {
  const asked = await device.askTool<Record<Kind, Row[]>>(`${kind}_list`, { workspaceId: stand.workspaceId });
  return 'answer' in asked ? asked.answer[kind] : [];
}

/** The secret of a token the app minted for its own person. */
function mintedSecret(minted: unknown): string {
  if (typeof minted === 'object' && minted !== null && 'secret' in minted && typeof minted.secret === 'string') {
    return minted.secret;
  }
  throw new Error(`the app minted no token: ${JSON.stringify(minted)}`);
}

test.describe.configure({ mode: 'serial' });

test.skip(NETWORK === null, 'this machine has no address on a private network for the device to join the server at');

test.beforeAll(async () => {
  test.setTimeout(120_000);
  target = await askedRig('127.0.0.1');
  outside = `http://127.0.0.1:${target.port}`;
  server = await startBuiltServer({ everyAddress: true, settings: EVERY_FAMILY_ON });
  stand = await standCallers(server, outside);
  oh = builtOh();

  scratchDir = await mkdtemp(path.join(tmpdir(), 'oh-own-device-e2e-'));
  const userData = path.join(scratchDir, 'profile');
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': {
          'mcp.enabled': true,
          'mcp.allowWrite': true,
          'mcp.allowExecute': true,
          ...EVERY_FAMILY_ON,
          'backend.bindPort': DEVICE_PORT,
          // The app reports nothing outward: the join below is a spec's.
          'telemetry.enabled': false,
          'telemetry.errorReports': false,
        },
      },
      secrets: {},
    }),
  );
  electronApp = await launchDesktopApp(APP_ROOT, userData, {}, ['--hidden']);
  workbench = await electronApp.firstWindow();

  // The app's own door answers 401 once its bind is up.
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(`${DEVICE_ORIGIN}/mcp`, { method: 'POST', body: '{}' })).status;
        } catch {
          return 0;
        }
      },
      { timeout: 45_000 },
    )
    .toBe(401);

  const minted = await workbench.evaluate(() =>
    (window as unknown as { oh: Bridge }).oh.invoke({ type: 'oh.daemon.tokens.mint', label: 'own-device e2e' }),
  );
  ownToken = mintedSecret(minted);
  device = toolsDoor(DEVICE_PORT, ownToken);
});

test.afterAll(async () => {
  await electronApp?.close();
  oh?.remove();
  await server?.stop();
  await target?.close();
  if (scratchDir) await rm(scratchDir, { recursive: true, force: true });
});

test("a record with the viewer's token joins the device: the server's workspace is its active one, with what the operator left", async () => {
  if (NETWORK === null) throw new Error('no address on a private network');
  const record = {
    id: randomUUID(),
    label: "The team's server",
    url: `ws://${NETWORK.address}:${server.port}`,
    authToken: stand.callers.viewer.token,
    autoConnect: true,
    enabled: true,
    addedAt: new Date().toISOString(),
    lastConnectedAt: null,
  };
  await workbench.evaluate(
    async (records) => {
      await (window as unknown as { oh: Bridge }).oh.storage.set({ key: 'oh.backends', value: records });
    },
    [record],
  );

  await expect
    .poll(
      async () =>
        (await device.callTool<{ activeWorkspaceId: string | null }>('workspaces_list', {})).activeWorkspaceId,
      { timeout: 30_000 },
    )
    .toBe(stand.workspaceId);
  await expect
    .poll(async () => (await onTheDevice('environments')).map((row) => row.name), { timeout: 30_000 })
    .toContain(ENVIRONMENT);
  await expect.poll(async () => (await onTheDevice('requests')).map((row) => row.name)).toContain(REQUEST);
  await expect.poll(async () => (await onTheDevice('workflows')).map((row) => row.uid)).toContain(stand.workflowUid);
  await expect.poll(async () => (await onTheDevice('rules')).map((row) => row.uid)).toContain(stand.ruleUid);
});

test('oh status counts every tool the device lists its own person, and names the secrets tier', async () => {
  const listed = await device.listedTools();

  const { exit, lines } = await ask('status');

  expect(exit).toBe(0);
  const tools = lines.find((line) => line.includes(' tools · tiers: '));
  expect(tools).toContain(`${listed.length} tools · tiers: `);
  expect(tools).toContain('secrets');
});

test("the device's own person is listed the tools that are not everyone's on a server", async () => {
  expect(await device.listedTools()).toEqual(expect.arrayContaining(NOT_EVERYONES));
});

test("oh env switch moves the device's active environment: on their own device the switch is the person's", async () => {
  const run = await ask('env', 'switch', ENVIRONMENT);

  expect(run.exit).toBe(0);
  expect(run.lines[0]).toContain(`active environment: ${ENVIRONMENT}`);
});

test('oh request send reaches the listener: their own device sends for who only reads the workspace', async () => {
  const { run, asked } = await askedDuring(() => ask('request', 'send', REQUEST, '--env', ENVIRONMENT));

  expect(run.exit).toBe(0);
  expect(run.lines[0]).toContain(`GET ${outside}${PING_PATH} → 200 OK`);
  expect(asked).toEqual([PING_PATH]);
});

test('oh workflow run is refused before the wire', async () => {
  const { run, asked } = await askedDuring(() => ask('workflow', 'run', WORKFLOW, '--env', ENVIRONMENT));

  expectRefusedTheWrite(run);
  expect(asked).toEqual([]);
});

test('oh workflow stop is refused: nobody without a Run has a Stop', async () => {
  expectRefusedTheWrite(await ask('workflow', 'stop', WORKFLOW));
});

test('oh rules toggle is refused', async () => {
  expectRefusedTheWrite(await ask('rules', 'toggle', stand.ruleUid, 'off'));
});

test('oh vars set is refused', async () => {
  expectRefusedTheWrite(await ask('vars', 'set', 'viewerWroteOnTheirDevice', '1'));
});
