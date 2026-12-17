/**
 * `startCdpFetchInterceptor` — the D2 rule-driven edge of the Fetch loop:
 * each `Fetch.requestPaused` is re-checked against the live rules and
 * answered (static `mock` → fulfill, static `body` → request-body rewrite,
 * everything else → pass-through), with a fulfill/rewrite reported as an
 * authoritative fire.
 */

import type { RequestOverride, ResponseOverride } from '@openheaders/core/request-lifecycle';
import type { RequestRecord, Rule } from '@openheaders/core/types';
import type { CdpAuthRequired, CdpFetchEvent, CdpRequestPaused } from '@openheaders/oracle/correlator-cdp';
import { createInMemoryEvalPort, createInMemoryRequestControlPort } from '@openheaders/oracle/correlator-cdp';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** Flush microtasks + a macrotask so a chained eval→fulfill→fire settles. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

import { startCdpFetchInterceptor } from '@/background/correlator-host/cdp-fetch-interceptor';
import { setMainFrameId } from '@/background/correlator-host/main-frame-registry';

function makePaused(overrides: Partial<CdpRequestPaused> = {}): CdpRequestPaused {
  return {
    method: 'Fetch.requestPaused',
    tabId: 7,
    sessionId: 'page',
    requestId: 'intercept-1',
    request: { url: 'https://api.openheaders.io/users', method: 'GET' },
    resourceType: 'Document',
    ...overrides,
  };
}

const ruleBase = {
  schemaVersion: 5 as const,
  uid: 'r1',
  path: 'rules/col-abc1/rule-r1',
  name: 'Test',
  enabled: true,
};

/** A debug-tier (unrestricted-reach) static mock over `api.openheaders.io`. */
function mockRule(overrides: Partial<Rule> = {}): Rule {
  return {
    ...ruleBase,
    type: 'response',
    conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['api.openheaders.io'] }],
    action: {
      responseSource: 'mock',
      statusCode: 201,
      responseHeaders: { 'X-Mock': 'yes' },
      responseBody: '{"mocked":true}',
      contentType: 'application/json',
      bodyType: 'static',
    },
    ...overrides,
  } as Rule;
}

function makeAuthRequired(overrides: Partial<CdpAuthRequired> = {}): CdpAuthRequired {
  return {
    method: 'Fetch.authRequired',
    tabId: 7,
    sessionId: 'page',
    requestId: 'auth-1',
    request: { url: 'https://staging.openheaders.io/', method: 'GET' },
    resourceType: 'Document',
    authChallenge: { source: 'Proxy', origin: 'https://staging.openheaders.io', scheme: 'basic', realm: 'dev' },
    ...overrides,
  };
}

/** A debug-tier auth rule over `staging.openheaders.io`. */
function authRule(overrides: Partial<Rule> = {}): Rule {
  return {
    ...ruleBase,
    type: 'auth',
    conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['staging.openheaders.io'] }],
    action: { username: 'devuser', password: 's3cr3t-pw' },
    ...overrides,
  } as Rule;
}

/** A controllable `subscribeFetch` seam — emit drives the listeners. */
function fakeFetchStream() {
  const listeners = new Set<(event: CdpFetchEvent) => void>();
  return {
    subscribeFetch: (listener: (event: CdpFetchEvent) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    emit: (event: CdpFetchEvent) => {
      for (const l of listeners) l(event);
    },
  };
}

function harness(rules: readonly Rule[]) {
  const stream = fakeFetchStream();
  const port = createInMemoryRequestControlPort();
  const evalPort = createInMemoryEvalPort();
  const fires: Array<{ tabId: number; record: RequestRecord }> = [];
  const pauses: Array<{ tabId: number; requestId: string; pausedMs: number }> = [];
  const responseOverrides: Array<{ tabId: number; requestId: string; override: ResponseOverride }> = [];
  const requestOverrides: Array<{ tabId: number; requestId: string; override: RequestOverride }> = [];
  const stop = startCdpFetchInterceptor({
    subscribeFetch: stream.subscribeFetch,
    requestControlPort: port,
    evalPort,
    getRules: () => rules,
    reportFire: (tabId, record) => fires.push({ tabId, record }),
    reportPause: (tabId, requestId, pausedMs) => pauses.push({ tabId, requestId, pausedMs }),
    reportResponseOverride: (tabId, requestId, override) => responseOverrides.push({ tabId, requestId, override }),
    reportRequestOverride: (tabId, requestId, override) => requestOverrides.push({ tabId, requestId, override }),
  });
  return { stream, port, evalPort, fires, pauses, responseOverrides, requestOverrides, stop };
}

describe('startCdpFetchInterceptor (D2)', () => {
  it('passes through when no rule matches the paused request', () => {
    const { stream, port, fires } = harness([]);

    stream.emit(makePaused({ requestId: 'a', sessionId: 'page' }));
    stream.emit(makePaused({ requestId: 'b', sessionId: 'child-1' }));

    expect(port.reactions).toEqual([
      { kind: 'continue', target: { tabId: 7, sessionId: 'page' }, request: { requestId: 'a' } },
      { kind: 'continue', target: { tabId: 7, sessionId: 'child-1' }, request: { requestId: 'b' } },
    ]);
    expect(fires).toHaveLength(0);
  });

  it('fulfills a matching static mock and reports an authoritative fire', async () => {
    const { stream, port, fires } = harness([mockRule()]);

    setMainFrameId(7, 'top');
    stream.emit(makePaused({ requestId: 'fx', networkId: 'net-9', frameId: 'top' }));
    await Promise.resolve();

    expect(port.reactions).toHaveLength(1);
    const reaction = port.reactions[0];
    if (reaction?.kind !== 'fulfill') throw new Error('expected fulfill');
    expect(reaction.target).toEqual({ tabId: 7, sessionId: 'page' });
    expect(reaction.response.requestId).toBe('fx');
    expect(reaction.response.responseCode).toBe(201);
    expect(reaction.response.responseHeaders).toEqual([
      { name: 'Content-Type', value: 'application/json' },
      { name: 'X-Mock', value: 'yes' },
    ]);
    expect(atob(reaction.response.body ?? '')).toBe('{"mocked":true}');

    expect(fires).toHaveLength(1);
    expect(fires[0]).toMatchObject({
      tabId: 7,
      record: {
        ruleUid: 'r1',
        url: 'https://api.openheaders.io/users',
        evidence: 'confirmed',
        requestId: 'page::net-9',
      },
    });
    expect(fires[0]?.record.resourceType).toBe('main_frame');

    stream.emit(makePaused({ requestId: 'fy', networkId: 'net-10', frameId: 'a frame' }));
    await Promise.resolve();
    expect(fires[1]?.record.resourceType).toBe('sub_frame');
  });

  it('rewrites the request body for a matching static request-body rule', async () => {
    const bodyRule: Rule = {
      ...ruleBase,
      type: 'request-body',
      conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['api.openheaders.io'] }],
      action: { bodyType: 'static', requestBody: '{"override":1}', resourceType: 'rest' },
    } as Rule;
    const { stream, port, fires } = harness([bodyRule]);

    stream.emit(makePaused({ requestId: 'bd', request: { url: 'https://api.openheaders.io/x', method: 'POST' } }));
    await Promise.resolve();

    const reaction = port.reactions[0];
    if (reaction?.kind !== 'continue') throw new Error('expected continue');
    expect(reaction.request.requestId).toBe('bd');
    expect(atob(reaction.request.postData ?? '')).toBe('{"override":1}');
    expect(fires).toHaveLength(1);
    expect(fires[0]?.record.ruleUid).toBe('r1');
  });

  it('annotates the fire with the rule pattern that matched the paused URL', async () => {
    const rule = mockRule({
      conditions: [
        {
          uid: 'cnd00001',
          type: 'url-filter',
          values: ['https://cdn.openheaders.io/*', 'https://api.openheaders.io/*'],
        },
      ],
    } as Partial<Rule>);
    const { stream, fires } = harness([rule]);

    stream.emit(makePaused({ requestId: 'fx', networkId: 'net-9' }));
    await Promise.resolve();

    expect(fires[0]?.record.pattern).toBe('https://api.openheaders.io/*');
  });

  it('leaves the fire pattern empty for a match-all rule with no URL conditions', async () => {
    const { stream, fires } = harness([mockRule({ conditions: [] })]);

    stream.emit(makePaused({ requestId: 'fx', networkId: 'net-9' }));
    await Promise.resolve();

    expect(fires[0]?.record.pattern).toBe('');
  });

  it('omits the fire requestId when the pause carries no networkId', async () => {
    const { stream, fires } = harness([mockRule()]);

    stream.emit(makePaused({ requestId: 'fx' }));
    await Promise.resolve();

    expect(fires[0]?.record.requestId).toBeUndefined();
  });

  it('stops answering after unsubscribe', () => {
    const { stream, port, stop } = harness([mockRule()]);

    stop();
    stream.emit(makePaused());

    expect(port.reactions).toHaveLength(0);
  });
});

describe('startCdpFetchInterceptor — network-source Response-stage round-trip (D2b-1)', () => {
  afterEach(() => vi.restoreAllMocks());

  /** A debug-tier network-source static response over `api.openheaders.io`. */
  const networkRule = (overrides: Partial<Rule> = {}): Rule =>
    mockRule({
      action: {
        responseSource: 'network',
        statusCode: 0,
        responseHeaders: { 'X-Mock': 'yes' },
        responseBody: '{"overridden":true}',
        contentType: '',
        bodyType: 'static',
      },
      ...overrides,
    } as Partial<Rule>);

  const responseStage = (overrides: Partial<CdpRequestPaused> = {}): CdpRequestPaused =>
    makePaused({
      requestId: 'resp-1',
      networkId: 'net-9',
      responseStatusCode: 200,
      responseStatusText: 'OK',
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      ...overrides,
    });

  it('continues the request stage with interceptResponse and does NOT fire yet', async () => {
    const { stream, port, fires } = harness([networkRule()]);

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();

    expect(port.reactions).toEqual([
      {
        kind: 'continue',
        target: { tabId: 7, sessionId: 'page' },
        request: { requestId: 'req-1', interceptResponse: true },
      },
    ]);
    expect(fires).toHaveLength(0);
  });

  it('fulfills at the Response stage with the literal body + merged headers, firing once', async () => {
    const { stream, port, fires } = harness([networkRule()]);

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    // The static network fulfill now reads the real body first (the `original`
    // for the override capture), so flush the read→fulfill chain.
    await settle();

    const fulfill = port.reactions.find((r) => r.kind === 'fulfill');
    if (fulfill?.kind !== 'fulfill') throw new Error('expected a fulfill');
    expect(fulfill.response.requestId).toBe('resp-1');
    expect(fulfill.response.responseCode).toBe(200);
    expect(atob(fulfill.response.body ?? '')).toBe('{"overridden":true}');
    expect(fulfill.response.responseHeaders).toEqual([
      { name: 'Content-Type', value: 'application/json' },
      { name: 'X-Mock', value: 'yes' },
    ]);

    // Exactly one fire — at the Response stage, keyed by the store id.
    expect(fires).toHaveLength(1);
    expect(fires[0]?.record.requestId).toBe('page::net-9');
  });

  it('reports a two-sided response override (served body + real original) for the dual view', async () => {
    const { stream, port, responseOverrides } = harness([networkRule()]);
    port.enqueueResponseBody({ body: '{"real":true}', base64Encoded: false });

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    await settle();

    // The real reply body is read before the fulfill so the override carries it.
    expect(port.reactions.some((r) => r.kind === 'get-response-body')).toBe(true);
    expect(responseOverrides).toHaveLength(1);
    const { requestId, override } = responseOverrides[0]!;
    expect(requestId).toBe('page::net-9');
    expect(override.served.body?.content).toBe('{"overridden":true}');
    expect(override.original?.body?.content).toBe('{"real":true}');
    expect(override.original?.statusCode).toBe(200);
  });

  it('releases the reply with continueResponse (no fire) when no rule still matches', async () => {
    const { stream, port, fires } = harness([networkRule()]);

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage({ request: { url: 'https://other.openheaders.io/x', method: 'GET' } }));
    await Promise.resolve();

    expect(port.reactions.some((r) => r.kind === 'continue-response')).toBe(true);
    expect(port.reactions.some((r) => r.kind === 'fulfill')).toBe(false);
    expect(fires).toHaveLength(0);
  });

  it('sums the request-stage and response-stage holds into one pausedByDebugMs', async () => {
    vi.spyOn(Date, 'now')
      .mockReturnValueOnce(1_000) // request-stage receipt
      .mockReturnValueOnce(1_004) // request-stage answer-land (hold = 4)
      .mockReturnValueOnce(2_000) // response-stage receipt
      .mockReturnValue(2_010); // fire `t` + response-stage measurement (hold = 10)
    const { stream, pauses, fires } = harness([networkRule()]);

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    await settle();

    expect(pauses).toEqual([{ tabId: 7, requestId: 'page::net-9', pausedMs: 14 }]);
    expect(fires).toHaveLength(1);
  });
});

describe('startCdpFetchInterceptor — mock+dynamic eval (D2b-2a)', () => {
  /** A debug-tier mock-source response with a DYNAMIC (user-JS) body. */
  const dynamicMock = (overrides: Partial<Rule> = {}): Rule =>
    mockRule({
      action: {
        responseSource: 'mock',
        statusCode: 200,
        responseHeaders: { 'X-Mock': 'yes' },
        responseBody: 'function buildResponse(){return {ok:1}}',
        contentType: 'application/json',
        bodyType: 'dynamic',
      },
      ...overrides,
    } as Partial<Rule>);

  it('evals buildResponse in the request frame and fulfills with the result, firing once', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicMock()]);
    evalPort.enqueue({ ok: true, value: '{"ok":1}' });

    stream.emit(makePaused({ requestId: 'dx', networkId: 'net-9', frameId: 'frame-1' }));
    await settle();

    // The eval ran in the request's frame, wrapping the user code, over the
    // request arg the injection path's buildResponse receives.
    expect(evalPort.calls).toHaveLength(1);
    const call = evalPort.calls[0];
    expect(call?.target).toEqual({ tabId: 7, sessionId: 'page' });
    expect(call?.frameId).toBe('frame-1');
    expect(call?.functionDeclaration).toContain('function buildResponse(){return {ok:1}}');
    expect(call?.arg).toEqual({ method: 'GET', url: 'https://api.openheaders.io/users', requestBody: '' });

    const fulfill = port.reactions.find((r) => r.kind === 'fulfill');
    if (fulfill?.kind !== 'fulfill') throw new Error('expected fulfill');
    expect(fulfill.response.requestId).toBe('dx');
    expect(fulfill.response.responseCode).toBe(200);
    expect(fulfill.response.responseHeaders).toEqual([
      { name: 'Content-Type', value: 'application/json' },
      { name: 'X-Mock', value: 'yes' },
    ]);
    expect(atob(fulfill.response.body ?? '')).toBe('{"ok":1}');

    // Exactly one fire, only after the fulfill landed, keyed by the store id.
    expect(fires).toHaveLength(1);
    expect(fires[0]?.record.requestId).toBe('page::net-9');
  });

  it('passes the outgoing request body to the eval arg', async () => {
    const { stream, evalPort } = harness([dynamicMock()]);
    evalPort.enqueue({ ok: true, value: '{}' });

    stream.emit(
      makePaused({
        requestId: 'dx',
        frameId: 'frame-1',
        request: { url: 'https://api.openheaders.io/u', method: 'POST', postData: '{"in":1}' },
      }),
    );
    await settle();

    expect(evalPort.calls[0]?.arg).toEqual({
      method: 'POST',
      url: 'https://api.openheaders.io/u',
      requestBody: '{"in":1}',
    });
  });

  it('releases the request (no fire) when the eval fails', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicMock()]);
    evalPort.enqueue({ ok: false, error: 'boom' });

    stream.emit(makePaused({ requestId: 'dx', networkId: 'net-9', frameId: 'frame-1' }));
    await settle();

    expect(evalPort.calls).toHaveLength(1);
    expect(port.reactions.some((r) => r.kind === 'fulfill')).toBe(false);
    const release = port.reactions.find((r) => r.kind === 'continue');
    if (release?.kind !== 'continue') throw new Error('expected release continue');
    expect(release.request).toEqual({ requestId: 'dx' });
    expect(fires).toHaveLength(0);
  });

  it('releases without evaluating (no fire) when the paused request has no frame', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicMock()]);

    stream.emit(makePaused({ requestId: 'dx', networkId: 'net-9' })); // no frameId
    await settle();

    expect(evalPort.calls).toHaveLength(0);
    expect(port.reactions.some((r) => r.kind === 'fulfill')).toBe(false);
    const release = port.reactions.find((r) => r.kind === 'continue');
    if (release?.kind !== 'continue') throw new Error('expected release continue');
    expect(release.request).toEqual({ requestId: 'dx' });
    expect(fires).toHaveLength(0);
  });
});

describe('startCdpFetchInterceptor — network+dynamic eval (D2b-2b)', () => {
  afterEach(() => vi.restoreAllMocks());

  /** A debug-tier network-source response with a DYNAMIC (modifyResponse) body. */
  const dynamicNetworkRule = (overrides: Partial<Rule> = {}): Rule =>
    mockRule({
      action: {
        responseSource: 'network',
        statusCode: 0,
        responseHeaders: { 'X-Mod': 'yes' },
        responseBody: 'function modifyResponse(a){return a.response}',
        contentType: '',
        bodyType: 'dynamic',
      },
      ...overrides,
    } as Partial<Rule>);

  const responseStage = (overrides: Partial<CdpRequestPaused> = {}): CdpRequestPaused =>
    makePaused({
      requestId: 'resp-1',
      networkId: 'net-9',
      frameId: 'frame-1',
      responseStatusCode: 200,
      responseStatusText: 'OK',
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      ...overrides,
    });

  it('reads the real body, evals modifyResponse over it, and fulfills the transformed body, firing once', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicNetworkRule()]);
    port.enqueueResponseBody({ body: '{"id":1}', base64Encoded: false });
    evalPort.enqueue({ ok: true, value: '{"id":1,"patched":true}' });

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    await settle();

    // The body was read at the Response stage by the interception id.
    const read = port.reactions.find((r) => r.kind === 'get-response-body');
    if (read?.kind !== 'get-response-body') throw new Error('expected get-response-body');
    expect(read.request).toEqual({ requestId: 'resp-1' });

    // The eval ran in the request frame over the faithful modifyArgs.
    expect(evalPort.calls).toHaveLength(1);
    const call = evalPort.calls[0];
    expect(call?.frameId).toBe('frame-1');
    expect(call?.functionDeclaration).toContain('function modifyResponse(a){return a.response}');
    expect(call?.arg).toMatchObject({
      method: 'GET',
      url: 'https://api.openheaders.io/users',
      response: '{"id":1}',
      responseType: 'application/json',
      responseJSON: { id: 1 },
    });

    const fulfill = port.reactions.find((r) => r.kind === 'fulfill');
    if (fulfill?.kind !== 'fulfill') throw new Error('expected fulfill');
    expect(fulfill.response.requestId).toBe('resp-1');
    expect(fulfill.response.responseCode).toBe(200); // status 0 keeps the real status
    expect(atob(fulfill.response.body ?? '')).toBe('{"id":1,"patched":true}');
    expect(fulfill.response.responseHeaders).toEqual([
      { name: 'Content-Type', value: 'application/json' },
      { name: 'X-Mod', value: 'yes' },
    ]);

    // Exactly one fire, only after the fulfill landed, keyed by the store id.
    expect(fires).toHaveLength(1);
    expect(fires[0]?.record.requestId).toBe('page::net-9');
  });

  it('still evals modifyResponse on a readable-but-empty body', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicNetworkRule()]);
    port.enqueueResponseBody({ body: '', base64Encoded: false });
    evalPort.enqueue({ ok: true, value: 'synthesized' });

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    await settle();

    expect(evalPort.calls).toHaveLength(1);
    expect(evalPort.calls[0]?.arg.response).toBe('');
    const fulfill = port.reactions.find((r) => r.kind === 'fulfill');
    if (fulfill?.kind !== 'fulfill') throw new Error('expected fulfill');
    expect(atob(fulfill.response.body ?? '')).toBe('synthesized');
    expect(fires).toHaveLength(1);
  });

  it('releases the real reply (continueResponse, no fire) when the eval fails', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicNetworkRule()]);
    port.enqueueResponseBody({ body: '{"id":1}', base64Encoded: false });
    evalPort.enqueue({ ok: false, error: 'boom' });

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    await settle();

    expect(evalPort.calls).toHaveLength(1);
    expect(port.reactions.some((r) => r.kind === 'fulfill')).toBe(false);
    const release = port.reactions.find((r) => r.kind === 'continue-response');
    if (release?.kind !== 'continue-response') throw new Error('expected continue-response');
    expect(release.request).toEqual({ requestId: 'resp-1' });
    expect(fires).toHaveLength(0);
  });

  it('releases the real reply (no fire) when the body read fails', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicNetworkRule()]);
    port.rejectNextResponseBody('no resource with given identifier');

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    await settle();

    expect(port.reactions.some((r) => r.kind === 'get-response-body')).toBe(true);
    // Unreadable body ⇒ never evaled, never fulfilled — the real reply is released.
    expect(evalPort.calls).toHaveLength(0);
    expect(port.reactions.some((r) => r.kind === 'fulfill')).toBe(false);
    expect(port.reactions.some((r) => r.kind === 'continue-response')).toBe(true);
    expect(fires).toHaveLength(0);
  });

  it('releases without reading the body or evaluating (no fire) when the reply has no frame', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicNetworkRule()]);

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage({ frameId: undefined }));
    await settle();

    expect(port.reactions.some((r) => r.kind === 'get-response-body')).toBe(false);
    expect(evalPort.calls).toHaveLength(0);
    const release = port.reactions.find((r) => r.kind === 'continue-response');
    if (release?.kind !== 'continue-response') throw new Error('expected continue-response');
    expect(release.request).toEqual({ requestId: 'resp-1' });
    expect(fires).toHaveLength(0);
  });

  it('sums the request-stage and response-stage holds (body read + eval included)', async () => {
    vi.spyOn(Date, 'now')
      .mockReturnValueOnce(1_000) // request-stage receipt
      .mockReturnValueOnce(1_004) // request-stage answer-land (hold = 4)
      .mockReturnValueOnce(2_000) // response-stage receipt
      .mockReturnValue(2_020); // fire `t` + response-stage measurement (hold = 20)
    const { stream, port, evalPort, pauses, fires } = harness([dynamicNetworkRule()]);
    port.enqueueResponseBody({ body: '{"id":1}', base64Encoded: false });
    evalPort.enqueue({ ok: true, value: '{"patched":1}' });

    stream.emit(makePaused({ requestId: 'req-1', networkId: 'net-9' }));
    await Promise.resolve();
    stream.emit(responseStage());
    await settle();

    expect(pauses).toEqual([{ tabId: 7, requestId: 'page::net-9', pausedMs: 24 }]);
    expect(fires).toHaveLength(1);
  });
});

describe('startCdpFetchInterceptor — request-body+dynamic eval (D2b-2c)', () => {
  afterEach(() => vi.restoreAllMocks());

  /** A debug-tier dynamic (modifyRequestBody) request-body rule over `api.openheaders.io`. */
  const dynamicBodyRule = (overrides: Partial<Rule> = {}): Rule =>
    ({
      ...ruleBase,
      type: 'request-body',
      conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['api.openheaders.io'] }],
      action: {
        bodyType: 'dynamic',
        requestBody: 'function modifyRequestBody(a){return a.body.toUpperCase()}',
        resourceType: 'rest',
      },
      ...overrides,
    }) as Rule;

  /** A POST paused at the Request stage with an inline outgoing body in a frame. */
  const bodyPaused = (overrides: Partial<CdpRequestPaused> = {}): CdpRequestPaused =>
    makePaused({
      requestId: 'rb-1',
      networkId: 'net-9',
      frameId: 'frame-1',
      request: { url: 'https://api.openheaders.io/u', method: 'POST', postData: '{"in":1}', hasPostData: true },
      ...overrides,
    });

  it('evals modifyRequestBody over the inline body and continues the rewritten body, firing once', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicBodyRule()]);
    evalPort.enqueue({ ok: true, value: '{"IN":1}' });

    stream.emit(bodyPaused());
    await settle();

    // No fallback read needed — the inline body fed the eval directly.
    expect(port.reactions.some((r) => r.kind === 'get-request-post-data')).toBe(false);
    expect(evalPort.calls).toHaveLength(1);
    const call = evalPort.calls[0];
    expect(call?.target).toEqual({ tabId: 7, sessionId: 'page' });
    expect(call?.frameId).toBe('frame-1');
    expect(call?.functionDeclaration).toContain('function modifyRequestBody(a){return a.body.toUpperCase()}');
    expect(call?.arg).toEqual({
      method: 'POST',
      url: 'https://api.openheaders.io/u',
      body: '{"in":1}',
      bodyAsJson: { in: 1 },
    });

    const cont = port.reactions.find((r) => r.kind === 'continue');
    if (cont?.kind !== 'continue') throw new Error('expected continue');
    expect(cont.request.requestId).toBe('rb-1');
    expect(atob(cont.request.postData ?? '')).toBe('{"IN":1}');

    // Exactly one fire, only after the continue landed, keyed by the store id.
    expect(fires).toHaveLength(1);
    expect(fires[0]?.record.requestId).toBe('page::net-9');
  });

  it('reads a large outgoing body via getRequestPostData when not inline', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicBodyRule()]);
    port.enqueueRequestPostData({ postData: '{"big":1}' });
    evalPort.enqueue({ ok: true, value: '{"big":1,"patched":true}' });

    // hasPostData flags a body, but it does not ride inline on the pause.
    stream.emit(
      bodyPaused({
        requestId: 'rb-2',
        request: { url: 'https://api.openheaders.io/u', method: 'POST', hasPostData: true },
      }),
    );
    await settle();

    const read = port.reactions.find((r) => r.kind === 'get-request-post-data');
    if (read?.kind !== 'get-request-post-data') throw new Error('expected get-request-post-data');
    expect(read.request).toEqual({ requestId: 'rb-2' });
    expect(evalPort.calls[0]?.arg).toEqual({
      method: 'POST',
      url: 'https://api.openheaders.io/u',
      body: '{"big":1}',
      bodyAsJson: { big: 1 },
    });

    const cont = port.reactions.find((r) => r.kind === 'continue');
    if (cont?.kind !== 'continue') throw new Error('expected continue');
    expect(atob(cont.request.postData ?? '')).toBe('{"big":1,"patched":true}');
    expect(fires).toHaveLength(1);
  });

  it('releases the request with its original body (no fire) when the eval fails', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicBodyRule()]);
    evalPort.enqueue({ ok: false, error: 'boom' });

    stream.emit(bodyPaused({ requestId: 'rb-3' }));
    await settle();

    expect(evalPort.calls).toHaveLength(1);
    const cont = port.reactions.find((r) => r.kind === 'continue');
    if (cont?.kind !== 'continue') throw new Error('expected release continue');
    expect(cont.request).toEqual({ requestId: 'rb-3' }); // no postData ⇒ original body
    expect(fires).toHaveLength(0);
  });

  it('releases without reading or evaluating (no fire) when the request has no frame', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicBodyRule()]);

    stream.emit(bodyPaused({ requestId: 'rb-4', frameId: undefined }));
    await settle();

    expect(port.reactions.some((r) => r.kind === 'get-request-post-data')).toBe(false);
    expect(evalPort.calls).toHaveLength(0);
    const cont = port.reactions.find((r) => r.kind === 'continue');
    if (cont?.kind !== 'continue') throw new Error('expected release continue');
    expect(cont.request).toEqual({ requestId: 'rb-4' });
    expect(fires).toHaveLength(0);
  });

  it('passes a bodyless request through untouched (no eval, no fire)', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicBodyRule()]);

    // A plain GET — no inline postData and no hasPostData flag.
    stream.emit(bodyPaused({ requestId: 'rb-5', request: { url: 'https://api.openheaders.io/u', method: 'GET' } }));
    await settle();

    expect(port.reactions.some((r) => r.kind === 'get-request-post-data')).toBe(false);
    expect(evalPort.calls).toHaveLength(0);
    const cont = port.reactions.find((r) => r.kind === 'continue');
    if (cont?.kind !== 'continue') throw new Error('expected pass-through continue');
    expect(cont.request).toEqual({ requestId: 'rb-5' });
    expect(fires).toHaveLength(0);
  });

  it('releases the request (no fire) when the outgoing body read fails', async () => {
    const { stream, port, evalPort, fires } = harness([dynamicBodyRule()]);
    port.rejectNextRequestPostData('Request body has unsupported encoding');

    stream.emit(
      bodyPaused({
        requestId: 'rb-6',
        request: { url: 'https://api.openheaders.io/u', method: 'POST', hasPostData: true },
      }),
    );
    await settle();

    expect(port.reactions.some((r) => r.kind === 'get-request-post-data')).toBe(true);
    expect(evalPort.calls).toHaveLength(0);
    const cont = port.reactions.find((r) => r.kind === 'continue');
    if (cont?.kind !== 'continue') throw new Error('expected release continue');
    expect(cont.request).toEqual({ requestId: 'rb-6' });
    expect(fires).toHaveLength(0);
  });
});

describe('startCdpFetchInterceptor — auth challenges (D3)', () => {
  it('answers a matching challenge with ProvideCredentials and reports an authoritative fire', async () => {
    const { stream, port, fires } = harness([authRule()]);

    stream.emit(makeAuthRequired({ requestId: 'ax' }));
    await Promise.resolve();

    expect(port.reactions).toHaveLength(1);
    const reaction = port.reactions[0];
    if (reaction?.kind !== 'continue-with-auth') throw new Error('expected continue-with-auth');
    expect(reaction.target).toEqual({ tabId: 7, sessionId: 'page' });
    expect(reaction.request).toEqual({
      requestId: 'ax',
      authChallengeResponse: { response: 'ProvideCredentials', username: 'devuser', password: 's3cr3t-pw' },
    });

    expect(fires).toHaveLength(1);
    expect(fires[0]).toMatchObject({ tabId: 7, record: { ruleUid: 'r1', evidence: 'confirmed' } });
  });

  it('annotates the auth fire with the rule pattern that matched the challenged URL', async () => {
    const rule = authRule({
      conditions: [{ uid: 'cnd00001', type: 'url-filter', values: ['https://staging.openheaders.io/*'] }],
    } as Partial<Rule>);
    const { stream, fires } = harness([rule]);

    stream.emit(makeAuthRequired());
    await Promise.resolve();

    expect(fires[0]?.record.pattern).toBe('https://staging.openheaders.io/*');
  });

  it('the auth fire record carries no credentials and no requestId (the auth event has no networkId)', async () => {
    const { stream, fires } = harness([authRule()]);

    stream.emit(makeAuthRequired());
    await Promise.resolve();

    const record = fires[0]?.record;
    expect(record?.requestId).toBeUndefined();
    // RequestRecord has no credential fields; assert the serialized record
    // never contains the secret value.
    expect(JSON.stringify(record)).not.toContain('s3cr3t-pw');
  });

  it('answers Default (no fire) when no auth rule owns the challenge', async () => {
    const { stream, port, fires } = harness([
      authRule({ conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['other.openheaders.io'] }] }),
    ]);

    stream.emit(makeAuthRequired());
    await Promise.resolve();

    expect(port.reactions).toEqual([
      {
        kind: 'continue-with-auth',
        target: { tabId: 7, sessionId: 'page' },
        request: { requestId: 'auth-1', authChallengeResponse: { response: 'Default' } },
      },
    ]);
    expect(fires).toHaveLength(0);
  });

  it('answers Default when there are no auth rules at all', () => {
    const { stream, port } = harness([mockRule()]);

    stream.emit(makeAuthRequired());

    expect(port.reactions).toEqual([
      {
        kind: 'continue-with-auth',
        target: { tabId: 7, sessionId: 'page' },
        request: { requestId: 'auth-1', authChallengeResponse: { response: 'Default' } },
      },
    ]);
  });
});

describe('startCdpFetchInterceptor — interception-hold recording (D4c)', () => {
  // The hold = answer-land − pause-receipt. Date.now's first call is the
  // receipt stamp; every later call (the fire `t`, the pause measurement) reads
  // the answer-land value, so the difference is the controlled hold.
  afterEach(() => vi.restoreAllMocks());

  it('records a material hold for a pass-through paused request, keyed by its store id', async () => {
    vi.spyOn(Date, 'now').mockReturnValueOnce(1_000).mockReturnValue(1_042);
    const { stream, pauses } = harness([]);

    stream.emit(makePaused({ requestId: 'a', sessionId: 'page', networkId: 'net-7' }));
    await Promise.resolve();

    expect(pauses).toEqual([{ tabId: 7, requestId: 'page::net-7', pausedMs: 42 }]);
  });

  it('records the hold for a fulfilled request (the hold is independent of the answer)', async () => {
    vi.spyOn(Date, 'now').mockReturnValueOnce(1_000).mockReturnValue(1_010);
    const { stream, pauses, fires } = harness([mockRule()]);

    stream.emit(makePaused({ requestId: 'fx', networkId: 'net-9' }));
    await Promise.resolve();

    expect(pauses).toEqual([{ tabId: 7, requestId: 'page::net-9', pausedMs: 10 }]);
    expect(fires).toHaveLength(1);
  });

  it('does not record an immaterial sub-threshold hold', async () => {
    vi.spyOn(Date, 'now').mockReturnValueOnce(1_000).mockReturnValue(1_002);
    const { stream, pauses } = harness([]);

    stream.emit(makePaused({ networkId: 'net-7' }));
    await Promise.resolve();

    expect(pauses).toHaveLength(0);
  });

  it('does not record a hold when the pause carries no networkId (no lifecycle to join)', async () => {
    vi.spyOn(Date, 'now').mockReturnValueOnce(1_000).mockReturnValue(9_999);
    const { stream, pauses } = harness([]);

    stream.emit(makePaused({}));
    await Promise.resolve();

    expect(pauses).toHaveLength(0);
  });
});
