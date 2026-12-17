/**
 * A rule that carries a secret manager's value acts from a page's first request
 * on, while the value is nowhere on disk: in the page, and on the wire by the
 * browser's own engine. Also when the page's opening is what wakes the worker.
 *
 * Requires the server's build: `pnpm turbo build --filter=@openheaders/daemon`.
 */

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { seedEncryptedBackendRegistry } from './fixtures/backend-seed';
import { type DesktopSecrets, startDesktopSecrets } from './fixtures/desktop-secrets';
import { launchExtensionContext } from './fixtures/launch-extension';
import { startTeamServer, type TeamServer } from './fixtures/team-server';
import { WorkbenchPage } from './pages/workbench-page';

const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
const DAEMON_PORT = 18251;
const DOMAIN = 'openheaders.io';
const SECRET = 's3cret-value-of-the-manager';

const on = (pattern: string) => [{ type: 'url-filter', values: [pattern] }];
const RULES = [
  {
    name: 'secret body',
    type: 'request-body',
    enabled: true,
    conditions: on('/secret'),
    action: { bodyType: 'static', resourceType: 'rest', requestBody: '{{vault.ApiToken}}' },
  },
  {
    name: 'secret header',
    type: 'header',
    enabled: true,
    conditions: on('/secret'),
    action: {
      requestHeaders: [{ operation: 'override', headerName: 'X-Secret', value: '{{vault.ApiToken}}' }],
      responseHeaders: [],
    },
  },
];

/** Sends from its first line on and goes on for a while; each reply says what reached the server. */
const PAGE = `<!doctype html><script>
window.asked = [];
const ask = () => {
  const at = Math.round(performance.now());
  fetch('/secret', { method: 'POST', body: 'plain' }).then((r) => r.json()).then((got) => asked.push({ at, took: Math.round(performance.now()) - at, ...got }));
  fetch('/other').then(() => { window.freeAt ??= performance.now(); });
};
ask();
const beat = setInterval(ask, 50);
setTimeout(() => { clearInterval(beat); window.isDone = true; }, 3000);
</script>`;

interface Asked {
  at: number;
  took: number;
  body: boolean;
  header: boolean;
}

let web: Server;
let server: TeamServer;
let desktop: DesktopSecrets;
let context: BrowserContext;

async function worker() {
  return context.serviceWorkers().at(-1) ?? (await context.waitForEvent('serviceworker'));
}

test.beforeAll(async () => {
  test.setTimeout(120_000);
  web = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      if (req.url?.startsWith('/page')) res.setHeader('Content-Type', 'text/html').end(PAGE);
      else res.end(JSON.stringify({ body: body === SECRET, header: req.headers['x-secret'] === SECRET }));
    });
  });
  await new Promise<void>((resolve) => web.listen(0, '127.0.0.1', resolve));
  server = await startTeamServer({ port: DAEMON_PORT, label: 'rule-secrets' });
  desktop = await startDesktopSecrets(DAEMON_PORT, { ApiToken: SECRET });
  context = await launchExtensionContext('', EXTENSION_PATH, [
    `--host-resolver-rules=MAP *.${DOMAIN}:80 127.0.0.1:${(web.address() as AddressInfo).port}, ${desktop.resolverRule}`,
  ]);
  const extensionId = (await worker()).url().split('/')[2]!;
  const page = await context.newPage();
  const workbench = await WorkbenchPage.open(page, extensionId);
  await page.evaluate(() => chrome.storage.local.set({ __oh_parity_hook__: true }));
  // Joined first: the browser goes over to the workspace it finds there.
  await seedEncryptedBackendRegistry(await worker(), {
    backendUrl: desktop.url,
    authToken: server.token,
    recordId: 'rule-secrets-desktop',
    recordLabel: 'rule secrets desktop',
  });
  await expect
    .poll(
      async () => {
        const { snapshot } = await workbench.rpc<{ snapshot?: { sync?: { context?: { phase?: string } } } }>(
          'getStatusSnapshot',
        );
        return snapshot?.sync?.context?.phase;
      },
      { timeout: 30_000 },
    )
    .toBe('synced');
  const imported = await workbench.rpc<{ success: boolean; error?: string }>('importWorkspace', {
    incoming: vaultEnvelope(),
    strategies: {},
    target: { mode: 'current' },
    sourceHash: 'sha256:rule-secrets-e2e-seed',
  });
  expect(imported.success, imported.error).toBe(true);
  await expect(async () => {
    const result = (await (
      await worker()
    ).evaluate(
      (specs) =>
        (
          globalThis as unknown as { __OH_PARITY_IMPORT_RULES__: (s: unknown[]) => Promise<unknown> }
        ).__OH_PARITY_IMPORT_RULES__(specs),
      RULES,
    )) as { error?: string };
    expect(result.error).toBeUndefined();
  }).toPass({ timeout: 20_000 });
  await expect
    .poll(() => page.evaluate(async () => (await chrome.declarativeNetRequest.getSessionRules()).length), {
      timeout: 30_000,
    })
    .toBeGreaterThan(0);
  // Nothing of the extension's may keep the worker from sleeping.
  await page.close();
});

test.afterAll(async () => {
  await context?.close();
  desktop?.stop();
  await server?.stop();
  web?.closeAllConnections();
  web?.close();
});

function vaultEnvelope(): Record<string, unknown> {
  const secrets = [
    {
      uid: 'sec00001',
      kind: 'secret-manager',
      name: 'ApiToken',
      locator: { provider: 'onepassword', connectionId: 'conn0001', vault: 'Demo', item: 'api', field: 'token' },
    },
  ];
  const none = { rules: 0, requests: 0, environments: 0, liveWorkflows: 0, liveVariables: 0, templates: 0, specs: 0 };
  return {
    kind: 'workspace-export',
    schemaVersion: 5,
    exportFormatVersion: 1,
    exportId: 'exp00001',
    exportedAt: '2026-01-01T00:00:00.000Z',
    source: { app: 'extension', appVersion: '2026.1.0', platform: 'chrome' },
    scope: 'workspace',
    workspace: { uid: 'wsp00001', name: 'Secrets' },
    entities: {
      collections: [],
      folders: [],
      rules: [],
      requests: [],
      templates: [],
      environments: [],
      workspaceVars: { schemaVersion: 5, variables: [] },
      liveWorkflows: [],
      liveVariables: [],
      specs: [],
      vault: { schemaVersion: 5, secrets },
    },
    meta: {
      redactions: { vault: 'plaintext', liveCache: 'omitted', oauthTokens: 'omitted', totpCooldowns: 'omitted' },
      counts: { ...none, secrets: secrets.length },
    },
  };
}

async function load(name: string, isWorkerAsleep: boolean): Promise<{ asked: Asked[]; freeAt: number; page: Page }> {
  const page = await context.newPage();
  if (isWorkerAsleep) {
    const inspector = await context.newCDPSession(page);
    await inspector.send('ServiceWorker.enable');
    await inspector.send('ServiceWorker.stopAllWorkers');
    await page.waitForTimeout(400);
  }
  await page.goto(`http://page.${DOMAIN}/page?${name}`);
  await page.waitForFunction(() => 'isDone' in window, undefined, { timeout: 10_000 });
  await page.waitForTimeout(700);
  const { asked, freeAt } = await page.evaluate(() => {
    const own = window as unknown as { asked: Asked[]; freeAt: number };
    return { asked: own.asked, freeAt: own.freeAt };
  });
  return { asked: asked.sort((a, b) => a.at - b.at), freeAt, page };
}

for (const isWorkerAsleep of [false, true]) {
  test(`every request of a page carries the value from the first on, the worker ${isWorkerAsleep ? 'asleep' : 'awake'}`, async () => {
    for (let i = 0; i < 4; i++) {
      const { asked, freeAt, page } = await load(`${isWorkerAsleep}-${i}`, isWorkerAsleep);
      const without = (what: 'body' | 'header'): number[] => asked.filter((each) => !each[what]).map(({ at }) => at);
      if (process.env.OH_SAY) {
        console.log(
          `${isWorkerAsleep ? 'asleep' : 'awake'}: first reply after ${asked[0]!.took} ms, others free at ${Math.round(freeAt)} ms`,
        );
        console.log('   without it in the body, ms:', without('body').join(' ') || 'none');
        console.log('   without it in the header, ms:', without('header').join(' ') || 'none');
      }
      expect.soft(asked.length).toBeGreaterThan(40);
      expect.soft(without('body')).toEqual([]);
      expect.soft(without('header')).toEqual([]);
      await page.close();
    }
  });
}

test('the value is nowhere on disk', async () => {
  const kept = await (await worker()).evaluate(async () => JSON.stringify(await chrome.storage.local.get(null)));
  expect(kept).toContain('oh.pageRules');
  expect(kept).not.toContain(SECRET);
});

test('once the desktop app is gone the value is taken back, and nothing waits for it', async () => {
  desktop.stop();
  const sessionRules = (): Promise<number> =>
    worker().then((each) => each.evaluate(async () => (await chrome.declarativeNetRequest.getSessionRules()).length));
  await expect.poll(sessionRules, { timeout: 15_000 }).toBe(0);
  for (const isWorkerAsleep of [false, true]) {
    const { asked, page } = await load(`away-${isWorkerAsleep}`, isWorkerAsleep);
    expect.soft(asked.filter(({ body, header }) => body || header)).toEqual([]);
    expect.soft(Math.max(...asked.map(({ took }) => took))).toBeLessThan(300);
    await page.close();
  }
  const kept = await (await worker()).evaluate(async () => JSON.stringify(await chrome.storage.session.get(null)));
  expect(kept).not.toContain(SECRET);
});
