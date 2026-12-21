/**
 * OIDC login flow engine (Phase 5 slice 3) — pure-service rows over a
 * stubbed issuer fetch and an injected ID-token decoder: authorization
 * URL shape (PKCE/state/nonce), one-shot state consumption, nonce
 * binding, the directory join (unknown email refused vs auto-provision),
 * session-token mint with expiry, and the one-shot claim swap. The full
 * HTTP + JWKS + real-socket path is the e2e gate's job.
 */

import type { AuditEntryInput } from '@openheaders/core/identity';
import {
  createDaemonUser,
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  deactivateDaemonUser,
  ensureSyntheticIdentity,
  grantWorkspaceRole,
  listDaemonAuthTokens,
  listDaemonUsers,
  listWorkspaceRolesForPrincipal,
  mintDaemonAuthToken,
  validateDaemonAuthToken,
} from '@openheaders/core/identity';
import { FREE_SEAT_LIMIT, setLicenseSnapshotProvider } from '@openheaders/core/licensing';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { logger as consoleLogger } from '@openheaders/core/utils';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DaemonOidcConfig } from '../../../src/daemon/oidc/oidc-config';
import {
  createDaemonOidcService,
  type OidcIdTokenClaims,
  type OidcServiceDeps,
} from '../../../src/daemon/oidc/oidc-service';
import { createHostStorageFake } from '../_host-storage-fake';

const ISSUER = 'https://sso.openheaders.io';
const DISCOVERY = {
  issuer: ISSUER,
  authorization_endpoint: `${ISSUER}/authorize`,
  token_endpoint: `${ISSUER}/token`,
  jwks_uri: `${ISSUER}/jwks`,
};

interface RigOptions {
  config?: Partial<DaemonOidcConfig>;
  /** Claims the stub decoder returns; `nonce` is filled from the flow when left undefined. */
  claims?: Partial<OidcIdTokenClaims>;
  tokenEndpointStatus?: number;
  discoveryStatus?: number;
  now?: () => number;
  /** Extra dep seams (grant mapping: reconcile/audit/workspace store). */
  deps?: Partial<OidcServiceDeps>;
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function buildRig(options: RigOptions = {}) {
  const exchanges: Array<Record<string, string>> = [];
  let flowNonce: string | undefined;
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/.well-known/openid-configuration')) {
      return jsonResponse(options.discoveryStatus ?? 200, DISCOVERY);
    }
    if (url === DISCOVERY.token_endpoint) {
      const body = new URLSearchParams(String(init?.body));
      exchanges.push(Object.fromEntries(body.entries()));
      return jsonResponse(options.tokenEndpointStatus ?? 200, { id_token: 'stub-id-token' });
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  const deps: OidcServiceDeps = {
    fetchImpl,
    ...(options.now ? { now: options.now } : {}),
    verifyIdToken: async () => ({
      nonce: flowNonce,
      email: 'alice@openheaders.io',
      ...options.claims,
    }),
    ...options.deps,
  };
  const service = createDaemonOidcService({ issuer: ISSUER, clientId: 'oh-daemon', ...options.config }, deps);
  return {
    service,
    exchanges,
    setFlowNonce: (nonce: string | undefined) => {
      flowNonce = nonce;
    },
  };
}

/** Run begin → extract state/nonce from the authorization URL + the binding nonce. */
async function begin(rig: ReturnType<typeof buildRig>, origin = 'https://oh.openheaders.io') {
  const begun = await rig.service.beginLogin(origin);
  expect(begun.ok).toBe(true);
  if (!begun.ok) throw new Error('beginLogin refused');
  const url = new URL(begun.authorizationUrl);
  const state = url.searchParams.get('state') ?? '';
  rig.setFlowNonce(url.searchParams.get('nonce') ?? undefined);
  return { url, state, bindingNonce: begun.bindingNonce };
}

describe('daemon OIDC service', () => {
  beforeEach(async () => {
    setHostLogger(consoleLogger);
    setHostStorage(createHostStorageFake());
    await ensureSyntheticIdentity({ hostKind: 'daemon' });
  });

  it('beginLogin builds a PKCE authorization URL against the discovered endpoint', async () => {
    const rig = buildRig();
    const { url } = await begin(rig);
    expect(url.origin + url.pathname).toBe(DISCOVERY.authorization_endpoint);
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe('oh-daemon');
    expect(url.searchParams.get('redirect_uri')).toBe('https://oh.openheaders.io/auth/oidc/callback');
    expect(url.searchParams.get('scope')).toContain('openid');
    expect(url.searchParams.get('scope')).toContain('email');
    expect(url.searchParams.get('state')).toBeTruthy();
    expect(url.searchParams.get('nonce')).toBeTruthy();
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  });

  it('completes a login for a pre-created directory user and mints a bound, expiring session token', async () => {
    const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const nowMs = 1_000_000;
    const rig = buildRig({ deps: { sessionTtlMs: 24 * 60 * 60_000 }, now: () => nowMs });
    const { state, bindingNonce } = await begin(rig);
    const completed = await rig.service.completeLogin({ code: 'authcode', state, bindingNonce });
    expect(completed).toMatchObject({ ok: true, userId: created.record.user.id, email: 'alice@openheaders.io' });
    if (!completed.ok || completed.kind !== 'session') return;
    // The exchange carried PKCE + the flow's redirect_uri.
    expect(rig.exchanges).toHaveLength(1);
    expect(rig.exchanges[0].grant_type).toBe('authorization_code');
    expect(rig.exchanges[0].code).toBe('authcode');
    expect(rig.exchanges[0].code_verifier).toBeTruthy();
    expect(rig.exchanges[0].redirect_uri).toBe('https://oh.openheaders.io/auth/oidc/callback');
    // Claim is one-shot and yields a token bound to the user…
    const claimed = rig.service.claimToken(completed.claimCode);
    expect(claimed).not.toBeNull();
    expect(rig.service.claimToken(completed.claimCode)).toBeNull();
    const valid = await validateDaemonAuthToken(claimed?.secret, { now: () => nowMs });
    expect(valid.ok).toBe(true);
    if (valid.ok) expect(valid.userId).toBe(created.record.user.id);
    // The ledger row is a session — kind-grouped admin surfaces key on
    // this, never on the label.
    const ledger = await listDaemonAuthTokens();
    expect(ledger).toHaveLength(1);
    expect(ledger[0].kind).toBe('session');
    // …that expires after the configured TTL (1 day here).
    const afterTtl = await validateDaemonAuthToken(claimed?.secret, { now: () => nowMs + 24 * 60 * 60_000 });
    expect(afterTtl.ok).toBe(false);
    if (!afterTtl.ok) expect(afterTtl.reason).toBe('expired');
  });

  it('consumes state one-shot: an unknown or replayed callback dies as state-mismatch', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    const rig = buildRig();
    const { state, bindingNonce } = await begin(rig);
    expect(await rig.service.completeLogin({ code: 'c', state: 'forged', bindingNonce })).toMatchObject({
      ok: false,
      reason: 'state-mismatch',
    });
    expect((await rig.service.completeLogin({ code: 'c', state, bindingNonce })).ok).toBe(true);
    expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce })).toMatchObject({
      ok: false,
      reason: 'state-mismatch',
    });
  });

  it('refuses a callback whose binding nonce is not the one the flow started with', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    const rig = buildRig();
    const { state } = await begin(rig);
    // Wrong browser: valid state, foreign binding — indistinguishable
    // from a forged state, and the state is spent by the attempt.
    expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce: 'foreign-nonce' })).toMatchObject({
      ok: false,
      reason: 'state-mismatch',
    });
    expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce: 'foreign-nonce' })).toMatchObject({
      ok: false,
      reason: 'state-mismatch',
    });
    expect(rig.exchanges).toHaveLength(0);
  });

  it('refuses an ID token whose nonce is not the flow nonce', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    const rig = buildRig();
    const { state, bindingNonce } = await begin(rig);
    rig.setFlowNonce('some-other-nonce');
    expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce })).toMatchObject({
      ok: false,
      reason: 'nonce-mismatch',
    });
  });

  it('refuses an unknown email when autoProvision is off (the default)', async () => {
    const rig = buildRig();
    const { state, bindingNonce } = await begin(rig);
    expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce })).toMatchObject({
      ok: false,
      reason: 'unknown-user',
    });
    expect(await listDaemonUsers()).toHaveLength(0);
  });

  it('auto-provisions a directory user when enabled', async () => {
    const rig = buildRig({ config: { autoProvision: true }, claims: { name: 'Alice A.' } });
    const { state, bindingNonce } = await begin(rig);
    const completed = await rig.service.completeLogin({ code: 'c', state, bindingNonce });
    expect(completed.ok).toBe(true);
    const users = await listDaemonUsers();
    expect(users).toHaveLength(1);
    expect(users[0].user.displayName).toBe('Alice A.');
    expect(users[0].userIdentity.value).toBe('alice@openheaders.io');
    if (completed.ok) expect(completed.userId).toBe(users[0].user.id);
  });

  it('refuses a deactivated directory user instead of provisioning a duplicate', async () => {
    const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    if (!created.ok) throw new Error('setup failed');
    await deactivateDaemonUser(created.record.user.id);
    const rig = buildRig({ config: { autoProvision: true } });
    const { state, bindingNonce } = await begin(rig);
    expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce })).toMatchObject({
      ok: false,
      reason: 'user-deactivated',
    });
    expect(await listDaemonUsers()).toHaveLength(1);
  });

  it('refuses a service-kind principal instead of minting a session (the allow-user-explicitly law)', async () => {
    const created = await createDaemonUser({ displayName: 'CI deployer', kind: 'service' });
    if (!created.ok) throw new Error(`setup failed: ${created.reason}`);
    // A service account is email-less, so the real join can never land
    // on one — the seam hands one back to pin the deny-by-default leg.
    const rig = buildRig({ deps: { findUserByEmail: async () => (created.ok ? created.record : null) } });
    const { state, bindingNonce } = await begin(rig);
    expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce })).toMatchObject({
      ok: false,
      reason: 'service-account',
    });
  });

  it('surfaces the seat gate as its own login-failure reason on auto-provision', async () => {
    setLicenseSnapshotProvider(() => ({
      status: 'licensed',
      licenseId: 'lic-0001',
      licensee: { name: 'Ada Example', org: 'OpenHeaders' },
      seats: 1,
      entitlements: [],
      validUntil: Date.UTC(2099, 0, 1),
      graceEndsAt: Date.UTC(2099, 0, 22),
    }));
    try {
      // The free seats and the one paid seat are all held.
      for (let i = 0; i <= FREE_SEAT_LIMIT; i++) {
        await createDaemonUser({ displayName: `Seat Holder ${i}`, email: `holder${i}@openheaders.io` });
      }
      const rig = buildRig({ config: { autoProvision: true } });
      const { state, bindingNonce } = await begin(rig);
      expect(await rig.service.completeLogin({ code: 'c', state, bindingNonce })).toMatchObject({
        ok: false,
        reason: 'seat-limit-reached',
      });
      expect(await listDaemonUsers()).toHaveLength(FREE_SEAT_LIMIT + 1);
    } finally {
      setLicenseSnapshotProvider(null);
    }
  });

  it('threads a personal-seat key from beginLogin into auto-provision and surfaces its refusals', async () => {
    const createInputs: Array<Parameters<typeof createDaemonUser>[0]> = [];
    const rig = buildRig({
      config: { autoProvision: true },
      deps: {
        createUser: async (input) => {
          createInputs.push(input);
          return { ok: false, reason: 'personal-license-identity-mismatch' };
        },
      },
    });
    const begun = await rig.service.beginLogin('https://oh.openheaders.io', {
      personalLicense: ' oh-license.payload.sig ',
    });
    if (!begun.ok) throw new Error('beginLogin refused');
    const url = new URL(begun.authorizationUrl);
    rig.setFlowNonce(url.searchParams.get('nonce') ?? undefined);
    const completed = await rig.service.completeLogin({
      code: 'c',
      state: url.searchParams.get('state') ?? '',
      bindingNonce: begun.bindingNonce,
    });
    expect(completed).toMatchObject({ ok: false, reason: 'personal-license-identity-mismatch' });
    expect(createInputs).toHaveLength(1);
    expect(createInputs[0].personalLicense).toBe('oh-license.payload.sig');
  });

  it('refuses a provider-attested unverified email and a claims set with no email', async () => {
    const noEmail = buildRig({ claims: { email: undefined } });
    const first = await begin(noEmail);
    expect(
      await noEmail.service.completeLogin({ code: 'c', state: first.state, bindingNonce: first.bindingNonce }),
    ).toMatchObject({
      ok: false,
      reason: 'no-email',
    });
    const unverified = buildRig({ claims: { emailVerified: false } });
    const second = await begin(unverified);
    expect(
      await unverified.service.completeLogin({ code: 'c', state: second.state, bindingNonce: second.bindingNonce }),
    ).toMatchObject({
      ok: false,
      reason: 'email-unverified',
    });
  });

  it('reports exchange-failed when the token endpoint refuses the code', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    const rig = buildRig({ tokenEndpointStatus: 400 });
    const { state, bindingNonce } = await begin(rig);
    expect(await rig.service.completeLogin({ code: 'bad', state, bindingNonce })).toMatchObject({
      ok: false,
      reason: 'exchange-failed',
    });
  });

  it('surfaces provider-unavailable on discovery failure and retries on the next attempt', async () => {
    let status = 500;
    const fetchImpl: typeof fetch = async () => jsonResponse(status, status === 200 ? DISCOVERY : {});
    const service = createDaemonOidcService(
      { issuer: ISSUER, clientId: 'oh-daemon' },
      { fetchImpl, verifyIdToken: async () => ({}) },
    );
    expect(await service.beginLogin('http://127.0.0.1:8137')).toMatchObject({
      ok: false,
      reason: 'provider-unavailable',
    });
    status = 200;
    expect((await service.beginLogin('http://127.0.0.1:8137')).ok).toBe(true);
  });

  it('sends client_secret_basic on the exchange only for confidential clients', async () => {
    await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
    const seen: Array<string | undefined> = [];
    const makeFetch =
      (record: boolean): typeof fetch =>
      async (input, init) => {
        const url = String(input);
        if (url.endsWith('/.well-known/openid-configuration')) return jsonResponse(200, DISCOVERY);
        if (record) {
          const headers = new Headers(init?.headers);
          seen.push(headers.get('authorization') ?? undefined);
        }
        return jsonResponse(200, { id_token: 'stub' });
      };
    for (const clientSecret of [undefined, 's3cret']) {
      let nonce: string | undefined;
      const service = createDaemonOidcService(
        { issuer: ISSUER, clientId: 'oh-daemon', ...(clientSecret ? { clientSecret } : {}) },
        {
          fetchImpl: makeFetch(true),
          verifyIdToken: async () => ({ nonce, email: 'alice@openheaders.io' }),
        },
      );
      const begun = await service.beginLogin('http://127.0.0.1:8137');
      if (!begun.ok) throw new Error('begin refused');
      const url = new URL(begun.authorizationUrl);
      nonce = url.searchParams.get('nonce') ?? undefined;
      const completed = await service.completeLogin({
        code: 'c',
        state: url.searchParams.get('state') ?? '',
        bindingNonce: begun.bindingNonce,
      });
      expect(completed.ok).toBe(true);
    }
    expect(seen[0]).toBeUndefined();
    expect(seen[1]).toMatch(/^Basic /);
  });

  describe('the authorization arm (the client sign-in plan §14.4)', () => {
    const W1 = '01900000-cccc-7000-8000-000000000001';

    it('a start carrying an authorization id completes by approving the record — no session, no claim code', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const approvals: Array<[string, string]> = [];
      const audited: AuditEntryInput[] = [];
      const rig = buildRig({
        config: { adminEmails: ['alice@openheaders.io'] },
        deps: {
          workspaceExists: () => true,
          firstWorkspaceId: () => W1,
          emitAudit: (entry) => audited.push(entry),
          approveAuthorization: async (id, userId) => {
            approvals.push([id, userId]);
            return { ok: true, grant: 'device' };
          },
        },
      });
      const begun = await rig.service.beginLogin('https://oh.openheaders.io', { authorizationId: ' auth-1 ' });
      if (!begun.ok) throw new Error('beginLogin refused');
      const url = new URL(begun.authorizationUrl);
      rig.setFlowNonce(url.searchParams.get('nonce') ?? undefined);
      const completed = await rig.service.completeLogin({
        code: 'c',
        state: url.searchParams.get('state') ?? '',
        bindingNonce: begun.bindingNonce,
      });
      expect(completed).toEqual({
        ok: true,
        kind: 'authorization',
        authorizationId: 'auth-1',
        approval: { ok: true, grant: 'device' },
        userId: created.record.user.id,
        email: 'alice@openheaders.io',
      });
      expect(approvals).toEqual([['auth-1', created.record.user.id]]);
      // Nothing minted for the approving browser; nothing to claim.
      expect(await listDaemonAuthTokens()).toHaveLength(0);
      // The grant fold and the declared-admin promotion still ran first.
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toEqual([expect.objectContaining({ workspaceId: W1, role: 'viewer', origin: 'idp' })]);
      const users = await listDaemonUsers();
      expect(users[0].membership.functionalRoles).toContain(DAEMON_ADMIN_FUNCTIONAL_ROLE);
      expect(audited.map((entry) => entry.capability)).toEqual(['daemon.sso-grant', 'daemon.sso-admin']);
    });

    it('a refused approval and an absent OAuth plane both answer authorization-unavailable with the id', async () => {
      await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      const refusing = buildRig({
        deps: { approveAuthorization: async () => ({ ok: false, reason: 'expired' }) },
      });
      const first = await refusing.service.beginLogin('https://oh.openheaders.io', { authorizationId: 'auth-1' });
      if (!first.ok) throw new Error('beginLogin refused');
      let url = new URL(first.authorizationUrl);
      refusing.setFlowNonce(url.searchParams.get('nonce') ?? undefined);
      expect(
        await refusing.service.completeLogin({
          code: 'c',
          state: url.searchParams.get('state') ?? '',
          bindingNonce: first.bindingNonce,
        }),
      ).toEqual({ ok: false, reason: 'authorization-unavailable', authorizationId: 'auth-1' });

      const noPlane = buildRig();
      const second = await noPlane.service.beginLogin('https://oh.openheaders.io', { authorizationId: 'auth-1' });
      if (!second.ok) throw new Error('beginLogin refused');
      url = new URL(second.authorizationUrl);
      noPlane.setFlowNonce(url.searchParams.get('nonce') ?? undefined);
      expect(
        await noPlane.service.completeLogin({
          code: 'c',
          state: url.searchParams.get('state') ?? '',
          bindingNonce: second.bindingNonce,
        }),
      ).toEqual({ ok: false, reason: 'authorization-unavailable', authorizationId: 'auth-1' });
      expect(await listDaemonAuthTokens()).toHaveLength(0);
    });

    it('a sign-in refusal on the authorization arm carries the id; a plain login carries none', async () => {
      const rig = buildRig({ deps: { approveAuthorization: async () => ({ ok: true, grant: 'device' }) } });
      const begun = await rig.service.beginLogin('https://oh.openheaders.io', { authorizationId: 'auth-1' });
      if (!begun.ok) throw new Error('beginLogin refused');
      const url = new URL(begun.authorizationUrl);
      rig.setFlowNonce(url.searchParams.get('nonce') ?? undefined);
      // No directory user: the join refuses, and the refusal names the record.
      expect(
        await rig.service.completeLogin({
          code: 'c',
          state: url.searchParams.get('state') ?? '',
          bindingNonce: begun.bindingNonce,
        }),
      ).toEqual({ ok: false, reason: 'unknown-user', authorizationId: 'auth-1' });
      const plain = await begin(rig);
      const refused = await rig.service.completeLogin({
        code: 'c',
        state: plain.state,
        bindingNonce: plain.bindingNonce,
      });
      expect(refused).toEqual({ ok: false, reason: 'unknown-user' });
    });
  });

  describe('claims→grant mapping', () => {
    const W1 = '01900000-cccc-7000-8000-000000000001';
    const W2 = '01900000-cccc-7000-8000-000000000002';
    const MAPPINGS = {
      claimPath: 'groups',
      rules: [
        { value: 'eng', workspaceId: W1, role: 'editor' as const },
        { value: 'ops', workspaceId: W2, role: 'viewer' as const },
      ],
    };

    function mappingRig(options: { values?: readonly string[]; deps?: Partial<OidcServiceDeps> } = {}) {
      const audited: AuditEntryInput[] = [];
      const rig = buildRig({
        config: { claimMappings: MAPPINGS },
        claims: { mappingValues: options.values ?? [] },
        deps: {
          workspaceExists: () => true,
          emitAudit: (entry) => audited.push(entry),
          ...options.deps,
        },
      });
      return { rig, audited };
    }

    async function login(rig: ReturnType<typeof buildRig>) {
      const { state, bindingNonce } = await begin(rig);
      return rig.service.completeLogin({ code: 'c', state, bindingNonce });
    }

    it('lands mapped grants at login, idp-stamped, one sso-grant audit row each', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const { rig, audited } = mappingRig({ values: ['eng', 'ops', 'unmapped-group'] });
      const completed = await login(rig);
      expect(completed.ok).toBe(true);
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows.map((r) => ({ workspaceId: r.workspaceId, role: r.role, origin: r.origin }))).toEqual([
        { workspaceId: W1, role: 'editor', origin: 'idp' },
        { workspaceId: W2, role: 'viewer', origin: 'idp' },
      ]);
      expect(audited).toHaveLength(2);
      for (const entry of audited) {
        expect(entry).toMatchObject({
          actorUserId: created.record.user.id,
          capability: 'daemon.sso-grant',
          decision: { allow: true },
        });
      }
      expect(audited.map((e) => e.workspaceId).sort()).toEqual([W1, W2]);
    });

    it('re-login reconciles: a grant the claims no longer justify is dropped and audited as sso-revoke', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const first = mappingRig({ values: ['eng', 'ops'] });
      expect((await login(first.rig)).ok).toBe(true);
      const second = mappingRig({ values: ['eng'] });
      expect((await login(second.rig)).ok).toBe(true);
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ workspaceId: W1, role: 'editor', origin: 'idp' });
      expect(second.audited).toEqual([
        expect.objectContaining({ capability: 'daemon.sso-revoke', workspaceId: W2, decision: { allow: true } }),
      ]);
    });

    it('a manual grant stays sticky against the mapping and emits no audit row', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId: W1, role: 'owner' });
      const { rig, audited } = mappingRig({ values: ['eng'] });
      expect((await login(rig)).ok).toBe(true);
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0].role).toBe('owner');
      expect(rows[0].origin).toBeUndefined();
      expect(audited).toHaveLength(0);
    });

    it('a rule against a workspace this daemon does not hold is skipped', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const { rig, audited } = mappingRig({
        values: ['eng', 'ops'],
        deps: { workspaceExists: (id) => id === W2 },
      });
      expect((await login(rig)).ok).toBe(true);
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0].workspaceId).toBe(W2);
      expect(audited).toHaveLength(1);
    });

    it('a fold failure logs and the login still completes with a valid session', async () => {
      await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      const { rig } = mappingRig({
        values: ['eng'],
        deps: {
          reconcileGrants: async () => {
            throw new Error('storage exploded');
          },
        },
      });
      const completed = await login(rig);
      expect(completed.ok).toBe(true);
      if (!completed.ok || completed.kind !== 'session') return;
      const claimed = rig.service.claimToken(completed.claimCode);
      expect((await validateDaemonAuthToken(claimed?.secret)).ok).toBe(true);
    });

    it("a login that lands new grants offers them to the user's connected sockets; a no-change login offers nothing", async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const offers: Array<{ userId: string; workspaceIds: readonly string[] }> = [];
      const offerGrantedWorkspaces = async (userId: string, workspaceIds: readonly string[]) => {
        offers.push({ userId, workspaceIds });
        return workspaceIds.length;
      };
      const first = mappingRig({ values: ['eng', 'ops'], deps: { offerGrantedWorkspaces } });
      expect((await login(first.rig)).ok).toBe(true);
      expect(offers).toEqual([{ userId: created.record.user.id, workspaceIds: [W1, W2] }]);

      // Re-login with identical claims: nothing newly granted, no offer.
      const second = mappingRig({ values: ['eng', 'ops'], deps: { offerGrantedWorkspaces } });
      expect((await login(second.rig)).ok).toBe(true);
      expect(offers).toHaveLength(1);
    });

    it("a re-login whose claims drop a grant retracts it from the user's connected sockets (S5c)", async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const retractions: Array<{ userId: string; workspaceIds: readonly string[] }> = [];
      const retractRevokedWorkspaces = async (userId: string, workspaceIds: readonly string[]) => {
        retractions.push({ userId, workspaceIds });
        return workspaceIds.length;
      };
      const first = mappingRig({ values: ['eng', 'ops'], deps: { retractRevokedWorkspaces } });
      expect((await login(first.rig)).ok).toBe(true);
      expect(retractions).toHaveLength(0);

      const second = mappingRig({ values: ['eng'], deps: { retractRevokedWorkspaces } });
      expect((await login(second.rig)).ok).toBe(true);
      expect(retractions).toEqual([{ userId: created.record.user.id, workspaceIds: [W2] }]);
    });

    it('no mapping configured ⇒ the fold still runs with the declared floor as the desired set', async () => {
      await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      const desiredSets: Array<readonly { workspaceId: string; role: string }[]> = [];
      const rig = buildRig({
        deps: {
          firstWorkspaceId: () => W1,
          reconcileGrants: async (_principalId, desired) => {
            desiredSets.push(desired);
            return { granted: [], updated: [], revoked: [], skippedManual: [] };
          },
        },
      });
      expect((await login(rig)).ok).toBe(true);
      expect(desiredSets).toEqual([[{ workspaceId: W1, role: 'viewer' }]]);
    });
  });

  describe('declared floor + admin declaration (A3/A11)', () => {
    const W1 = '01900000-cccc-7000-8000-000000000001';
    const W2 = '01900000-cccc-7000-8000-000000000002';

    function floorRig(
      options: { config?: Partial<DaemonOidcConfig>; values?: readonly string[]; deps?: Partial<OidcServiceDeps> } = {},
    ) {
      const audited: AuditEntryInput[] = [];
      const rig = buildRig({
        config: options.config,
        ...(options.values ? { claims: { mappingValues: options.values } } : {}),
        deps: {
          workspaceExists: () => true,
          firstWorkspaceId: () => W1,
          emitAudit: (entry) => audited.push(entry),
          ...options.deps,
        },
      });
      return { rig, audited };
    }

    async function login(rig: ReturnType<typeof buildRig>) {
      const { state, bindingNonce } = await begin(rig);
      return rig.service.completeLogin({ code: 'c', state, bindingNonce });
    }

    it('the floor lands at login with no config: sentinel-resolved, idp-stamped viewer, one sso-grant audit row', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const { rig, audited } = floorRig();
      expect((await login(rig)).ok).toBe(true);
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ workspaceId: W1, role: 'viewer', origin: 'idp' });
      expect(audited).toEqual([
        expect.objectContaining({ capability: 'daemon.sso-grant', workspaceId: W1, decision: { allow: true } }),
      ]);
    });

    it('a by-id defaultGrant lands its role on its workspace; a missing target falls back to the sentinel', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const byId = floorRig({ config: { defaultGrant: { workspace: W2, role: 'editor' } } });
      expect((await login(byId.rig)).ok).toBe(true);
      let rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ workspaceId: W2, role: 'editor', origin: 'idp' });

      // The target disappears: the floor falls back to the sentinel
      // resolution, and the reconcile self-heals the stale row.
      const fallback = floorRig({
        config: { defaultGrant: { workspace: W2, role: 'editor' } },
        deps: { workspaceExists: (id) => id !== W2 },
      });
      expect((await login(fallback.rig)).ok).toBe(true);
      rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ workspaceId: W1, role: 'editor', origin: 'idp' });
    });

    it('the floor merges with the claim mapping on one workspace: the higher role wins, one row', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      // The mapped editor outranks the floor's viewer on the same workspace.
      const { rig } = floorRig({
        config: { claimMappings: { claimPath: 'groups', rules: [{ value: 'eng', workspaceId: W1, role: 'editor' }] } },
        values: ['eng'],
      });
      expect((await login(rig)).ok).toBe(true);
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ workspaceId: W1, role: 'editor', origin: 'idp' });
    });

    it('a manual grant on the floor workspace stays sticky and emits no audit row', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId: W1, role: 'owner' });
      const { rig, audited } = floorRig();
      expect((await login(rig)).ok).toBe(true);
      const rows = await listWorkspaceRolesForPrincipal(created.record.principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0].role).toBe('owner');
      expect(rows[0].origin).toBeUndefined();
      expect(audited).toHaveLength(0);
    });

    it('a server with no workspaces skips the floor and the login still completes', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const { rig } = floorRig({ deps: { firstWorkspaceId: () => null } });
      expect((await login(rig)).ok).toBe(true);
      expect(await listWorkspaceRolesForPrincipal(created.record.principal.id)).toHaveLength(0);
    });

    it('auto-provision lands the fresh user on the floor in the same login', async () => {
      const { rig } = floorRig({ config: { autoProvision: true } });
      expect((await login(rig)).ok).toBe(true);
      const users = await listDaemonUsers();
      expect(users).toHaveLength(1);
      const rows = await listWorkspaceRolesForPrincipal(users[0].principal.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ workspaceId: W1, role: 'viewer', origin: 'idp' });
    });

    it('a declared email is promoted once: sso-admin audit row, unbound tokens revoked, re-login does nothing', async () => {
      const created = await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      if (!created.ok) throw new Error('setup failed');
      const unbound = await mintDaemonAuthToken({ label: 'bootstrap' });
      const closed: string[] = [];
      const config = { adminEmails: ['ALICE@openheaders.io'] };
      const first = floorRig({ config, deps: { closePeersByTokenId: (tokenId) => closed.push(tokenId) } });
      expect((await login(first.rig)).ok).toBe(true);
      const users = await listDaemonUsers();
      expect(users[0].membership.functionalRoles).toContain(DAEMON_ADMIN_FUNCTIONAL_ROLE);
      expect(first.audited).toContainEqual(
        expect.objectContaining({
          capability: 'daemon.sso-admin',
          actorUserId: created.record.user.id,
          decision: { allow: true },
        }),
      );
      const ledgerAfterFirst = await listDaemonAuthTokens();
      expect(ledgerAfterFirst.find((t) => t.id === unbound.record.id)?.revokedAt).not.toBeNull();
      expect(closed).toContain(unbound.record.id);

      // One-shot by state: the role is already held, so a later unbound
      // token (a deliberate operator mint) survives the next login.
      const survivor = await mintDaemonAuthToken({ label: 'deliberate' });
      const second = floorRig({ config, deps: { closePeersByTokenId: (tokenId) => closed.push(tokenId) } });
      expect((await login(second.rig)).ok).toBe(true);
      expect(second.audited.some((entry) => entry.capability === 'daemon.sso-admin')).toBe(false);
      const ledgerAfterSecond = await listDaemonAuthTokens();
      expect(ledgerAfterSecond.find((t) => t.id === survivor.record.id)?.revokedAt).toBeNull();
    });

    it('a non-declared email is never promoted, and an absent adminEmails promotes nobody', async () => {
      await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      const declaredElsewhere = floorRig({ config: { adminEmails: ['bob@openheaders.io'] } });
      expect((await login(declaredElsewhere.rig)).ok).toBe(true);
      const undeclared = floorRig();
      expect((await login(undeclared.rig)).ok).toBe(true);
      const users = await listDaemonUsers();
      expect(users[0].membership.functionalRoles).not.toContain(DAEMON_ADMIN_FUNCTIONAL_ROLE);
    });

    it('a promotion failure logs and the login still completes', async () => {
      await createDaemonUser({ displayName: 'Alice', email: 'alice@openheaders.io' });
      const { rig } = floorRig({
        config: { adminEmails: ['alice@openheaders.io'] },
        deps: {
          setDaemonAdmin: async () => {
            throw new Error('storage exploded');
          },
        },
      });
      const completed = await login(rig);
      expect(completed.ok).toBe(true);
    });
  });
});
