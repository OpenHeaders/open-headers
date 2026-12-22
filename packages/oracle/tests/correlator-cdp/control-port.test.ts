/**
 * CDP control-plane vocabulary — the pure {@link reconcileTabControl} diff
 * and the in-memory port doubles.
 *
 * The diff is the host-neutral heart of the declarative tab-control port:
 * only changed fields emit commands, an unchanged re-apply is empty, and a
 * replay from {@link EMPTY_TAB_CONTROL_STATE} re-issues the whole set — the
 * §4.6 replay-over-persistence law, proven without a `chrome.debugger`
 * transport.
 */

import { describe, expect, it } from 'vitest';

import {
  type CdpBootstrapScript,
  type CdpFetchPattern,
  type CdpNetworkConditions,
  type CdpSystemOverrides,
  type CdpTabControlState,
  EMPTY_TAB_CONTROL_STATE,
  reconcileTabControl,
  workerControlState,
} from '../../src/correlator-cdp/control-port';
import {
  createInMemoryRequestControlPort,
  createInMemoryTabControlPort,
  type RecordedReaction,
} from '../../src/correlator-cdp/in-memory-control-port';

const SLOW_3G: CdpNetworkConditions = {
  offline: false,
  latencyMs: 400,
  downloadThroughputBps: 50_000,
  uploadThroughputBps: 50_000,
};

function state(overrides: Partial<CdpTabControlState> = {}): CdpTabControlState {
  return { ...EMPTY_TAB_CONTROL_STATE, ...overrides };
}

const UA_OVERRIDE: CdpSystemOverrides = { userAgent: 'Test-Agent/1.0 (openheaders.io)' };

const API_PATTERN: CdpFetchPattern = { urlPattern: '*://openheaders.io/api/*', requestStage: 'Request' };

const WRAPPER_SCRIPT: CdpBootstrapScript = { key: 'wrapper', source: 'globalThis.__oh_wrap__()' };

const TARGET = { tabId: 7, sessionId: 'page' };

describe('reconcileTabControl', () => {
  it('an unchanged state diffs to no commands', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, EMPTY_TAB_CONTROL_STATE)).toEqual([]);
    const armed = state({ cacheDisabled: true, bypassCsp: true });
    expect(reconcileTabControl(armed, armed)).toEqual([]);
  });

  it('emits set-cache-disabled only when the flag changes', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ cacheDisabled: true }))).toEqual([
      { kind: 'set-cache-disabled', cacheDisabled: true },
    ]);
    expect(reconcileTabControl(state({ cacheDisabled: true }), EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'set-cache-disabled', cacheDisabled: false },
    ]);
  });

  it('emits emulate then clear as network conditions appear and vanish', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ networkConditions: SLOW_3G }))).toEqual([
      { kind: 'emulate-network-conditions', conditions: SLOW_3G },
    ]);
    expect(reconcileTabControl(state({ networkConditions: SLOW_3G }), EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'clear-network-conditions' },
    ]);
  });

  it('treats equal-valued network conditions as unchanged (structural, not identity)', () => {
    const a = state({ networkConditions: { ...SLOW_3G } });
    const b = state({ networkConditions: { ...SLOW_3G } });
    expect(reconcileTabControl(a, b)).toEqual([]);
  });

  it('re-emulates when a network-condition field changes', () => {
    const fast = state({ networkConditions: { ...SLOW_3G, offline: true } });
    expect(reconcileTabControl(state({ networkConditions: SLOW_3G }), fast)).toEqual([
      { kind: 'emulate-network-conditions', conditions: { ...SLOW_3G, offline: true } },
    ]);
  });

  it('emits set-user-agent-override when a UA override appears and clear when it vanishes', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ overrides: UA_OVERRIDE }))).toEqual([
      { kind: 'set-user-agent-override', userAgent: 'Test-Agent/1.0 (openheaders.io)' },
    ]);
    expect(reconcileTabControl(state({ overrides: UA_OVERRIDE }), EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'clear-user-agent-override' },
    ]);
  });

  it('treats equal-valued overrides as unchanged (structural, not identity)', () => {
    const a = state({ overrides: { ...UA_OVERRIDE } });
    const b = state({ overrides: { ...UA_OVERRIDE } });
    expect(reconcileTabControl(a, b)).toEqual([]);
  });

  it('re-emits set-user-agent-override when the UA string changes', () => {
    const next = state({ overrides: { userAgent: 'Test-Agent/2.0 (openheaders.io)' } });
    expect(reconcileTabControl(state({ overrides: UA_OVERRIDE }), next)).toEqual([
      { kind: 'set-user-agent-override', userAgent: 'Test-Agent/2.0 (openheaders.io)' },
    ]);
  });

  it('carries acceptLanguage and platform on the set command when present', () => {
    const overrides: CdpSystemOverrides = {
      userAgent: 'Test-Agent/1.0 (openheaders.io)',
      acceptLanguage: 'fr-FR',
      platform: 'Linux',
    };
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ overrides }))).toEqual([
      {
        kind: 'set-user-agent-override',
        userAgent: 'Test-Agent/1.0 (openheaders.io)',
        acceptLanguage: 'fr-FR',
        platform: 'Linux',
      },
    ]);
  });

  it('emits only the timezone command when the UA triple is unchanged but timezone changes (F3b)', () => {
    const prev = state({ overrides: { ...UA_OVERRIDE } });
    const next = state({ overrides: { ...UA_OVERRIDE, timezoneId: 'Europe/Berlin' } });
    // The override bag changed (branch runs), the UA triple did not, so only the
    // timezone facet emits — the per-facet diffs are independent.
    expect(reconcileTabControl(prev, next)).toEqual([{ kind: 'set-timezone-override', timezoneId: 'Europe/Berlin' }]);
  });

  it('emits set-locale-override when a locale appears and clear when it vanishes', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ overrides: { locale: 'fr-FR' } }))).toEqual([
      { kind: 'set-locale-override', locale: 'fr-FR' },
    ]);
    expect(reconcileTabControl(state({ overrides: { locale: 'fr-FR' } }), EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'clear-locale-override' },
    ]);
  });

  it('emits set-timezone-override when a zone appears and clear when it vanishes', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ overrides: { timezoneId: 'Europe/Berlin' } }))).toEqual(
      [{ kind: 'set-timezone-override', timezoneId: 'Europe/Berlin' }],
    );
    expect(reconcileTabControl(state({ overrides: { timezoneId: 'Europe/Berlin' } }), EMPTY_TAB_CONTROL_STATE)).toEqual(
      [{ kind: 'clear-timezone-override' }],
    );
  });

  it('emits set-emulated-media when a media struct appears and clear when it vanishes', () => {
    const media = { colorScheme: 'dark' } as const;
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ overrides: { emulatedMedia: media } }))).toEqual([
      { kind: 'set-emulated-media', media },
    ]);
    expect(reconcileTabControl(state({ overrides: { emulatedMedia: media } }), EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'clear-emulated-media' },
    ]);
  });

  it('re-emits set-emulated-media on a partial media-struct change (structural compare)', () => {
    const prev = state({ overrides: { emulatedMedia: { colorScheme: 'dark' } } });
    const next = state({ overrides: { emulatedMedia: { colorScheme: 'dark', print: true } } });
    expect(reconcileTabControl(prev, next)).toEqual([
      { kind: 'set-emulated-media', media: { colorScheme: 'dark', print: true } },
    ]);
  });

  it('treats an equal-valued media struct as unchanged (structural, not identity)', () => {
    const a = state({ overrides: { emulatedMedia: { colorScheme: 'dark', reducedMotion: 'reduce' } } });
    const b = state({ overrides: { emulatedMedia: { colorScheme: 'dark', reducedMotion: 'reduce' } } });
    expect(reconcileTabControl(a, b)).toEqual([]);
  });

  it('fans out all four override facets independently when the whole bag appears', () => {
    const overrides: CdpSystemOverrides = {
      userAgent: 'Test-Agent/1.0 (openheaders.io)',
      locale: 'fr-FR',
      timezoneId: 'Europe/Berlin',
      emulatedMedia: { colorScheme: 'dark' },
    };
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ overrides }))).toEqual([
      { kind: 'set-user-agent-override', userAgent: 'Test-Agent/1.0 (openheaders.io)' },
      { kind: 'set-locale-override', locale: 'fr-FR' },
      { kind: 'set-timezone-override', timezoneId: 'Europe/Berlin' },
      { kind: 'set-emulated-media', media: { colorScheme: 'dark' } },
    ]);
  });

  it('emits set-bypass-csp only when it changes', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ bypassCsp: true }))).toEqual([
      { kind: 'set-bypass-csp', enabled: true },
    ]);
  });

  it('emits set-bypass-service-worker only when it changes, in both directions', () => {
    const past = state({ bypassServiceWorker: true });
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, past)).toEqual([
      { kind: 'set-bypass-service-worker', bypass: true },
    ]);
    expect(reconcileTabControl(past, past)).toEqual([]);
    expect(reconcileTabControl(past, EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'set-bypass-service-worker', bypass: false },
    ]);
  });

  it('emits enable-fetch when patterns appear and disable-fetch when they vanish', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ fetchPatterns: [API_PATTERN] }))).toEqual([
      { kind: 'enable-fetch', patterns: [API_PATTERN], handleAuthRequests: false },
    ]);
    expect(reconcileTabControl(state({ fetchPatterns: [API_PATTERN] }), EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'disable-fetch' },
    ]);
  });

  it('treats equal-valued fetch patterns as unchanged (structural, not identity)', () => {
    const a = state({ fetchPatterns: [{ ...API_PATTERN }] });
    const b = state({ fetchPatterns: [{ ...API_PATTERN }] });
    expect(reconcileTabControl(a, b)).toEqual([]);
  });

  it('re-enables fetch when the pattern set changes', () => {
    const next = state({ fetchPatterns: [API_PATTERN, { urlPattern: '*://openheaders.io/auth' }] });
    expect(reconcileTabControl(state({ fetchPatterns: [API_PATTERN] }), next)).toEqual([
      { kind: 'enable-fetch', patterns: next.fetchPatterns, handleAuthRequests: false },
    ]);
  });

  it('carries handleAuthRequests on enable-fetch when an auth-capable rule is in scope', () => {
    expect(
      reconcileTabControl(
        EMPTY_TAB_CONTROL_STATE,
        state({ fetchPatterns: [API_PATTERN], fetchHandleAuthRequests: true }),
      ),
    ).toEqual([{ kind: 'enable-fetch', patterns: [API_PATTERN], handleAuthRequests: true }]);
  });

  it('re-enables fetch when only the auth flag flips on a non-empty pattern set', () => {
    const prev = state({ fetchPatterns: [API_PATTERN], fetchHandleAuthRequests: false });
    const next = state({ fetchPatterns: [API_PATTERN], fetchHandleAuthRequests: true });
    expect(reconcileTabControl(prev, next)).toEqual([
      { kind: 'enable-fetch', patterns: [API_PATTERN], handleAuthRequests: true },
    ]);
  });

  it('an auth-flag flip on an empty pattern set is a no-op (nothing to intercept)', () => {
    const prev = state({ fetchHandleAuthRequests: false });
    const next = state({ fetchHandleAuthRequests: true });
    expect(reconcileTabControl(prev, next)).toEqual([]);
  });

  it('adds a bootstrap script when a new key appears', () => {
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, state({ bootstrapScripts: [WRAPPER_SCRIPT] }))).toEqual([
      { kind: 'add-bootstrap-script', key: 'wrapper', source: 'globalThis.__oh_wrap__()' },
    ]);
  });

  it('removes a bootstrap script when its key is dropped', () => {
    expect(reconcileTabControl(state({ bootstrapScripts: [WRAPPER_SCRIPT] }), EMPTY_TAB_CONTROL_STATE)).toEqual([
      { kind: 'remove-bootstrap-script', key: 'wrapper' },
    ]);
  });

  it('removes then adds when a bootstrap script source changes (re-bootstrap)', () => {
    const next = state({ bootstrapScripts: [{ key: 'wrapper', source: 'globalThis.__oh_wrap_v2__()' }] });
    expect(reconcileTabControl(state({ bootstrapScripts: [WRAPPER_SCRIPT] }), next)).toEqual([
      { kind: 'remove-bootstrap-script', key: 'wrapper' },
      { kind: 'add-bootstrap-script', key: 'wrapper', source: 'globalThis.__oh_wrap_v2__()' },
    ]);
  });

  it('treats an equal-valued bootstrap set as unchanged (structural, not identity)', () => {
    const a = state({ bootstrapScripts: [{ ...WRAPPER_SCRIPT }] });
    const b = state({ bootstrapScripts: [{ ...WRAPPER_SCRIPT }] });
    expect(reconcileTabControl(a, b)).toEqual([]);
  });

  it('collects all removes before all adds when keys are both dropped and added', () => {
    const prev = state({
      bootstrapScripts: [
        { key: 'a', source: 'A' },
        { key: 'b', source: 'B' },
      ],
    });
    const next = state({
      bootstrapScripts: [
        { key: 'b', source: 'B' },
        { key: 'c', source: 'C' },
      ],
    });
    // `a` dropped → remove; `b` unchanged → no-op; `c` new → add. Removes first.
    expect(reconcileTabControl(prev, next)).toEqual([
      { kind: 'remove-bootstrap-script', key: 'a' },
      { kind: 'add-bootstrap-script', key: 'c', source: 'C' },
    ]);
  });

  it('a replay from empty re-issues the whole standing set', () => {
    const armed = state({
      cacheDisabled: true,
      networkConditions: SLOW_3G,
      overrides: UA_OVERRIDE,
      bypassCsp: true,
      fetchPatterns: [API_PATTERN],
      fetchHandleAuthRequests: true,
      bootstrapScripts: [WRAPPER_SCRIPT],
    });
    expect(reconcileTabControl(EMPTY_TAB_CONTROL_STATE, armed)).toEqual([
      { kind: 'set-cache-disabled', cacheDisabled: true },
      { kind: 'emulate-network-conditions', conditions: SLOW_3G },
      { kind: 'set-user-agent-override', userAgent: 'Test-Agent/1.0 (openheaders.io)' },
      { kind: 'set-bypass-csp', enabled: true },
      { kind: 'enable-fetch', patterns: [API_PATTERN], handleAuthRequests: true },
      { kind: 'add-bootstrap-script', key: 'wrapper', source: 'globalThis.__oh_wrap__()' },
    ]);
  });
});

describe('workerControlState', () => {
  const FULL = state({
    cacheDisabled: true,
    networkConditions: SLOW_3G,
    overrides: {
      userAgent: 'Test-Agent/1.0 (openheaders.io)',
      acceptLanguage: 'fr-FR',
      platform: 'Linux',
      locale: 'fr-FR',
      timezoneId: 'Europe/Berlin',
      emulatedMedia: { colorScheme: 'dark' },
    },
    bypassCsp: true,
    fetchPatterns: [API_PATTERN],
    fetchHandleAuthRequests: true,
    bootstrapScripts: [WRAPPER_SCRIPT],
  });

  it('keeps the Network/Fetch planes a worker target can run', () => {
    const worker = workerControlState(FULL);
    expect(worker.cacheDisabled).toBe(true);
    expect(worker.networkConditions).toEqual(SLOW_3G);
    expect(worker.fetchPatterns).toEqual([API_PATTERN]);
    expect(worker.fetchHandleAuthRequests).toBe(true);
  });

  it('drops the page-only planes — Page.setBypassCSP and the bootstrap scripts', () => {
    const worker = workerControlState(FULL);
    expect(worker.bypassCsp).toBe(false);
    expect(worker.bootstrapScripts).toEqual([]);
  });

  it('drops the service worker bypass: it is the page session’s', () => {
    expect(workerControlState(state({ bypassServiceWorker: true })).bypassServiceWorker).toBe(false);
  });

  it('splits the mixed overrides plane: keeps the UA triple, drops the Emulation facets', () => {
    expect(workerControlState(FULL).overrides).toEqual({
      userAgent: 'Test-Agent/1.0 (openheaders.io)',
      acceptLanguage: 'fr-FR',
      platform: 'Linux',
    });
  });

  it('projects an Emulation-only overrides set to null (no UA facet survives)', () => {
    const emulationOnly = state({ overrides: { locale: 'fr-FR', timezoneId: 'Europe/Berlin' } });
    expect(workerControlState(emulationOnly).overrides).toBeNull();
  });

  it('keeps a null overrides null', () => {
    expect(workerControlState(EMPTY_TAB_CONTROL_STATE).overrides).toBeNull();
  });

  it('reconciles to no page-only command — only Network/Fetch reach the worker', () => {
    const kinds = reconcileTabControl(EMPTY_TAB_CONTROL_STATE, workerControlState(FULL)).map((c) => c.kind);
    expect(kinds).toContain('enable-fetch');
    expect(kinds).toContain('set-user-agent-override');
    expect(kinds).not.toContain('set-bypass-csp');
    expect(kinds).not.toContain('set-locale-override');
    expect(kinds).not.toContain('set-timezone-override');
    expect(kinds).not.toContain('set-emulated-media');
    expect(kinds).not.toContain('add-bootstrap-script');
  });
});

describe('createInMemoryTabControlPort', () => {
  it('records each apply with the commands the diff produced', async () => {
    const port = createInMemoryTabControlPort();
    await port.apply(TARGET, state({ cacheDisabled: true }));
    expect(port.applied).toHaveLength(1);
    expect(port.applied[0]?.commands).toEqual([{ kind: 'set-cache-disabled', cacheDisabled: true }]);
  });

  it('diffs against the per-target last-applied state — a second apply is incremental', async () => {
    const port = createInMemoryTabControlPort();
    await port.apply(TARGET, state({ cacheDisabled: true }));
    await port.apply(TARGET, state({ cacheDisabled: true, bypassCsp: true }));
    expect(port.applied[1]?.commands).toEqual([{ kind: 'set-bypass-csp', enabled: true }]);
  });

  it('forget resets the memory so the next apply replays the whole state', async () => {
    const port = createInMemoryTabControlPort();
    await port.apply(TARGET, state({ cacheDisabled: true }));
    port.forget(TARGET);
    expect(port.forgotten).toEqual([TARGET]);
    await port.apply(TARGET, state({ cacheDisabled: true }));
    // Re-issued (not skipped as unchanged) because forget cleared the prev.
    expect(port.applied[1]?.commands).toEqual([{ kind: 'set-cache-disabled', cacheDisabled: true }]);
  });

  it('keys last-applied state by (tabId, sessionId) — child sessions diff independently', async () => {
    const port = createInMemoryTabControlPort();
    const child = { tabId: 7, sessionId: 'child-worker-1' };
    await port.apply(TARGET, state({ cacheDisabled: true }));
    await port.apply(child, state({ cacheDisabled: true }));
    // The child has no prior state, so it re-issues despite the root match.
    expect(port.applied[1]?.commands).toEqual([{ kind: 'set-cache-disabled', cacheDisabled: true }]);
  });

  it('records bootstrap add then remove as the desired script set changes', async () => {
    const port = createInMemoryTabControlPort();
    await port.apply(TARGET, state({ bootstrapScripts: [WRAPPER_SCRIPT] }));
    expect(port.applied[0]?.commands).toEqual([
      { kind: 'add-bootstrap-script', key: 'wrapper', source: 'globalThis.__oh_wrap__()' },
    ]);
    await port.apply(TARGET, EMPTY_TAB_CONTROL_STATE);
    expect(port.applied[1]?.commands).toEqual([{ kind: 'remove-bootstrap-script', key: 'wrapper' }]);
  });
});

describe('createInMemoryRequestControlPort', () => {
  it('records fulfill / continue / continue-response / answer-auth reactions in order', async () => {
    const port = createInMemoryRequestControlPort();
    await port.fulfill(TARGET, { requestId: 'r1', responseCode: 200 });
    await port.continueRequest(TARGET, { requestId: 'r2' });
    await port.continueResponse(TARGET, { requestId: 'r2b' });
    await port.continueWithAuth(TARGET, { requestId: 'r3', authChallengeResponse: { response: 'CancelAuth' } });
    expect(port.reactions.map((r) => r.kind)).toEqual([
      'fulfill',
      'continue',
      'continue-response',
      'continue-with-auth',
    ]);
  });

  it('records a getResponseBody call and answers from the scripted FIFO queue (D2b-2b)', async () => {
    const port = createInMemoryRequestControlPort();
    port.enqueueResponseBody({ body: 'first', base64Encoded: false });
    port.enqueueResponseBody({ body: 'second', base64Encoded: true });

    expect(await port.getResponseBody(TARGET, { requestId: 'r4' })).toEqual({ body: 'first', base64Encoded: false });
    expect(await port.getResponseBody(TARGET, { requestId: 'r5' })).toEqual({ body: 'second', base64Encoded: true });
    const isRead = (r: RecordedReaction): r is Extract<RecordedReaction, { kind: 'get-response-body' }> =>
      r.kind === 'get-response-body';
    expect(port.reactions.filter(isRead).map((r) => r.request.requestId)).toEqual(['r4', 'r5']);
  });

  it('defaults an unscripted getResponseBody to an empty body (so the eval still runs)', async () => {
    const port = createInMemoryRequestControlPort();
    expect(await port.getResponseBody(TARGET, { requestId: 'r6' })).toEqual({ body: '', base64Encoded: false });
  });

  it('rejects a getResponseBody scripted to fail (the unreadable-body path)', async () => {
    const port = createInMemoryRequestControlPort();
    port.rejectNextResponseBody('no resource with given identifier');
    await expect(port.getResponseBody(TARGET, { requestId: 'r7' })).rejects.toThrow(
      'no resource with given identifier',
    );
  });

  it('records a getRequestPostData call and answers from the scripted FIFO queue (D2b-2c)', async () => {
    const port = createInMemoryRequestControlPort();
    port.enqueueRequestPostData({ postData: 'first' });
    port.enqueueRequestPostData({ postData: 'second' });

    expect(await port.getRequestPostData(TARGET, { requestId: 'p1' })).toEqual({ postData: 'first' });
    expect(await port.getRequestPostData(TARGET, { requestId: 'p2' })).toEqual({ postData: 'second' });
    const isRead = (r: RecordedReaction): r is Extract<RecordedReaction, { kind: 'get-request-post-data' }> =>
      r.kind === 'get-request-post-data';
    expect(port.reactions.filter(isRead).map((r) => r.request.requestId)).toEqual(['p1', 'p2']);
  });

  it('defaults an unscripted getRequestPostData to an empty body', async () => {
    const port = createInMemoryRequestControlPort();
    expect(await port.getRequestPostData(TARGET, { requestId: 'p3' })).toEqual({ postData: '' });
  });

  it('rejects a getRequestPostData scripted to fail (the unreadable-body path)', async () => {
    const port = createInMemoryRequestControlPort();
    port.rejectNextRequestPostData('Request body has unsupported encoding');
    await expect(port.getRequestPostData(TARGET, { requestId: 'p4' })).rejects.toThrow(
      'Request body has unsupported encoding',
    );
  });
});
