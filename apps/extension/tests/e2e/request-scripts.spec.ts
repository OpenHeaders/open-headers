/**
 * Request-executor scripts e2e — the integration gate for pre-request
 * and post-response scripts.
 *
 * Unlike params / headers / body (pure wire serialization that unit
 * tests already cover), scripts run in a REAL offscreen-document
 * sandbox: the SW spawns `offscreen.html`, which mounts the sandboxed
 * `sandbox.html` frame; a worker inside it runs the user source in an
 * engine of its own, and every `oh.*` call comes back to the SW.
 * None of that is faithfully unit-testable — this spec drives the whole
 * chain through the `executeRequest` RPC and asserts both:
 *   - what the script put on the wire (via the playground `/api/echo`
 *     decoder), and
 *   - the `snapshot.scripts` summary the executor returns (mutation,
 *     assertions, console, error).
 *
 * Offscreen guard: every scripted send asserts `snapshot.scripts` is
 * non-null. If `isOffscreenSupported()` were false the hooks would be
 * silent no-ops and `scripts` would stay null — so these assertions
 * fail loudly instead of passing-as-skipped.
 */

import path from 'node:path';
import { DEFAULT_SCRIPT_TIMEOUT_MS } from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { KILL_BEHIND_MS } from '@openheaders/script-room/threaded-runs';
import { type BrowserContext, expect, type Frame, type Page, test } from '@playwright/test';
import { API_ECHO_URL, OAUTH2_SEED_AUTH } from '../../../../playground/scripts/api-client-matrix';
import { launchExtensionContext } from './fixtures/launch-extension';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

let context: BrowserContext;
let extensionId: string;
let rpcPage: Page;

test.beforeAll(async () => {
  context = await launchExtensionContext('', extensionPath);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  extensionId = sw.url().split('/')[2]!;

  rpcPage = await context.newPage();
  await rpcPage.goto(`chrome-extension://${extensionId}/popup.html`);
  await rpcPage.waitForFunction(
    () => {
      const root = document.getElementById('root');
      return root !== null && root.children.length > 0;
    },
    { timeout: 5_000 },
  );

  // Seed an OAuth bundle under the shared credentialRef so a post-/pre-
  // request script's `oh.vault.get('cred-api-echo')` reads a real access
  // token (the host falls back to the OAuth token store for a ref that
  // isn't a named vault secret).
  const seed = await rpc<{ success: boolean; error?: string }>('oauthClientCredentials', { config: OAUTH2_SEED_AUTH });
  expect(seed.success, seed.error).toBe(true);

  // On a fresh profile the active workspace's sync service bootstraps
  // async and a script's `oh.variables.set` (a host write) is refused
  // until it is up — the sends before it never touch it, so probe
  // through the same channel the variable legs use until the host
  // accepts the write.
  await expect
    .poll(
      async () => {
        const res = await rpc<{ success: boolean; snapshot?: ExecSnapshot }>('executeRequest', {
          draft: draft({ preRequestScript: `await oh.variables.set('e2e_readiness_probe', 'ready');` }),
        });
        return res.snapshot?.scripts?.preRequest?.succeeded === true;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
});

test.afterAll(async () => {
  await context.close();
});

async function rpc<T = unknown>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
  return rpcPage.evaluate(
    ({ type: t, payload: p }: { type: string; payload: Record<string, unknown> }) =>
      new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: t, ...p }, (response) => {
          void chrome.runtime.lastError;
          resolve(response);
        });
      }),
    { type, payload },
  ) as Promise<T>;
}

interface EchoResponse {
  method: string;
  query: Record<string, string | string[]>;
  headers: Record<string, string | string[] | undefined>;
  body: { kind: string; contentType: string | null; parsed?: unknown; raw?: string };
}

type ScriptConsoleEntry = { level: string; args: string[]; timeMs: number };
type TestAssertion = { name: string; passed: boolean; message?: string };
type RequestMutation = {
  method?: string;
  url?: string;
  headers?: Array<{ key: string; value: string }>;
  params?: Array<{ key: string; value: string }>;
  body?: unknown;
};

interface ExecSnapshot {
  status: number;
  body: string;
  error?: string | null;
  scripts?: {
    preRequest?: {
      succeeded: boolean;
      error?: { name: string; message: string };
      consoleLog: ScriptConsoleEntry[];
      durationMs: number;
      mutation?: RequestMutation;
    };
    postResponse?: {
      succeeded: boolean;
      error?: { name: string; message: string };
      assertions: TestAssertion[];
      consoleLog: ScriptConsoleEntry[];
    };
  } | null;
}

let nextUid = 0;
function draft(over: Record<string, unknown>): Record<string, unknown> {
  nextUid += 1;
  return {
    schemaVersion: 5,
    uid: `req-scripts-${nextUid}`,
    path: `requests/scripts-e2e/req-${nextUid}`,
    name: 'scripts e2e',
    method: 'POST',
    url: API_ECHO_URL,
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    ...over,
  };
}

async function exec(d: Record<string, unknown>): Promise<ExecSnapshot> {
  const res = await rpc<{ success: boolean; snapshot?: ExecSnapshot; error?: string }>('executeRequest', { draft: d });
  expect(res.success, res.error).toBe(true);
  return res.snapshot!;
}

/**
 * Send a scripted draft, assert the wire fetch succeeded AND a script
 * outcome was produced (offscreen is up), and return both the decoded
 * echo and the script summary. A failing SCRIPT still completes the
 * wire fetch (200) — script errors don't abort the send.
 */
async function execScripted(d: Record<string, unknown>): Promise<{ snapshot: ExecSnapshot; echo: EchoResponse }> {
  const snapshot = await exec(d);
  expect(snapshot.error ?? null).toBeNull();
  expect(snapshot.status).toBe(200);
  expect(snapshot.scripts, 'offscreen sandbox produced no script outcome').not.toBeNull();
  return { snapshot, echo: JSON.parse(snapshot.body) as EchoResponse };
}

test.describe('Request executor — pre-request scripts', () => {
  test('offscreen is up: a trivial pre-request script reports a non-null outcome', async () => {
    const { snapshot, echo } = await execScripted(draft({ preRequestScript: `oh.setHeader('X-Smoke', '1');` }));
    expect(snapshot.scripts!.preRequest!.succeeded).toBe(true);
    expect(echo.headers['x-smoke']).toBe('1');
  });

  test('mutates the method on the wire', async () => {
    const { snapshot, echo } = await execScripted(draft({ preRequestScript: `oh.setMethod('PUT');` }));
    expect(echo.method).toBe('PUT');
    expect(snapshot.scripts!.preRequest!.mutation!.method).toBe('PUT');
  });

  test('mutates the URL on the wire', async () => {
    const { snapshot, echo } = await execScripted(
      draft({ preRequestScript: `oh.setUrl('${API_ECHO_URL}?via=script');` }),
    );
    expect(echo.query.via).toBe('script');
    expect(snapshot.scripts!.preRequest!.mutation!.url).toBe(`${API_ECHO_URL}?via=script`);
  });

  test('adds and removes headers', async () => {
    const { snapshot, echo } = await execScripted(
      draft({
        headers: [{ uid: 'h1', key: 'X-Pre', value: 'remove-me', enabled: true }],
        preRequestScript: `oh.setHeader('X-From-Script', 'yes'); oh.removeHeader('X-Pre');`,
      }),
    );
    expect(echo.headers['x-from-script']).toBe('yes');
    expect(echo.headers['x-pre']).toBeUndefined();
    expect(snapshot.scripts!.preRequest!.mutation!.headers).toBeDefined();
  });

  test('replaces the body on the wire', async () => {
    const { snapshot, echo } = await execScripted(
      draft({ preRequestScript: `oh.setBody({ type: 'text', content: 'mutated body text' });` }),
    );
    expect(echo.body.kind).toBe('text');
    expect(echo.body.raw).toBe('mutated body text');
    expect(snapshot.scripts!.preRequest!.mutation!.body).toEqual({ type: 'text', content: 'mutated body text' });
  });

  test('captures console output', async () => {
    const { snapshot } = await execScripted(
      draft({ preRequestScript: `console.log('hello', 42, { a: 1 }); oh.setHeader('X-Logged', 'yes');` }),
    );
    const log = snapshot.scripts!.preRequest!.consoleLog;
    const entry = log.find((e) => e.args.includes('hello'));
    expect(entry, 'expected a console.log entry').toBeDefined();
    expect(entry!.level).toBe('log');
    expect(entry!.args).toEqual(['hello', '42', '{"a":1}']);
  });

  test('hashes and signs: a digest and an HMAC signature read their published values', async () => {
    // A room's worker has no hashing of its own in a browser: the
    // sandbox page computes for it, which only a built extension shows.
    const { snapshot } = await execScripted(
      draft({
        preRequestScript: `
const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
const text = (value) => new TextEncoder().encode(value);
console.log(hex(await crypto.subtle.digest('SHA-256', text('abc'))));
const key = await crypto.subtle.importKey('raw', text('Jefe'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const signature = await crypto.subtle.sign('HMAC', key, text('what do ya want for nothing?'));
console.log(hex(signature));
console.log(await crypto.subtle.verify('HMAC', key, signature, text('what do ya want for nothing?')));`,
      }),
    );
    const pre = snapshot.scripts!.preRequest!;
    expect(pre.error ?? null).toBeNull();
    expect(pre.consoleLog.map((entry) => entry.args)).toEqual([
      ['ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
      ['5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'],
      ['true'],
    ]);
  });

  test('oh.variables.set then get round-trips through the host', async () => {
    const { snapshot, echo } = await execScripted(
      draft({
        preRequestScript: `
          await oh.variables.set('e2e_script_var', 'set-by-script');
          const v = await oh.variables.get('e2e_script_var');
          oh.setHeader('X-Var', v == null ? 'NULL' : v);
        `,
      }),
    );
    // A rejected host write names itself here instead of as a missing header.
    const pre = snapshot.scripts!.preRequest!;
    expect(pre.succeeded, JSON.stringify(pre.error)).toBe(true);
    expect(echo.headers['x-var']).toBe('set-by-script');
  });

  test('oh.vault.get reads a seeded OAuth token and returns null for an unknown ref', async () => {
    const { echo } = await execScripted(
      draft({
        preRequestScript: `
          const tok = await oh.vault.get('${OAUTH2_SEED_AUTH.credentialRef}');
          const unknown = await oh.vault.get('no-such-credential-ref');
          oh.setHeader('X-Vault-Present', tok ? 'yes' : 'no');
          oh.setHeader('X-Vault-Unknown', unknown == null ? 'null' : 'value');
        `,
      }),
    );
    expect(echo.headers['x-vault-present']).toBe('yes');
    expect(echo.headers['x-vault-unknown']).toBe('null');
  });

  test('a variable set by a script resolves a {{ref}} in a later request', async () => {
    // Positive end-to-end {{var}} resolution: a workspace variable seeded
    // by one request's script is visible to a separate request's template.
    await execScripted(draft({ preRequestScript: `await oh.variables.set('e2e_tpl_var', 'tpl-value');` }));

    const followUp = await exec(
      draft({ method: 'GET', body: { type: 'none' }, params: [{ uid: 'p1', key: 'p', value: '{{e2e_tpl_var}}' }] }),
    );
    expect(followUp.error ?? null).toBeNull();
    expect(followUp.status).toBe(200);
    const echo = JSON.parse(followUp.body) as EchoResponse;
    expect(echo.query.p).toBe('tpl-value');
  });

  test('a thrown error is reported but does NOT abort the wire fetch', async () => {
    const { snapshot } = await execScripted(draft({ preRequestScript: `throw new Error('prereq boom');` }));
    const pre = snapshot.scripts!.preRequest!;
    expect(pre.succeeded).toBe(false);
    expect(pre.error!.message).toBe('prereq boom');
    // The request still reached the wire (status asserted 200 in execScripted).
  });

  test('a syntax error surfaces as a failed outcome', async () => {
    const { snapshot } = await execScripted(draft({ preRequestScript: `const broken = ;` }));
    const pre = snapshot.scripts!.preRequest!;
    expect(pre.succeeded).toBe(false);
    expect(pre.error).toBeDefined();
  });

  test('a script that never settles is killed by the timeout', async () => {
    const { snapshot } = await execScripted(
      draft({ preRequestScript: `await new Promise((resolve) => setTimeout(resolve, 999999));` }),
    );
    const pre = snapshot.scripts!.preRequest!;
    expect(pre.succeeded).toBe(false);
    expect(pre.error!.message).toMatch(/timeout/i);
  });

  test('a script inside a built-in nothing can stop is ended a second behind its time, the sends beside and after it running', async () => {
    // A room ends a script at its time between the engine's steps. Inside
    // one long built-in there is no step, so the room's worker is ended
    // under the script instead, a second later. Left alone this search
    // takes minutes: an answer at all is the worker's end.
    const WELL_BEFORE_THE_SEARCH_ENDS_BY_ITSELF_MS = 30_000;
    let stuckAnswered = false;
    const stuck = execScripted(
      draft({
        preRequestScript: `
          await oh.variables.set('e2e_went_into_the_search', 'yes');
          'x'.repeat(2 ** 24).indexOf('x'.repeat(2 ** 12) + 'y');
        `,
      }),
    ).finally(() => {
      stuckAnswered = true;
    });

    // A send beside it runs meanwhile: its script reads what the stuck
    // one wrote on its way in.
    await expect
      .poll(async () => {
        const beside = await execScripted(
          draft({ preRequestScript: `console.log(await oh.variables.get('e2e_went_into_the_search'));` }),
        );
        return beside.snapshot.scripts!.preRequest!.consoleLog.map((entry) => entry.args);
      })
      .toEqual([['yes']]);
    expect(stuckAnswered).toBe(false);

    const pre = (await stuck).snapshot.scripts!.preRequest!;
    expect(pre.succeeded).toBe(false);
    expect(pre.error!.message).toBe(outlastedItsTime(DEFAULT_SCRIPT_TIMEOUT_MS));
    // A timer may fire up to a millisecond before its delay by the precise clock.
    expect(pre.durationMs).toBeGreaterThanOrEqual(DEFAULT_SCRIPT_TIMEOUT_MS + KILL_BEHIND_MS - 1);
    expect(pre.durationMs).toBeLessThan(WELL_BEFORE_THE_SEARCH_ENDS_BY_ITSELF_MS);

    const next = await execScripted(draft({ preRequestScript: `console.log('after the worker ended');` }));
    expect(next.snapshot.scripts!.preRequest!.succeeded).toBe(true);
  });

  test('reads the request query params off the snapshot', async () => {
    // params ride structured to the wire, so a pre-request script sees them
    // on `oh.request.params` (the executor folds them into the URL only
    // after the script runs).
    const { echo } = await execScripted(
      draft({
        method: 'GET',
        body: { type: 'none' },
        params: [{ uid: 'p1', key: 'real', value: '1' }],
        preRequestScript: `
          oh.setHeader('X-Param-Count', String(oh.request.params.length));
          oh.setHeader('X-Param-Key', oh.request.params[0] ? oh.request.params[0].key : 'none');
          oh.setHeader('X-Param-Value', oh.request.params[0] ? oh.request.params[0].value : 'none');
        `,
      }),
    );
    expect(echo.query.real).toBe('1');
    expect(echo.headers['x-param-count']).toBe('1');
    expect(echo.headers['x-param-key']).toBe('real');
    expect(echo.headers['x-param-value']).toBe('1');
  });

  test('mutates query params on the wire via setQueryParam / removeQueryParam', async () => {
    const { snapshot, echo } = await execScripted(
      draft({
        method: 'GET',
        body: { type: 'none' },
        params: [
          { uid: 'p1', key: 'keep', value: 'orig' },
          { uid: 'p2', key: 'drop', value: 'x' },
        ],
        preRequestScript: `
          oh.setQueryParam('keep', 'changed');
          oh.setQueryParam('added', 'new');
          oh.removeQueryParam('drop');
        `,
      }),
    );
    expect(echo.query).toEqual({ keep: 'changed', added: 'new' });
    expect(snapshot.scripts!.preRequest!.mutation!.params).toBeDefined();
  });
});

test.describe('Request executor — post-response scripts', () => {
  test('a passing oh.test surfaces as a passed assertion', async () => {
    const { snapshot } = await execScripted(
      draft({ postResponseScript: `oh.test('status is 200', () => { oh.expect(oh.response.status).toBe(200); });` }),
    );
    const post = snapshot.scripts!.postResponse!;
    expect(post.succeeded).toBe(true);
    expect(post.assertions).toContainEqual(expect.objectContaining({ name: 'status is 200', passed: true }));
  });

  test('a failing oh.test surfaces as a failed assertion without failing the script', async () => {
    const { snapshot } = await execScripted(
      draft({ postResponseScript: `oh.test('intentional fail', () => { oh.expect(1).toBe(2); });` }),
    );
    const post = snapshot.scripts!.postResponse!;
    // A failed assertion is recorded; the script itself still "succeeded"
    // (no uncaught error).
    expect(post.succeeded).toBe(true);
    const failed = post.assertions.find((a) => a.name === 'intentional fail');
    expect(failed).toBeDefined();
    expect(failed!.passed).toBe(false);
    expect(failed!.message).toBeTruthy();
  });

  test('reads the response status, body, and headers', async () => {
    const { snapshot } = await execScripted(
      draft({
        postResponseScript: `
          const body = JSON.parse(oh.response.body);
          oh.test('echoed method is POST', () => oh.expect(body.method).toBe('POST'));
          oh.test('echo marker header present', () =>
            oh.expect(oh.response.headers.some((h) => h.key.toLowerCase() === 'x-oh-echo')).toBeTruthy());
        `,
      }),
    );
    const post = snapshot.scripts!.postResponse!;
    expect(post.assertions).toContainEqual(expect.objectContaining({ name: 'echoed method is POST', passed: true }));
    expect(post.assertions).toContainEqual(
      expect.objectContaining({ name: 'echo marker header present', passed: true }),
    );
  });

  test('assertions registered before a throw still surface', async () => {
    const { snapshot } = await execScripted(
      draft({
        postResponseScript: `
          oh.test('runs before throw', () => oh.expect(true).toBeTruthy());
          throw new Error('post boom');
        `,
      }),
    );
    const post = snapshot.scripts!.postResponse!;
    expect(post.succeeded).toBe(false);
    expect(post.error!.message).toBe('post boom');
    expect(post.assertions).toContainEqual(expect.objectContaining({ name: 'runs before throw', passed: true }));
  });

  test('oh.sendRequest dispatches a nested request through the executor', async () => {
    const { snapshot } = await execScripted(
      draft({
        postResponseScript: `
          const r = await oh.sendRequest({
            method: 'GET',
            url: '${API_ECHO_URL}?nested=hi',
            headers: [],
            params: [],
            body: { type: 'none' },
          });
          const nested = JSON.parse(r.body);
          oh.test('nested status 200', () => oh.expect(r.status).toBe(200));
          oh.test('nested echoed query', () => oh.expect(nested.query.nested).toBe('hi'));
        `,
      }),
    );
    const post = snapshot.scripts!.postResponse!;
    expect(post.assertions).toContainEqual(expect.objectContaining({ name: 'nested status 200', passed: true }));
    expect(post.assertions).toContainEqual(expect.objectContaining({ name: 'nested echoed query', passed: true }));
  });

  test('both hooks run on one request', async () => {
    const { snapshot, echo } = await execScripted(
      draft({
        preRequestScript: `oh.setHeader('X-Both', 'pre');`,
        postResponseScript: `oh.test('saw both', () => oh.expect(oh.response.status).toBe(200));`,
      }),
    );
    expect(echo.headers['x-both']).toBe('pre');
    expect(snapshot.scripts!.preRequest!.succeeded).toBe(true);
    expect(snapshot.scripts!.postResponse!.assertions).toContainEqual(
      expect.objectContaining({ name: 'saw both', passed: true }),
    );
  });

  test('a script cannot make raw network calls — only oh.sendRequest reaches the wire', async () => {
    // Security boundary: the sandbox CSP sets `connect-src 'none'`, so a
    // script's own fetch / XHR / WebSocket is refused. The only outbound
    // path is `oh.sendRequest`, which the SW runs on the script's behalf.
    //
    // The echo endpoint sends `Access-Control-Allow-Origin: *`, so WITHOUT
    // the CSP a raw fetch from the sandbox's opaque origin would SUCCEED —
    // which is what makes this a real check of `connect-src`, not just
    // "fetch threw for some reason". The script logs the observed outcome
    // (+ the error) so a run shows the block rather than only asserting it.
    const { snapshot } = await execScripted(
      draft({
        postResponseScript: `
          let rawBlocked = false;
          let rawErr = '';
          try {
            const r = await fetch('${API_ECHO_URL}?raw=1');
            console.log('raw-fetch-outcome', 'ALLOWED', 'status=' + r.status);
          } catch (e) {
            rawBlocked = true;
            rawErr = e instanceof Error ? e.message : String(e);
            console.log('raw-fetch-outcome', 'BLOCKED', rawErr);
          }
          const viaHost = await oh.sendRequest({
            method: 'GET',
            url: '${API_ECHO_URL}?via=host',
            headers: [],
            params: [],
            body: { type: 'none' },
          });
          console.log('oh-sendRequest-status', viaHost.status);
          oh.test('raw fetch is blocked by the sandbox CSP', () => oh.expect(rawBlocked).toBeTruthy());
          oh.test('oh.sendRequest still reaches the wire', () => oh.expect(viaHost.status).toBe(200));
        `,
      }),
    );
    const post = snapshot.scripts!.postResponse!;
    // Echo the sandbox's own console output into the test run so the block
    // (and its error) is visible, not just inferred from a green assertion.
    for (const entry of post.consoleLog) {
      console.log('[sandbox]', entry.args.join(' '));
    }
    // The logged outcome must say BLOCKED — ties the visible log to the gate.
    expect(post.consoleLog.some((e) => e.args.includes('raw-fetch-outcome') && e.args.includes('BLOCKED'))).toBe(true);
    expect(post.assertions).toContainEqual(
      expect.objectContaining({ name: 'raw fetch is blocked by the sandbox CSP', passed: true }),
    );
    expect(post.assertions).toContainEqual(
      expect.objectContaining({ name: 'oh.sendRequest still reaches the wire', passed: true }),
    );
  });

  test('a script cannot send anything out by an image or a font either', async () => {
    // Security boundary: a script has nothing to load with. It runs in an
    // engine that gives it the language and `oh` — no document, no image,
    // no font, no fetch / XHR / WebSocket — so the one way out stays
    // `oh.sendRequest`, which the SW runs on the script's behalf. The page
    // around that engine refuses those loads too: the leg after this one.
    const { snapshot } = await execScripted(
      draft({
        postResponseScript: `
          const ways = ['document', 'Image', 'FontFace', 'fetch', 'XMLHttpRequest', 'WebSocket'];
          const there = ways.filter((name) => typeof globalThis[name] !== 'undefined');
          console.log('ways-to-load', there.length === 0 ? 'NONE' : there.join(','));
          const viaHost = await oh.sendRequest({
            method: 'GET',
            url: '${API_ECHO_URL}?via=host',
            headers: [],
            params: [],
            body: { type: 'none' },
          });
          console.log('oh-sendRequest-status', viaHost.status);
          oh.test('a script has nothing to load an image or a font with', () => oh.expect(there.length).toBe(0));
          oh.test('oh.sendRequest still reaches the wire', () => oh.expect(viaHost.status).toBe(200));
        `,
      }),
    );
    const post = snapshot.scripts!.postResponse!;
    for (const entry of post.consoleLog) {
      console.log('[sandbox]', entry.args.join(' '));
    }
    expect(post.consoleLog.some((e) => e.args.includes('ways-to-load') && e.args.includes('NONE'))).toBe(true);
    expect(post.assertions).toContainEqual(
      expect.objectContaining({ name: 'a script has nothing to load an image or a font with', passed: true }),
    );
    expect(post.assertions).toContainEqual(
      expect.objectContaining({ name: 'oh.sendRequest still reaches the wire', passed: true }),
    );
  });
});

test.describe('The script sandbox page', () => {
  const SANDBOX_FRAME_ID = 'oh-e2e-script-sandbox';
  const FRAME_BESIDE_ID = 'oh-e2e-frame-beside';

  /** What the page says to its sandbox frame to have it start the thread it numbers `thread`. */
  function startMessage(thread: number): Record<string, unknown> {
    return { thread, kind: 'start', limits: ROOM_LIMITS };
  }

  /**
   * Mounts two frames of the sandbox page in one page — the first stands
   * for the script sandbox, the second for any other sandboxed frame
   * mounted beside it — and waits until both say they listen. What the
   * first says of a thread after that is kept, by the thread's number.
   */
  async function mountSandboxAndFrameBeside(): Promise<void> {
    await rpcPage.evaluate(
      ({ sandboxId, besideId }) =>
        new Promise<void>((resolve) => {
          const heard: number[] = [];
          (globalThis as { ohE2eHeardFromSandbox?: number[] }).ohE2eHeardFromSandbox = heard;
          const mount = (id: string): HTMLIFrameElement => {
            const frame = document.createElement('iframe');
            frame.id = id;
            frame.setAttribute('sandbox', 'allow-scripts');
            frame.hidden = true;
            frame.src = chrome.runtime.getURL('sandbox.html');
            return frame;
          };
          const sandbox = mount(sandboxId);
          const beside = mount(besideId);
          const listening = new Set<Window>();
          window.addEventListener('message', (event) => {
            const data = event.data as { kind?: string; thread?: number } | null;
            if (data === null || typeof data !== 'object') return;
            if (data.kind === 'listening' && event.source !== null) {
              listening.add(event.source as Window);
              if (sandbox.contentWindow && beside.contentWindow && listening.size === 2) resolve();
              return;
            }
            if (event.source === sandbox.contentWindow && data.thread !== undefined) heard.push(data.thread);
          });
          document.body.append(sandbox, beside);
        }),
      { sandboxId: SANDBOX_FRAME_ID, besideId: FRAME_BESIDE_ID },
    );
  }

  /** The threads the sandbox frame said anything of, as the page that mounted it heard them. */
  function heardFromSandbox(): Promise<number[]> {
    return rpcPage.evaluate(() => (globalThis as { ohE2eHeardFromSandbox?: number[] }).ohE2eHeardFromSandbox ?? []);
  }

  async function frameOf(id: string): Promise<Frame> {
    const handle = await rpcPage.$(`#${id}`);
    const frame = await handle?.contentFrame();
    if (!frame) throw new Error(`the frame ${id} has no content frame`);
    return frame;
  }

  test.afterEach(async () => {
    await rpcPage.evaluate(
      (ids) => {
        for (const id of ids) document.getElementById(id)?.remove();
      },
      [SANDBOX_FRAME_ID, FRAME_BESIDE_ID],
    );
  });

  test('a frame beside the sandbox cannot make it start a room — the page that mounted it can', async () => {
    // Any frame can post into a frame beside it; the sandbox starts a
    // room's thread for what its own page posts and for nothing else.
    const FORGED_BY_THE_FRAME_BESIDE = 901;
    const STARTED_BY_THE_PAGE = 1;
    await mountSandboxAndFrameBeside();

    const beside = await frameOf(FRAME_BESIDE_ID);
    const reached = await beside.evaluate((message) => {
      let posted = 0;
      for (let index = 0; index < window.parent.frames.length; index++) {
        const frame = window.parent.frames[index];
        if (frame === window) continue;
        frame.postMessage(message, '*');
        posted += 1;
      }
      return posted;
    }, startMessage(FORGED_BY_THE_FRAME_BESIDE));
    // The post itself goes through — only the sandbox's own check stands in its way.
    expect(reached).toBe(1);

    await rpcPage.evaluate(
      ({ sandboxId, message }) => {
        (document.getElementById(sandboxId) as HTMLIFrameElement).contentWindow?.postMessage(message, '*');
      },
      { sandboxId: SANDBOX_FRAME_ID, message: startMessage(STARTED_BY_THE_PAGE) },
    );

    // A started thread says it is ready; one that was never started says nothing.
    await expect.poll(heardFromSandbox).toContain(STARTED_BY_THE_PAGE);
    expect(await heardFromSandbox()).not.toContain(FORGED_BY_THE_FRAME_BESIDE);
    expect(rpcPage.workers()).toHaveLength(1);
  });

  test('refuses an image, a font and run-time code tried from inside it', async () => {
    // The wall behind the engine: whatever ran on the sandbox page itself
    // could load nothing and build no code. The TEST tries, from inside
    // the page: the sandbox CSP's `default-src 'none'` refuses the image
    // and the font, and the page's own policy refuses a text handed to a
    // timer (a `new Function` tried here would be the debugger's own
    // evaluation, which no page policy holds). The page reports each
    // refusal; the echo endpoint answers no image, so a load that fails
    // says nothing by itself.
    await mountSandboxAndFrameBeside();
    const sandbox = await frameOf(SANDBOX_FRAME_ID);
    const came = await sandbox.evaluate(async (target) => {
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
    }, API_ECHO_URL);
    console.log('[sandbox page] refused', came.refused.join(','));
    expect(came.refused).toContain('img-src');
    expect(came.refused).toContain('font-src');
    expect(came.refused).toContain('script-src');
    expect(came.ranFromText).toBe(false);
  });
});
