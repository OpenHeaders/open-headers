/**
 * OIDC login e2e (Phase 5 slice 3) — the full flow over real sockets
 * against a REAL stub issuer: a local HTTP IdP serving discovery, an
 * authorize endpoint that 302s back with a code, a PKCE-verifying token
 * endpoint minting jose-signed ID tokens, and a JWKS route — so the
 * production verification path (remote JWKS fetch, RS256 signature,
 * iss/aud/exp, nonce) runs for real, no seams substituted.
 *
 * Daemon side mirrors the spine's composition: admission-wrapped
 * healthz ‖ oidc handlers on one bound HTTP socket, plus the WS server
 * for the final leg — the SSO-minted session token admitted at HELLO
 * as the directory user.
 */

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import {
  clearIdentitySnapshot,
  createDaemonAuthorizationService,
  createDaemonUser,
  DAEMON_CLI_CLIENT_ID,
  DAEMON_DESKTOP_CLIENT_ID,
  type DaemonAuthorizationService,
  ensureSyntheticIdentity,
  listDaemonAuthTokens,
  type ResolvedAuditEntry,
  resetAuditSink,
  setAuditSink,
  validateDaemonAuthToken,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { computeCodeChallenge, DEVICE_CODE_GRANT_TYPE, generateCodeVerifier } from '@openheaders/core/oauth';
import { PROTOCOL_VERSION, SYNC_HELLO_TYPE, SYNC_WELCOME_TYPE } from '@openheaders/core/protocol';
import { setHostStorage } from '@openheaders/core/storage';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createAdmissionControl } from '../../../src/daemon/admission-control';
import { createGateModeResolver } from '../../../src/daemon/gate-mode';
import { createHealthzHandler } from '../../../src/daemon/healthz';
import { createConsentRouter } from '../../../src/daemon/oauth/consent-route';
import { createOAuthHttp } from '../../../src/daemon/oauth/oauth-http';
import type { DaemonOidcConfig } from '../../../src/daemon/oidc/oidc-config';
import { createOidcHttpHandler } from '../../../src/daemon/oidc/oidc-http';
import {
  createDaemonOidcService,
  type DaemonOidcService,
  type OidcServiceDeps,
} from '../../../src/daemon/oidc/oidc-service';
import { type OracleWsServer, startOracleWsServer } from '../../../src/host-runtime/ws-server';
import { createHostStorageFake } from '../_host-storage-fake';

const CLIENT_ID = 'oh-daemon-e2e';

interface StubIssuer {
  readonly issuer: string;
  /** email/name/nonce-behavior the next ID token carries. */
  setUser(user: { email: string; name?: string; emailVerified?: boolean }): void;
  close(): Promise<void>;
}

interface PendingCode {
  readonly challenge: string;
  readonly nonce: string;
  readonly redirectUri: string;
}

async function listen(server: Server): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve(typeof addr === 'object' && addr ? addr.port : 0);
    });
  });
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
  });
}

function json(res: ServerResponse, payload: unknown, status = 200): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(payload));
}

/** A minimal, spec-honest OIDC provider on a real loopback socket. */
async function startStubIssuer(): Promise<StubIssuer> {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'stub-key', alg: 'RS256', use: 'sig' };
  const codes = new Map<string, PendingCode>();
  let user: { email: string; name?: string; emailVerified?: boolean } = { email: 'alice@openheaders.io' };
  let issuer = '';
  let codeSeq = 0;

  const server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', issuer);
      if (url.pathname === '/.well-known/openid-configuration') {
        json(res, {
          issuer,
          authorization_endpoint: `${issuer}/authorize`,
          token_endpoint: `${issuer}/token`,
          jwks_uri: `${issuer}/jwks`,
        });
        return;
      }
      if (url.pathname === '/jwks') {
        json(res, { keys: [jwk] });
        return;
      }
      if (url.pathname === '/authorize') {
        // The user "signs in" instantly: mint a code bound to the PKCE
        // challenge + nonce and bounce back to the client's redirect_uri.
        const redirectUri = url.searchParams.get('redirect_uri') ?? '';
        const code = `code-${++codeSeq}`;
        codes.set(code, {
          challenge: url.searchParams.get('code_challenge') ?? '',
          nonce: url.searchParams.get('nonce') ?? '',
          redirectUri,
        });
        const back = new URL(redirectUri);
        back.searchParams.set('code', code);
        back.searchParams.set('state', url.searchParams.get('state') ?? '');
        res.statusCode = 302;
        res.setHeader('location', back.toString());
        res.end();
        return;
      }
      if (url.pathname === '/token' && req.method === 'POST') {
        const body = new URLSearchParams(await readBody(req));
        const pending = codes.get(body.get('code') ?? '');
        codes.delete(body.get('code') ?? '');
        const verifier = body.get('code_verifier') ?? '';
        const { createHash } = await import('node:crypto');
        const challenge = createHash('sha256').update(verifier).digest('base64url');
        if (!pending || challenge !== pending.challenge || body.get('redirect_uri') !== pending.redirectUri) {
          json(res, { error: 'invalid_grant' }, 400);
          return;
        }
        const idToken = await new SignJWT({
          nonce: pending.nonce,
          email: user.email,
          ...(user.emailVerified !== undefined ? { email_verified: user.emailVerified } : {}),
          ...(user.name ? { name: user.name } : {}),
        })
          .setProtectedHeader({ alg: 'RS256', kid: 'stub-key' })
          .setIssuer(issuer)
          .setAudience(CLIENT_ID)
          .setSubject('stub-subject')
          .setIssuedAt()
          .setExpirationTime('5m')
          .sign(privateKey);
        json(res, { access_token: 'stub-access', token_type: 'Bearer', id_token: idToken });
        return;
      }
      res.statusCode = 404;
      res.end();
    })();
  });
  const port = await listen(server);
  issuer = `http://127.0.0.1:${port}`;
  return {
    issuer,
    setUser(next) {
      user = next;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

interface DaemonRig {
  readonly origin: string;
  close(): Promise<void>;
}

/**
 * The spine's HTTP composition for this plane: admission → healthz ‖
 * oauth ‖ oidc. The OAuth plane rides beside the OIDC routes the way
 * the spine composes it, so the authorization arm's redirect lands on
 * a real page.
 */
async function startDaemonHttp(
  service: DaemonOidcService,
  options: { trustedProxy?: boolean; authorization?: DaemonAuthorizationService } = {},
): Promise<DaemonRig> {
  const admission = createAdmissionControl({ oidcEnabled: true });
  const healthz = createHealthzHandler();
  let origin = '';
  const consent = createConsentRouter({ spaServed: () => false });
  const oidc = createOidcHttpHandler({
    service,
    consent,
    ...(options.trustedProxy ? { trustedProxy: true } : {}),
  });
  const authorization = options.authorization ?? createDaemonAuthorizationService();
  const oauth = createOAuthHttp({
    authorization,
    resolvePeer: admission.resolvePeer,
    gateMode: createGateModeResolver({
      ssoProvider: () => service.providerLabel(),
      setupMeta: async () => ({ unclaimed: false, requiresCode: false }),
      passwordEnabled: async () => false,
    }),
    passwordLogin: null,
    consent,
  });
  const composed = admission.wrapHttpHandler(
    (req, res) => healthz(req, res) || oauth.handler(req, res) || oidc(req, res),
  );
  const server = createServer((req, res) => {
    if (!composed(req, res)) {
      res.statusCode = 400;
      res.end();
    }
  });
  const port = await listen(server);
  origin = `http://127.0.0.1:${port}`;
  return {
    origin,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

interface RedirectHop {
  readonly status: number;
  readonly location: string;
  readonly setCookie: string[];
}

/** GET without following redirects; returns status + Location + Set-Cookie. */
async function getRedirect(url: string, headers?: Record<string, string>): Promise<RedirectHop> {
  const response = await fetch(url, { redirect: 'manual', ...(headers ? { headers } : {}) });
  return {
    status: response.status,
    location: response.headers.get('location') ?? '',
    setCookie: response.headers.getSetCookie(),
  };
}

/** The `name=value` pair of the login-binding cookie a hop set, '' when absent. */
function bindingPair(setCookie: string[]): string {
  const found = setCookie.find(
    (entry) => entry.startsWith('oh-oidc-bind=') || entry.startsWith('__Host-oh-oidc-bind='),
  );
  return found ? found.split(';', 1)[0] : '';
}

/** Drive start → authorize → callback (binding cookie carried); returns the SPA fragment the flow ends on. */
async function runLoginFlow(daemonOrigin: string): Promise<string> {
  const start = await getRedirect(`${daemonOrigin}/auth/oidc/start`);
  expect(start.status).toBe(302);
  const cookie = bindingPair(start.setCookie);
  expect(cookie).toMatch(/^oh-oidc-bind=.+/);
  const authorize = await getRedirect(start.location);
  expect(authorize.status).toBe(302);
  expect(authorize.location.startsWith(`${daemonOrigin}/auth/oidc/callback`)).toBe(true);
  const callback = await getRedirect(authorize.location, { cookie });
  expect(callback.status).toBe(302);
  return callback.location;
}

let issuerStub: StubIssuer | null = null;
let daemonRig: DaemonRig | null = null;
let wsServer: OracleWsServer | null = null;
let audits: ResolvedAuditEntry[] = [];

function buildService(overrides: Partial<DaemonOidcConfig> = {}, deps: OidcServiceDeps = {}): DaemonOidcService {
  if (!issuerStub) throw new Error('issuer not started');
  return createDaemonOidcService({ issuer: issuerStub.issuer, clientId: CLIENT_ID, ...overrides }, deps);
}

beforeAll(() => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
});

beforeEach(async () => {
  audits = [];
  setAuditSink((entry) => audits.push(entry));
  setHostStorage(createHostStorageFake());
  await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-07-10T00:00:00.000Z' });
  issuerStub = await startStubIssuer();
});

afterEach(async () => {
  await wsServer?.close();
  wsServer = null;
  await daemonRig?.close();
  daemonRig = null;
  await issuerStub?.close();
  issuerStub = null;
  resetAuditSink();
  clearIdentitySnapshot();
});

describe('OIDC login e2e — stub issuer over real sockets', () => {
  it('start → authorize → callback → claim mints a session token HELLO admits as the directory user', async () => {
    const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    if (!created.ok) throw new Error('directory create failed');
    const service = buildService();
    daemonRig = await startDaemonHttp(service);

    const fragment = await runLoginFlow(daemonRig.origin);
    expect(fragment).toMatch(/^\/#oidc=/);
    const claimCode = decodeURIComponent(fragment.slice('/#oidc='.length));

    // Claim swaps the one-shot code for the session token…
    const claim = await fetch(`${daemonRig.origin}/auth/oidc/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: daemonRig.origin },
      body: JSON.stringify({ code: claimCode }),
    });
    expect(claim.status).toBe(200);
    const claimed = (await claim.json()) as { ok: boolean; secret: string };
    expect(claimed.ok).toBe(true);
    expect(claimed.secret).toMatch(/^oh_/);
    // …one-shot: the same code is spent.
    const replay = await fetch(`${daemonRig.origin}/auth/oidc/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: daemonRig.origin },
      body: JSON.stringify({ code: claimCode }),
    });
    expect(replay.status).toBe(404);

    // The token is bound to Alice and expires (default 30 days).
    const validated = await validateDaemonAuthToken(claimed.secret);
    expect(validated.ok).toBe(true);
    if (validated.ok) expect(validated.userId).toBe(created.record.user.id);
    const expired = await validateDaemonAuthToken(claimed.secret, {
      now: () => Date.now() + 31 * 24 * 60 * 60_000,
    });
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.reason).toBe('expired');

    // Final leg: a real HELLO over a real WS socket admits AS Alice.
    const port = await new Promise<number>((resolve) => {
      const probe = createServer();
      probe.listen(0, '127.0.0.1', () => {
        const addr = probe.address();
        const p = typeof addr === 'object' && addr ? addr.port : 0;
        probe.close(() => resolve(p));
      });
    });
    wsServer = await startOracleWsServer({
      host: '127.0.0.1',
      port,
      handshakeIdentity: { role: 'daemon', nodeId: 'oidc-e2e-node', agent: '@openheaders/daemon@test' },
    });
    const client = new WebSocket(`ws://127.0.0.1:${port}`);
    await new Promise<void>((resolve, reject) => {
      client.once('open', () => resolve());
      client.once('error', reject);
    });
    const welcome = new Promise<{ accepted: boolean }>((resolve) => {
      client.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_WELCOME_TYPE) resolve(msg);
      });
    });
    client.send(
      JSON.stringify({
        type: SYNC_HELLO_TYPE,
        protocolVersion: PROTOCOL_VERSION,
        role: 'web',
        nodeId: 'oidc-web-tab',
        workspaceId: '__global__',
        agent: '@openheaders/web@test',
        authToken: claimed.secret,
      }),
    );
    expect((await welcome).accepted).toBe(true);
    client.close();
    const gate = audits.find((a) => a.capability === 'daemon.admission' && a.actorUserId === created.record.user.id);
    expect(gate?.decision.allow).toBe(true);
  });

  it('an email the directory does not hold is refused in the callback redirect', async () => {
    issuerStub?.setUser({ email: 'mallory@openheaders.io' });
    daemonRig = await startDaemonHttp(buildService());
    const fragment = await runLoginFlow(daemonRig.origin);
    expect(fragment).toBe('/#oidc-error=unknown-user');
  });

  it('autoProvision admits a fresh email and the minted token resolves to the new user', async () => {
    issuerStub?.setUser({ email: 'carol@openheaders.io', name: 'Carol C.' });
    daemonRig = await startDaemonHttp(buildService({ autoProvision: true }));
    const fragment = await runLoginFlow(daemonRig.origin);
    expect(fragment).toMatch(/^\/#oidc=/);
    const claim = await fetch(`${daemonRig.origin}/auth/oidc/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: decodeURIComponent(fragment.slice('/#oidc='.length)) }),
    });
    const claimed = (await claim.json()) as { ok: boolean; secret: string };
    const validated = await validateDaemonAuthToken(claimed.secret);
    expect(validated.ok).toBe(true);
    if (validated.ok) expect(validated.userId).toBeTruthy();
  });

  it('meta answers JSON with the provider label; foreign-origin claims are refused at admission', async () => {
    daemonRig = await startDaemonHttp(buildService({ providerLabel: 'Stub SSO' }));
    const meta = await fetch(`${daemonRig.origin}/auth/oidc/meta`);
    expect(meta.headers.get('content-type')).toContain('application/json');
    expect(await meta.json()).toEqual({ enabled: true, provider: 'Stub SSO' });
    // A drive-by page's POST dies at the admission wall, not in the handler.
    const forged = await fetch(`${daemonRig.origin}/auth/oidc/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example.com' },
      body: JSON.stringify({ code: 'whatever' }),
    });
    expect(forged.status).toBe(403);
  });

  it('a replayed callback (spent state) redirects into the error fragment', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    daemonRig = await startDaemonHttp(buildService());
    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start`);
    const cookie = bindingPair(start.setCookie);
    const authorize = await getRedirect(start.location);
    const first = await getRedirect(authorize.location, { cookie });
    expect(first.location).toMatch(/^\/#oidc=/);
    const replayed = await getRedirect(authorize.location, { cookie });
    expect(replayed.location).toBe('/#oidc-error=state-mismatch');
  });

  it('a callback without or with a foreign binding cookie is refused like a forged state', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    daemonRig = await startDaemonHttp(buildService());
    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start`);
    const cookie = bindingPair(start.setCookie);
    const authorize = await getRedirect(start.location);
    // The forwarded-callback victim: no cookie at all.
    const noCookie = await getRedirect(authorize.location);
    expect(noCookie.status).toBe(302);
    expect(noCookie.location).toBe('/#oidc-error=state-mismatch');
    // A cookie from some other flow: refused AND the state is spent…
    const foreign = await getRedirect(authorize.location, { cookie: 'oh-oidc-bind=not-the-flow-nonce' });
    expect(foreign.location).toBe('/#oidc-error=state-mismatch');
    // …so even the legitimate browser can no longer complete it.
    const legitimate = await getRedirect(authorize.location, { cookie });
    expect(legitimate.location).toBe('/#oidc-error=state-mismatch');
  });

  it('start sets the binding cookie (HttpOnly, Lax) and the callback clears it on every outcome', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    daemonRig = await startDaemonHttp(buildService());
    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start`);
    const minted = start.setCookie.find((entry) => entry.startsWith('oh-oidc-bind='));
    expect(minted).toContain('HttpOnly');
    expect(minted).toContain('SameSite=Lax');
    expect(minted).toContain('Path=/');
    expect(minted).toContain('Max-Age=600');
    // Plain-http loopback bind: the fallback name, no Secure.
    expect(minted).not.toContain('Secure');
    const cookie = bindingPair(start.setCookie);
    const authorize = await getRedirect(start.location);
    const success = await getRedirect(authorize.location, { cookie });
    expect(success.location).toMatch(/^\/#oidc=/);
    expect(success.setCookie.find((entry) => entry.startsWith('oh-oidc-bind='))).toContain('Max-Age=0');
    // Refusal path clears it too.
    const refused = await getRedirect(`${daemonRig.origin}/auth/oidc/callback?code=x&state=forged`, { cookie });
    expect(refused.location).toBe('/#oidc-error=state-mismatch');
    expect(refused.setCookie.find((entry) => entry.startsWith('oh-oidc-bind='))).toContain('Max-Age=0');
  });

  it('the authorization arm: start?authorize=<id> → provider → callback approves the record, lands on the consent page, the token endpoint mints', async () => {
    const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    if (!created.ok) throw new Error('directory create failed');
    const authorization = createDaemonAuthorizationService({ generateId: () => 'auth-1' });
    // The OAuth plane's audited verb is the seam the spine wires; here
    // the same authorization service is bound directly.
    const service = buildService({}, { approveAuthorization: (id, userId) => authorization.approve(id, userId) });
    daemonRig = await startDaemonHttp(service, { authorization });
    const begun = await authorization.beginDevice({
      clientId: DAEMON_CLI_CLIENT_ID,
      peer: '127.0.0.1',
      deviceLabel: 'laptop',
    });
    if (!begun.ok) throw new Error('device start failed');

    // The consent page offers the provider into the authorization arm.
    const page = await (await fetch(`${daemonRig.origin}/auth/oauth/authorize/auth-1`)).text();
    expect(page).toContain('href="/auth/oidc/start?authorize=auth-1"');

    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start?authorize=auth-1`);
    expect(start.status).toBe(302);
    const cookie = bindingPair(start.setCookie);
    const authorize = await getRedirect(start.location);
    const callback = await getRedirect(authorize.location, { cookie });
    expect(callback.status).toBe(302);
    expect(callback.location).toBe('/auth/oauth/authorize/auth-1');
    // No browser session and no claim code: the callback minted nothing.
    expect(await listDaemonAuthTokens()).toHaveLength(0);
    const approvedPage = await fetch(`${daemonRig.origin}/auth/oauth/authorize/auth-1`);
    expect(approvedPage.status).toBe(200);
    expect(await approvedPage.text()).toContain('Device approved');

    // The device redeems its credential at the token endpoint, bound to Alice.
    const minted = await fetch(`${daemonRig.origin}/auth/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: DEVICE_CODE_GRANT_TYPE,
        device_code: begun.deviceCode,
        client_id: DAEMON_CLI_CLIENT_ID,
      }).toString(),
    });
    expect(minted.status).toBe(200);
    const payload = (await minted.json()) as { access_token: string; token_type: string };
    expect(payload.token_type).toBe('Bearer');
    const validated = await validateDaemonAuthToken(payload.access_token);
    expect(validated.ok).toBe(true);
    if (validated.ok) expect(validated.userId).toBe(created.record.user.id);
    const [token] = await listDaemonAuthTokens();
    expect(token).toMatchObject({ kind: 'session', userId: created.record.user.id, label: 'device:cli:laptop' });
  });

  it("the authorization arm on the code grant: the callback 302s straight to the client's redirect with code, state and iss; the verifier redeems", async () => {
    const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    if (!created.ok) throw new Error('directory create failed');
    const authorization = createDaemonAuthorizationService({ generateId: () => 'auth-1' });
    const service = buildService({}, { approveAuthorization: (id, userId) => authorization.approve(id, userId) });
    daemonRig = await startDaemonHttp(service, { authorization });
    const verifier = generateCodeVerifier((n) => crypto.getRandomValues(new Uint8Array(n)));
    const challenge = await computeCodeChallenge(verifier, async (bytes) => {
      const buf = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(buf).set(bytes);
      return new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    });
    const begun = authorization.beginCode({
      clientId: DAEMON_DESKTOP_CLIENT_ID,
      redirectUri: 'http://127.0.0.1:8137/oauth/callback',
      state: 'st-1',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      peer: '127.0.0.1',
    });
    if (!begun.ok) throw new Error('code start failed');

    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start?authorize=auth-1`);
    const cookie = bindingPair(start.setCookie);
    const authorize = await getRedirect(start.location);
    const callback = await getRedirect(authorize.location, { cookie });
    expect(callback.status).toBe(302);
    const target = new URL(callback.location);
    expect(`${target.origin}${target.pathname}`).toBe('http://127.0.0.1:8137/oauth/callback');
    expect(target.searchParams.get('state')).toBe('st-1');
    expect(target.searchParams.get('iss')).toBe(daemonRig.origin);
    const code = target.searchParams.get('code') ?? '';
    expect(code).not.toBe('');
    // Approval minted nothing; the client's redemption does.
    expect(await listDaemonAuthTokens()).toHaveLength(0);
    const minted = await fetch(`${daemonRig.origin}/auth/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: 'http://127.0.0.1:8137/oauth/callback',
        client_id: DAEMON_DESKTOP_CLIENT_ID,
      }).toString(),
    });
    expect(minted.status).toBe(200);
    const [token] = await listDaemonAuthTokens();
    expect(token).toMatchObject({ kind: 'session', userId: created.record.user.id, label: 'device:desktop' });
  });

  it('the authorization arm lands a refused sign-in beside the record with a fixed sentence', async () => {
    issuerStub?.setUser({ email: 'mallory@openheaders.io' });
    const authorization = createDaemonAuthorizationService({ generateId: () => 'auth-1' });
    const service = buildService({}, { approveAuthorization: (id, userId) => authorization.approve(id, userId) });
    daemonRig = await startDaemonHttp(service, { authorization });
    const begun = await authorization.beginDevice({ clientId: DAEMON_CLI_CLIENT_ID, peer: '127.0.0.1' });
    if (!begun.ok) throw new Error('device start failed');
    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start?authorize=auth-1`);
    const cookie = bindingPair(start.setCookie);
    const authorize = await getRedirect(start.location);
    const callback = await getRedirect(authorize.location, { cookie });
    expect(callback.location).toBe('/auth/oauth/authorize/auth-1?error=unknown-user');
    const page = await (await fetch(`${daemonRig.origin}${callback.location}`)).text();
    expect(page).toContain('That account is not a user on this server.');
    expect(page).toContain('href="/auth/oidc/start?authorize=auth-1"');
    // The record is still pending; the device keeps waiting.
    expect(authorization.facts('auth-1')?.status).toBe('pending');
    expect(
      await authorization.pollDevice({ deviceCode: begun.deviceCode, clientId: DAEMON_CLI_CLIENT_ID }),
    ).toMatchObject({ status: 'pending' });
  });

  it('a malformed authorize parameter starts an ordinary login', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    daemonRig = await startDaemonHttp(buildService());
    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start?authorize=not%20an%20id`);
    const cookie = bindingPair(start.setCookie);
    const authorize = await getRedirect(start.location);
    const callback = await getRedirect(authorize.location, { cookie });
    expect(callback.location).toMatch(/^\/#oidc=/);
  });

  it('a TLS-fronted bind (trustedProxy + X-Forwarded-Proto) mints the __Host- Secure cookie', async () => {
    daemonRig = await startDaemonHttp(buildService(), { trustedProxy: true });
    const start = await getRedirect(`${daemonRig.origin}/auth/oidc/start`, { 'x-forwarded-proto': 'https' });
    expect(start.status).toBe(302);
    const minted = start.setCookie.find((entry) => entry.startsWith('__Host-oh-oidc-bind='));
    expect(minted).toContain('Secure');
    expect(minted).toContain('HttpOnly');
    expect(minted).toContain('SameSite=Lax');
    expect(minted).toContain('Path=/');
  });
});
