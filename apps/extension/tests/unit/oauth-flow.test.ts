/**
 * oauth-flow — Authorization Code (± PKCE), Client Credentials,
 * Password Credentials, Refresh Token runners. We mock `chrome.identity.launchWebAuthFlow`
 * + `fetch` + the token-store's `putTokenBundle` + `getTokenBundle`
 * so each flow is exercised end-to-end without touching real network
 * or storage.
 */

import { createPublicKey, generateKeyPairSync, verify as nodeVerify } from 'node:crypto';
import { generateDpopKey, type OAuth2TokenBundle } from '@openheaders/core/oauth';
import type { OAuth2Auth } from '@openheaders/core/types';
import { __resetDpopNoncesForTests } from '@openheaders/oracle/live/request-exec/dpop-nonces';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();
// The factories below hand these fns over by value, and a factory runs
// the moment any static import reaches its module — hoisted with it.
const { launchMock, getRedirectUrlMock, putTokenBundleMock, getTokenBundleMock } = vi.hoisted(() => ({
  launchMock: vi.fn(),
  getRedirectUrlMock: vi.fn(() => 'https://test-ext.chromiumapp.org/'),
  putTokenBundleMock: vi.fn(),
  getTokenBundleMock: vi.fn(),
}));

vi.mock('@utils/browser-api', () => ({
  identity: {
    isAvailable: () => true,
    launchWebAuthFlow: launchMock,
    getRedirectURL: getRedirectUrlMock,
  },
  runtime: { lastError: null },
}));

vi.mock('@utils/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({
  putTokenBundle: putTokenBundleMock,
  getTokenBundle: getTokenBundleMock,
}));

vi.mock('@/shared/fetch/with-host-access', () => ({
  withHostAccess: (_url: string, fn: () => Promise<Response>) => fn(),
}));

// The shared refresh rate limiter is module-state; without a reset it
// leaks its minute-window across every test in this file and the 6th
// refresh against auth.openheaders.io waits the full 60s for budget.
// Import the limiter DIRECTLY from its submodule so the spec does not
// pull in `scheduler.ts`'s whole import chain at test-file load.
import { __resetRateLimiterForTests } from '@/background/modules/refresh-scheduler/rate-limiter';

vi.stubGlobal('fetch', fetchMock);

const makeConfig = (overrides: Partial<OAuth2Auth> = {}): OAuth2Auth => ({
  type: 'oauth2',
  credentialRef: 'oauth2-cred-test',
  flow: 'authorization-code-pkce',
  authorizationEndpoint: 'https://auth.openheaders.io/authorize',
  tokenEndpoint: 'https://auth.openheaders.io/token',
  clientId: 'client-123',
  scopes: ['read'],
  ...overrides,
});

// ── ArrayBuffer → Response helper ────────────────────────────────

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  launchMock.mockReset();
  putTokenBundleMock.mockReset();
  getTokenBundleMock.mockReset();
  __resetRateLimiterForTests();
  // Default: return a successful token response.
  fetchMock.mockResolvedValue(
    jsonResponse({ access_token: 'at-new', token_type: 'Bearer', expires_in: 3600, refresh_token: 'rf-new' }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ── Authorization Code + PKCE ────────────────────────────────────

describe('launchAuthorizationCodeFlow', () => {
  it('exchanges the redirect code for a token bundle and persists it', async () => {
    launchMock.mockImplementation(async (options: { url: string }) => {
      // Pull state out of the authorization URL and echo it back
      // alongside a code in the redirect — the runner verifies
      // state round-trip to reject CSRF.
      const url = new URL(options.url);
      const state = url.searchParams.get('state') ?? '';
      return `https://test-ext.chromiumapp.org/?code=auth-code-xyz&state=${state}`;
    });

    const { launchAuthorizationCodeFlow } = await import('@/background/modules/oauth-flow');
    const result = await launchAuthorizationCodeFlow(makeConfig());

    expect(result.bundle.accessToken).toBe('at-new');
    expect(result.bundle.refreshToken).toBe('rf-new');
    expect(result.redirectUri).toBe('https://test-ext.chromiumapp.org/');
    expect(putTokenBundleMock).toHaveBeenCalledWith(
      'oauth2-cred-test',
      expect.objectContaining({ accessToken: 'at-new' }),
      'person',
      expect.objectContaining({ type: 'oauth2', credentialRef: 'oauth2-cred-test' }),
      undefined,
    );

    // Verify the token-endpoint POST carried the PKCE verifier.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [tokenUrl, init] = fetchMock.mock.calls[0];
    expect(tokenUrl).toBe('https://auth.openheaders.io/token');
    expect((init as RequestInit).method).toBe('POST');
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('code')).toBe('auth-code-xyz');
    expect(body.get('code_verifier')).toBeTruthy();
  });

  it('rejects when the redirect omits the code', async () => {
    launchMock.mockResolvedValue('https://test-ext.chromiumapp.org/?state=anything');
    const { launchAuthorizationCodeFlow, OAuth2FlowError } = await import('@/background/modules/oauth-flow');
    await expect(launchAuthorizationCodeFlow(makeConfig())).rejects.toBeInstanceOf(OAuth2FlowError);
    expect(putTokenBundleMock).not.toHaveBeenCalled();
  });

  it('rejects when state does not round-trip (CSRF guard)', async () => {
    launchMock.mockResolvedValue('https://test-ext.chromiumapp.org/?code=c&state=stale');
    const { launchAuthorizationCodeFlow } = await import('@/background/modules/oauth-flow');
    await expect(launchAuthorizationCodeFlow(makeConfig())).rejects.toThrow(/state parameter did not round-trip/);
    expect(putTokenBundleMock).not.toHaveBeenCalled();
  });

  it('rejects when the provider returned error in the redirect', async () => {
    launchMock.mockResolvedValue(
      'https://test-ext.chromiumapp.org/?error=access_denied&error_description=user%20cancelled',
    );
    const { launchAuthorizationCodeFlow } = await import('@/background/modules/oauth-flow');
    await expect(launchAuthorizationCodeFlow(makeConfig())).rejects.toThrow(/access_denied/);
  });

  it('bubbles up a descriptive error when the token endpoint returns non-2xx', async () => {
    launchMock.mockImplementation(async (options: { url: string }) => {
      const url = new URL(options.url);
      const state = url.searchParams.get('state') ?? '';
      return `https://test-ext.chromiumapp.org/?code=abc&state=${state}`;
    });
    fetchMock.mockResolvedValue(new Response('invalid client', { status: 400, statusText: 'Bad Request' }));
    const { launchAuthorizationCodeFlow } = await import('@/background/modules/oauth-flow');
    await expect(launchAuthorizationCodeFlow(makeConfig())).rejects.toThrow(/Token endpoint returned 400/);
  });
});

describe('launchAuthorizationCodeFlow — plain authorization-code (no PKCE)', () => {
  it('omits the PKCE pair on both legs when grantType = authorization-code', async () => {
    let authUrl = '';
    launchMock.mockImplementation(async (options: { url: string }) => {
      authUrl = options.url;
      const url = new URL(options.url);
      const state = url.searchParams.get('state') ?? '';
      return `https://test-ext.chromiumapp.org/?code=auth-code-xyz&state=${state}`;
    });

    const { launchAuthorizationCodeFlow } = await import('@/background/modules/oauth-flow');
    const result = await launchAuthorizationCodeFlow(
      makeConfig({ grantType: 'authorization-code', clientSecret: 'shhh' }),
    );

    expect(result.bundle.accessToken).toBe('at-new');
    const authParams = new URL(authUrl).searchParams;
    expect(authParams.has('code_challenge')).toBe(false);
    expect(authParams.has('code_challenge_method')).toBe(false);

    const [, init] = fetchMock.mock.calls[0];
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.has('code_verifier')).toBe(false);
    expect(body.get('client_secret')).toBe('shhh');
  });
});

// ── Client Credentials ───────────────────────────────────────────

describe('performClientCredentialsFlow', () => {
  it('POSTs grant_type=client_credentials + client_secret and stores the bundle', async () => {
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    const result = await performClientCredentialsFlow(
      makeConfig({ flow: 'client-credentials', clientSecret: 'shhh' }),
      'person',
    );
    expect(result.accessToken).toBe('at-new');
    expect(putTokenBundleMock).toHaveBeenCalledWith(
      'oauth2-cred-test',
      expect.objectContaining({ accessToken: 'at-new' }),
      'person',
      expect.objectContaining({ type: 'oauth2', flow: 'client-credentials' }),
      undefined,
    );
    const [, init] = fetchMock.mock.calls[0];
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('client_secret')).toBe('shhh');
  });

  it('rejects when flow !== client-credentials', async () => {
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    await expect(performClientCredentialsFlow(makeConfig(), 'person')).rejects.toThrow(/flow=client-credentials/);
  });
});

// ── Password Credentials ─────────────────────────────────────────

describe('performPasswordCredentialsFlow', () => {
  const passwordConfig = (overrides: Partial<OAuth2Auth> = {}) =>
    makeConfig({
      flow: 'password-credentials',
      authorizationEndpoint: undefined,
      username: 'ops@openheaders.io',
      password: 'hunter2',
      ...overrides,
    });

  it('POSTs grant_type=password with username + password and stores the bundle', async () => {
    const { performPasswordCredentialsFlow } = await import('@/background/modules/oauth-flow');
    const result = await performPasswordCredentialsFlow(passwordConfig(), 'person');
    expect(result.accessToken).toBe('at-new');
    expect(putTokenBundleMock).toHaveBeenCalledWith(
      'oauth2-cred-test',
      expect.objectContaining({ accessToken: 'at-new' }),
      'person',
      expect.objectContaining({ type: 'oauth2', flow: 'password-credentials' }),
      undefined,
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://auth.openheaders.io/token');
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.get('grant_type')).toBe('password');
    expect(body.get('username')).toBe('ops@openheaders.io');
    expect(body.get('password')).toBe('hunter2');
  });

  it('rejects when flow !== password-credentials', async () => {
    const { performPasswordCredentialsFlow } = await import('@/background/modules/oauth-flow');
    await expect(performPasswordCredentialsFlow(makeConfig(), 'person')).rejects.toThrow(/flow=password-credentials/);
  });

  it('rejects when username or password is missing', async () => {
    const { performPasswordCredentialsFlow } = await import('@/background/modules/oauth-flow');
    await expect(performPasswordCredentialsFlow(passwordConfig({ password: undefined }), 'person')).rejects.toThrow(
      /password/,
    );
    expect(putTokenBundleMock).not.toHaveBeenCalled();
  });
});

// ── Flow-agnostic refresh dispatch ───────────────────────────────

describe('refreshCredential — password-credentials dispatch', () => {
  const passwordConfig = () =>
    makeConfig({
      flow: 'password-credentials',
      authorizationEndpoint: undefined,
      username: 'ops@openheaders.io',
      password: 'hunter2',
    });

  it('uses the refresh_token grant when the provider issued one', async () => {
    getTokenBundleMock.mockResolvedValue({
      accessToken: 'at-old',
      refreshToken: 'rf-old',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    });
    const { refreshCredential } = await import('@/background/modules/oauth-flow');
    await refreshCredential(passwordConfig());
    const [, init] = fetchMock.mock.calls[0];
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(putTokenBundleMock).toHaveBeenLastCalledWith(
      'oauth2-cred-test',
      expect.anything(),
      'host',
      expect.anything(),
      undefined,
    );
  });

  it('re-runs the password exchange when no refresh token exists', async () => {
    getTokenBundleMock.mockResolvedValue({
      accessToken: 'at-old',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    });
    const { refreshCredential } = await import('@/background/modules/oauth-flow');
    await refreshCredential(passwordConfig());
    const [, init] = fetchMock.mock.calls[0];
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.get('grant_type')).toBe('password');
    expect(putTokenBundleMock).toHaveBeenLastCalledWith(
      'oauth2-cred-test',
      expect.anything(),
      'host',
      expect.anything(),
      undefined,
    );
  });
});

// ── Refresh Token ────────────────────────────────────────────────

describe('performRefresh', () => {
  it('POSTs grant_type=refresh_token using the stored refresh token', async () => {
    const current: OAuth2TokenBundle = {
      accessToken: 'at-old',
      refreshToken: 'rf-old',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    };
    getTokenBundleMock.mockResolvedValue(current);
    const { performRefresh } = await import('@/background/modules/oauth-flow');
    const result = await performRefresh(makeConfig(), 'person');
    expect(result.accessToken).toBe('at-new');
    const [, init] = fetchMock.mock.calls[0];
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.get('refresh_token')).toBe('rf-old');
  });

  it('carries the old refresh_token forward when the provider omits it on refresh', async () => {
    const current: OAuth2TokenBundle = {
      accessToken: 'at-old',
      refreshToken: 'rf-persist',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    };
    getTokenBundleMock.mockResolvedValue(current);
    fetchMock.mockResolvedValue(jsonResponse({ access_token: 'at-new', expires_in: 3600 }));
    const { performRefresh } = await import('@/background/modules/oauth-flow');
    const result = await performRefresh(makeConfig(), 'person');
    expect(result.refreshToken).toBe('rf-persist');
    expect(putTokenBundleMock).toHaveBeenCalledWith(
      'oauth2-cred-test',
      expect.objectContaining({ refreshToken: 'rf-persist' }),
      'person',
      expect.objectContaining({ type: 'oauth2' }),
      undefined,
    );
  });

  it('rejects when no refresh_token is stored', async () => {
    getTokenBundleMock.mockResolvedValue({
      accessToken: 'at-old',
      tokenType: 'Bearer',
      scope: '',
      issuedAt: 1,
      expiresAt: 2,
    });
    const { performRefresh } = await import('@/background/modules/oauth-flow');
    await expect(performRefresh(makeConfig(), 'person')).rejects.toThrow(/No refresh_token available/);
  });

  it('POSTs to refreshEndpoint when the config overrides it (Okta-style distinct endpoint)', async () => {
    const current: OAuth2TokenBundle = {
      accessToken: 'at-old',
      refreshToken: 'rf-old',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    };
    getTokenBundleMock.mockResolvedValue(current);
    const { performRefresh } = await import('@/background/modules/oauth-flow');
    await performRefresh(makeConfig({ refreshEndpoint: 'https://auth.openheaders.io/oauth/refresh' }), 'person');
    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe('https://auth.openheaders.io/oauth/refresh');
  });

  it('attaches Authorization: Basic header when clientAuthentication = basic-header', async () => {
    const current: OAuth2TokenBundle = {
      accessToken: 'at-old',
      refreshToken: 'rf-old',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    };
    getTokenBundleMock.mockResolvedValue(current);
    const { performRefresh } = await import('@/background/modules/oauth-flow');
    await performRefresh(makeConfig({ clientAuthentication: 'basic-header', clientSecret: 'shh' }), 'person');
    const [, init] = fetchMock.mock.calls[0];
    const authHeader = (init as RequestInit).headers as Record<string, string>;
    // base64("client-123:shh") = Y2xpZW50LTEyMzpzaGg=
    expect(authHeader.Authorization).toBe('Basic Y2xpZW50LTEyMzpzaGg=');
    const body = (init as RequestInit).body as URLSearchParams;
    expect(body.has('client_id')).toBe(false);
    expect(body.has('client_secret')).toBe(false);
  });
});

// ── Signed assertions (RFC 7523) ─────────────────────────────────

const p256 = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const P256_PEM = p256.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

function segment(jwt: string, index: number): Record<string, unknown> {
  return JSON.parse(Buffer.from(jwt.split('.')[index], 'base64url').toString('utf8'));
}

function verifiesEs256(jwt: string): boolean {
  const [h, p, sig] = jwt.split('.');
  return nodeVerify(
    'sha256',
    Buffer.from(`${h}.${p}`),
    { key: p256.publicKey, dsaEncoding: 'ieee-p1363' },
    Buffer.from(sig, 'base64url'),
  );
}

function sentBody(): URLSearchParams {
  const [, init] = fetchMock.mock.calls[0];
  return (init as RequestInit).body as URLSearchParams;
}

describe('client assertion on the token POST', () => {
  it('private-key-jwt client credentials: client_assertion replaces the secret, verified under the key, no Basic header', async () => {
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    await performClientCredentialsFlow(
      makeConfig({
        flow: 'client-credentials',
        clientAuthentication: 'private-key-jwt',
        assertionAlgorithm: 'ES256',
        assertionPrivateKey: P256_PEM,
        assertionKeyId: 'key-1',
      }),
      'person',
    );
    const body = sentBody();
    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('client_id')).toBe('client-123');
    expect(body.has('client_secret')).toBe(false);
    expect(body.get('client_assertion_type')).toBe('urn:ietf:params:oauth:client-assertion-type:jwt-bearer');
    const assertion = body.get('client_assertion') ?? '';
    expect(segment(assertion, 0)).toEqual({ typ: 'JWT', kid: 'key-1', alg: 'ES256' });
    expect(segment(assertion, 1)).toMatchObject({
      iss: 'client-123',
      sub: 'client-123',
      aud: 'https://auth.openheaders.io/token',
    });
    expect(verifiesEs256(assertion)).toBe(true);
    const [, init] = fetchMock.mock.calls[0];
    expect(((init as RequestInit).headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('client-secret-jwt rides the refresh POST as an HS256 assertion keyed by the secret', async () => {
    getTokenBundleMock.mockResolvedValue({
      accessToken: 'at-old',
      refreshToken: 'rf-old',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    } satisfies OAuth2TokenBundle);
    const { performRefresh } = await import('@/background/modules/oauth-flow');
    await performRefresh(makeConfig({ clientAuthentication: 'client-secret-jwt', clientSecret: 'shh' }), 'person');
    const body = sentBody();
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.has('client_secret')).toBe(false);
    expect(segment(body.get('client_assertion') ?? '', 0)).toEqual({ typ: 'JWT', alg: 'HS256' });
  });

  it('a signing failure is the step-tagged precondition, before any fetch', async () => {
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    await expect(
      performClientCredentialsFlow(
        makeConfig({ flow: 'client-credentials', clientAuthentication: 'private-key-jwt', assertionPrivateKey: '' }),
        'person',
      ),
    ).rejects.toMatchObject({ step: 'client_credentials', message: /private key is required/ });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('performJwtBearerFlow', () => {
  const grant = (over: Partial<OAuth2Auth> = {}) =>
    makeConfig({
      flow: 'jwt-bearer',
      assertionIssuer: 'svc@openheaders.io',
      assertionAlgorithm: 'ES256',
      assertionPrivateKey: P256_PEM,
      scopes: ['read', 'write'],
      ...over,
    });

  it('POSTs grant_type=jwt-bearer with the signed assertion (iss / aud / scope) and stores the bundle', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ access_token: 'at-jwt', token_type: 'Bearer', expires_in: 3600 }));
    const { performJwtBearerFlow } = await import('@/background/modules/oauth-flow');
    const bundle = await performJwtBearerFlow(grant(), 'person', 'ws-1');
    expect(bundle.accessToken).toBe('at-jwt');
    expect(bundle.refreshToken).toBeUndefined();
    const body = sentBody();
    expect(body.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
    expect(body.has('scope')).toBe(false);
    const assertion = body.get('assertion') ?? '';
    expect(segment(assertion, 1)).toMatchObject({
      iss: 'svc@openheaders.io',
      aud: 'https://auth.openheaders.io/token',
      scope: 'read write',
    });
    expect(verifiesEs256(assertion)).toBe(true);
    expect(putTokenBundleMock).toHaveBeenCalledWith(
      'oauth2-cred-test',
      expect.objectContaining({ accessToken: 'at-jwt' }),
      'person',
      expect.objectContaining({ flow: 'jwt-bearer' }),
      'ws-1',
    );
  });

  it('rejects when flow !== jwt-bearer, and a blank issuer before any fetch', async () => {
    const { performJwtBearerFlow } = await import('@/background/modules/oauth-flow');
    await expect(performJwtBearerFlow(makeConfig(), 'person')).rejects.toThrow(/flow=jwt-bearer/);
    await expect(performJwtBearerFlow(grant({ assertionIssuer: undefined }), 'person')).rejects.toMatchObject({
      step: 'precondition',
      message: /assertion issuer/,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('refreshCredential — jwt-bearer dispatch', () => {
  it('re-runs the grant with a fresh assertion (no refresh token ever exists)', async () => {
    getTokenBundleMock.mockResolvedValue({
      accessToken: 'at-old',
      tokenType: 'Bearer',
      scope: 'read',
      issuedAt: 1,
      expiresAt: 2,
    } satisfies OAuth2TokenBundle);
    const { refreshCredential } = await import('@/background/modules/oauth-flow');
    await refreshCredential(
      makeConfig({
        flow: 'jwt-bearer',
        assertionIssuer: 'svc@openheaders.io',
        assertionAlgorithm: 'ES256',
        assertionPrivateKey: P256_PEM,
      }),
    );
    expect(sentBody().get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
  });
});

// ── DPoP (RFC 9449) on the token POST — twin of the oracle exchange ──

describe('DPoP-bound exchange (tokenBinding: dpop)', () => {
  beforeEach(() => __resetDpopNoncesForTests());

  function segment(jwt: string, index: number): Record<string, unknown> {
    return JSON.parse(Buffer.from(jwt.split('.')[index], 'base64url').toString('utf8'));
  }

  function verifiesUnderHeaderJwk(jwt: string): boolean {
    const [h, p, sig] = jwt.split('.');
    const key = createPublicKey({ key: segment(jwt, 0).jwk as Record<string, string>, format: 'jwk' });
    return nodeVerify(
      'sha256',
      Buffer.from(`${h}.${p}`),
      { key, dsaEncoding: 'ieee-p1363' },
      Buffer.from(sig, 'base64url'),
    );
  }

  function proofOf(call: number): string {
    const init = fetchMock.mock.calls[call][1] as RequestInit;
    const proof = (init.headers as Record<string, string>).DPoP;
    if (proof === undefined) throw new Error(`fetch call ${call} carried no DPoP header`);
    return proof;
  }

  const dpopConfig = () => makeConfig({ flow: 'client-credentials', clientSecret: 'shh', tokenBinding: 'dpop' });

  it('the POST carries a proof under a fresh ES256 key and the DPoP token comes back bound to it', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ access_token: 'at-bound', token_type: 'DPoP', expires_in: 3600 }));
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    const bundle = await performClientCredentialsFlow(dpopConfig(), 'person');
    const proof = proofOf(0);
    expect(segment(proof, 0)).toMatchObject({ typ: 'dpop+jwt', alg: 'ES256', jwk: { kty: 'EC', crv: 'P-256' } });
    expect(segment(proof, 1)).toMatchObject({ htm: 'POST', htu: 'https://auth.openheaders.io/token' });
    expect(segment(proof, 1)).not.toHaveProperty('ath');
    expect(verifiesUnderHeaderJwk(proof)).toBe(true);
    expect(bundle.tokenType).toBe('DPoP');
    expect(bundle.dpop).toMatchObject({ algorithm: 'ES256', publicJwk: segment(proof, 0).jwk });
    expect(putTokenBundleMock).toHaveBeenCalledWith('oauth2-cred-test', bundle, 'person', expect.anything(), undefined);
  });

  it('a provider that answers Bearer ignored the binding — the bundle stays plain', async () => {
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    const bundle = await performClientCredentialsFlow(dpopConfig(), 'person');
    expect(proofOf(0)).toBeTruthy();
    expect(bundle.dpop).toBeUndefined();
  });

  it('a use_dpop_nonce answer is repeated ONCE with the issued nonce, and the nonce rides the next POST up front', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'use_dpop_nonce' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', 'DPoP-Nonce': 'n-1' },
        }),
      )
      // A fresh Response per call — a body reads once.
      .mockImplementation(async () => jsonResponse({ access_token: 'at-bound', token_type: 'DPoP', expires_in: 3600 }));
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    const bundle = await performClientCredentialsFlow(dpopConfig(), 'person');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(segment(proofOf(0), 1)).not.toHaveProperty('nonce');
    expect(segment(proofOf(1), 1)).toMatchObject({ nonce: 'n-1' });
    expect(segment(proofOf(1), 0).jwk).toEqual(segment(proofOf(0), 0).jwk);
    expect(bundle.accessToken).toBe('at-bound');
    await performClientCredentialsFlow(dpopConfig(), 'person');
    expect(segment(proofOf(2), 1)).toMatchObject({ nonce: 'n-1' });
  });

  it('Send In: query is refused before any wire activity', async () => {
    const { performClientCredentialsFlow, OAuth2FlowError } = await import('@/background/modules/oauth-flow');
    await expect(performClientCredentialsFlow({ ...dpopConfig(), sendAs: 'query' }, 'person')).rejects.toBeInstanceOf(
      OAuth2FlowError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("the refresh proves with the bundle's BOUND key and the fresh token stays bound to it", async () => {
    const key = await generateDpopKey('ES256');
    getTokenBundleMock.mockResolvedValue({
      accessToken: 'at-old',
      refreshToken: 'rf-1',
      tokenType: 'DPoP',
      expiresAt: Date.now() - 1000,
      issuedAt: Date.now() - 3_600_000,
      scope: '',
      dpop: key,
    } satisfies OAuth2TokenBundle);
    fetchMock.mockResolvedValue(jsonResponse({ access_token: 'at-new', token_type: 'DPoP', expires_in: 3600 }));
    const { performRefresh } = await import('@/background/modules/oauth-flow');
    const bundle = await performRefresh(makeConfig({ tokenBinding: 'dpop' }), 'person');
    expect(segment(proofOf(0), 0).jwk).toEqual(key.publicJwk);
    expect(bundle.dpop).toBe(key);
    expect(bundle.refreshToken).toBe('rf-1');
  });

  it('a bearer config sends no proof', async () => {
    const { performClientCredentialsFlow } = await import('@/background/modules/oauth-flow');
    await performClientCredentialsFlow(makeConfig({ flow: 'client-credentials', clientSecret: 'shh' }), 'person');
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).DPoP).toBeUndefined();
  });
});
