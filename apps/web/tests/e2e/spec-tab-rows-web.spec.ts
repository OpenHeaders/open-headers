/**
 * An HTTP request's Spec tab on a served tab: the rows every kind's Spec
 * tab has, on a kind with no server to ask for a definition. A spawned
 * headless server serves the built web app; two headless browser
 * profiles sign in to it.
 *
 *   S1  An owner's Spec tab holds the spec box and, on one line under
 *       it, the import as a link and the spec made here; nothing is read
 *       from a spec yet, so no rule stands.
 *   S2  "Create an OpenAPI spec" lists the versions; a row makes that
 *       version's starter and opens its tab; back on the request the box
 *       names it and what the tab reads from it stands under the rule;
 *       saved, the link holds across a reload.
 *   S3  "Import an OpenAPI file…" makes a spec of a picked file under
 *       the file's name and links it; a file of another format is
 *       refused with the reason and the box keeps its spec.
 *   S4  A read-only member's Spec tab holds the box alone.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  collapseRightSidebar,
  type InvitedPerson,
  openRequest,
  showRequestsView,
  signInOnNewDevice,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 25137;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

const BOOKS_FILE = {
  name: 'books.yaml',
  mimeType: 'application/yaml',
  buffer: Buffer.from('openapi: 3.0.3\ninfo:\n  title: Books\n  version: "1"\npaths: {}\n'),
};
const EVENTS_FILE = {
  name: 'events.yaml',
  mimeType: 'application/yaml',
  buffer: Buffer.from('asyncapi: 3.0.0\ninfo:\n  title: Events\n  version: "1"\n'),
};

let server: ServedServer;
let owner: Page;
let member: Page;
let requestUid: string;

const visible = (page: Page, testId: string): Locator => page.getByTestId(testId).filter({ visible: true });

/** The request's Spec tab — the editor's own, never a document tab. */
async function showSpecTab(page: Page): Promise<void> {
  await openRequest(page, requestUid);
  await page.getByRole('tab', { name: 'Spec', exact: true }).filter({ visible: true }).first().click();
  await expect(visible(page, 'request-spec-tab')).toHaveCount(1);
}

/** Press the import link and answer the browser's own file dialog. */
async function importFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await visible(page, 'request-spec-tab-import').click();
  await (await chooser).setFiles(file);
}

/** One admin call that must succeed; its payload. */
async function admin(call: Record<string, unknown>): Promise<{ ok: boolean; error?: string; userId?: string }> {
  const [answer] = await server.adminOverWire([call]);
  const payload = answer.payload as { ok: boolean; error?: string; userId?: string };
  expect(payload.ok, payload.error).toBe(true);
  return payload;
}

async function signIn(browser: Browser, person: InvitedPerson): Promise<Page> {
  const page = await signInOnNewDevice(browser, server.origin, person);
  await showRequestsView(page);
  await collapseRightSidebar(page);
  return page;
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  // The first write mints the server's workspace: the request both people open.
  server = await startServedServer({ port: SERVER_PORT, label: 'spec-tab-rows' });
  const saved = (await server.callTool('requests_save', {
    request: {
      name: 'spec tab rows: plain',
      method: 'GET',
      url: '{{baseUrl}}/notes',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  })) as { request: { uid: string } };
  requestUid = saved.request.uid;
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();
  const workspaceId = listed.workspaces[0].id;

  // John is the server's admin too: a server with none draws the setup card, not the sign-in form.
  const john = await admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId, role: 'owner' }],
  });
  await admin({ type: 'oh.daemon.users.setDaemonAdmin', userId: john.userId, allowed: true });
  await admin({
    type: 'oh.daemon.users.create',
    displayName: JANE.name,
    email: JANE.email,
    password: JANE.password,
    grants: [{ workspaceId, role: 'viewer' }],
  });

  owner = await signIn(browser, JOHN);
  member = await signIn(browser, JANE);
});

test.afterAll(async () => {
  await owner?.context().close();
  await member?.context().close();
  await server?.stop();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('S1 — an owner’s Spec tab holds the box and, on one line, the import as a link and the spec made here', async () => {
  await showSpecTab(owner);

  await expect(visible(owner, 'request-spec-select-box')).toContainText('Link an OpenAPI spec…');
  await expect(visible(owner, 'request-spec-tab-import')).toHaveText('Import an OpenAPI file…');
  await expect(visible(owner, 'request-spec-tab-or')).toHaveText('or');
  await expect(visible(owner, 'request-spec-tab-second')).toHaveText('Create an OpenAPI spec');
  await expect(visible(owner, 'request-spec-tab-from-spec')).toHaveCount(0);
});

test('S2 — Create an OpenAPI spec lists the versions; a row makes its starter and opens its tab; the request links it, and the link holds once saved', async () => {
  await visible(owner, 'request-spec-tab-create').click();
  const versions = owner.locator('.ant-dropdown').filter({ visible: true }).getByRole('menuitem');
  await expect(versions).toHaveText([/OpenAPI 3\.2/, /OpenAPI 3\.1/, /OpenAPI 3\.0/, /OpenAPI 2\.0/]);
  await versions.filter({ hasText: 'OpenAPI 3.0' }).click();
  // The made spec's own tab stands in front, its starter the first thing to read.
  const toolbar = visible(owner, 'spec-toolbar');
  await expect(toolbar.getByTestId('spec-format')).toHaveText('OpenAPI 3.0');

  await showSpecTab(owner);
  await expect(visible(owner, 'request-spec-select-box')).toContainText('New Specification');
  await expect(visible(owner, 'request-spec-tab-from-spec')).toHaveText('FROM THE SPEC');
  // The starter writes the request's own path: the tab pairs the request with its operation.
  await expect(visible(owner, 'request-spec-operation')).toHaveCount(1);

  await owner.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first().click();
  await owner
    .getByRole('button', { name: /Saved$/ })
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible' });
  await owner.reload();
  await showRequestsView(owner);
  await showSpecTab(owner);
  await expect(visible(owner, 'request-spec-select-box')).toContainText('New Specification');
});

test('S3 — Import an OpenAPI file… makes a spec of the picked file and links it; a file of another format is refused', async () => {
  await importFile(owner, BOOKS_FILE);
  await expect(visible(owner, 'request-spec-select-box')).toContainText('books');
  await expect(visible(owner, 'request-spec-select-box')).toContainText('OpenAPI 3.0');

  await importFile(owner, EVENTS_FILE);
  await expect(owner.getByText('That file is not an OpenAPI document.')).toBeVisible();
  await expect(visible(owner, 'request-spec-select-box')).toContainText('books');
});

test('S4 — a read-only member’s Spec tab holds the box alone', async () => {
  await showSpecTab(member);

  await expect(visible(member, 'request-spec-select-box')).toHaveCount(1);
  await expect(visible(member, 'request-spec-tab-import')).toHaveCount(0);
  await expect(visible(member, 'request-spec-tab-second')).toHaveCount(0);
  await expect(visible(member, 'request-spec-tab-ways')).toHaveCount(0);
});
