/**
 * Workspace-export builder coverage.
 *
 * Asserts the builder produces a valibot-valid envelope, applies the
 * always-on strip rules (OAuth `clientSecret`, OAuth tokens never
 * present), reconstructs canonical paths, and refuses unimplemented
 * vault include modes.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type {
  Collection,
  Environment,
  Folder,
  HeaderRule,
  LiveVariable,
  LiveWorkflow,
  OAuth2Auth,
  Request,
  Template,
  WorkspaceVariables,
} from '../../src/types/index';
import {
  buildWorkspaceExport,
  CURRENT_EXPORT_FORMAT_VERSION,
  WorkspaceExportSchema,
} from '../../src/workspace-export/index';

const FIXED_TIMESTAMP = '2026-04-27T18:30:00.000Z';
const WORKSPACE_UID = '01905000-0000-7000-8000-0000000000aa';
const EXPORT_ID = 'e8a1b2c3';

// ── Factories (schema-valid by construction) ───────────────────────

function makeWorkspaceVars(overrides: Partial<WorkspaceVariables> = {}): WorkspaceVariables {
  return { schemaVersion: 5, variables: [], ...overrides };
}

function makeHeaderRule(overrides: Partial<HeaderRule> = {}): HeaderRule {
  return {
    schemaVersion: 5,
    uid: 'r0000001',
    path: 'will-be-canonicalized',
    name: 'Auth',
    type: 'header',
    enabled: true,
    conditions: [],
    action: { requestHeaders: [], responseHeaders: [] },
    ...overrides,
  };
}

function makeRequest(overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'rq000001',
    path: 'requests/login-rq000001',
    name: 'Login',
    method: 'POST',
    url: 'https://api.openheaders.io/login',
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    ...overrides,
  };
}

function makeOAuthRequest(overrides: Partial<OAuth2Auth> = {}): Request {
  const oauth: OAuth2Auth = {
    type: 'oauth2',
    credentialRef: 'cred-1',
    flow: 'client-credentials',
    tokenEndpoint: 'https://example.openheaders.io/token',
    clientId: 'client-id-public',
    clientSecret: 'super-sensitive-DO-NOT-EXPORT',
    scopes: ['read'],
    ...overrides,
  };
  return makeRequest({ auth: oauth });
}

function makeEnvironment(overrides: Partial<Environment> = {}): Environment {
  return {
    schemaVersion: 5,
    uid: 'env00001',
    path: 'whatever',
    name: 'Staging',
    variables: [],
    ...overrides,
  };
}

function makeCollection(overrides: Partial<Collection> = {}): Collection {
  return {
    schemaVersion: 5,
    uid: 'col00001',
    path: 'old-path',
    name: 'API Calls',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    ...overrides,
  };
}

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    schemaVersion: 5,
    uid: 'fld00001',
    path: 'old-path',
    name: 'Auth',
    ...overrides,
  };
}

function makeTemplate(overrides: Partial<Template> = {}): Template {
  return {
    schemaVersion: 5,
    uid: 'tpl00001',
    path: 'tpl-path',
    name: 'Bearer',
    ruleType: 'header',
    icon: 'shield',
    description: '',
    includes: { conditions: true, formValues: true },
    conditions: [],
    formValues: {},
    createdAt: FIXED_TIMESTAMP,
    updatedAt: FIXED_TIMESTAMP,
    ...overrides,
  };
}

function makeLiveWorkflow(overrides: Partial<LiveWorkflow> = {}): LiveWorkflow {
  return {
    schemaVersion: 5,
    uid: 'wf000001',
    path: 'lw-path',
    name: 'Refresh token',
    enabled: true,
    steps: [],
    refresh: { kind: 'manual' },
    ...overrides,
  };
}

function makeLiveVariable(overrides: Partial<LiveVariable> = {}): LiveVariable {
  return {
    schemaVersion: 5,
    uid: 'lv000001',
    path: 'lv-path',
    name: 'TOKEN',
    enabled: true,
    workflowUid: 'wf000001',
    stepId: 's1',
    captureName: 'token',
    ...overrides,
  };
}

function emptyEntities(): Parameters<typeof buildWorkspaceExport>[0]['entities'] {
  return {
    collections: [],
    folders: [],
    rules: [],
    requests: [],
    templates: [],
    environments: [],
    workspaceVars: makeWorkspaceVars(),
    liveWorkflows: [],
    liveVariables: [],
    specs: [],
  };
}

function baseInput(): Parameters<typeof buildWorkspaceExport>[0] {
  return {
    exportedAt: FIXED_TIMESTAMP,
    exportId: EXPORT_ID,
    source: { app: 'extension', appVersion: '5.0.4', platform: 'chrome', workspaceLabel: 'My API Project' },
    scope: 'workspace',
    workspace: {
      uid: WORKSPACE_UID,
      name: 'My API Project',
      description: 'staging stack',
      color: 'blue',
      icon: 'shield',
    },
    entities: emptyEntities(),
  };
}

// ── Tests ──────────────────────────────────────────────────────────

describe('buildWorkspaceExport — envelope shape', () => {
  it('produces a schema-valid envelope from minimal input', () => {
    const exp = buildWorkspaceExport(baseInput());
    const parsed = v.safeParse(WorkspaceExportSchema, exp);
    if (!parsed.success) {
      // surface valibot issues for debugging
      throw new Error(`schema rejected: ${JSON.stringify(parsed.issues, null, 2)}`);
    }
    expect(parsed.success).toBe(true);
    expect(exp.kind).toBe('workspace-export');
    expect(exp.schemaVersion).toBe(5);
    expect(exp.exportFormatVersion).toBe(CURRENT_EXPORT_FORMAT_VERSION);
    expect(exp.exportId).toBe(EXPORT_ID);
    expect(exp.exportedAt).toBe(FIXED_TIMESTAMP);
    expect(exp.scope).toBe('workspace');
  });

  it('defaults vault redaction to omitted; ephemeral redactions are always omitted', () => {
    const exp = buildWorkspaceExport(baseInput());
    expect(exp.meta.redactions).toEqual({
      vault: 'omitted',
      liveCache: 'omitted',
      oauthTokens: 'omitted',
      totpCooldowns: 'omitted',
    });
  });

  it('reports counts derived from the entity arrays', () => {
    const input = baseInput();
    input.entities.rules = [makeHeaderRule()];
    input.entities.requests = [makeRequest()];
    input.entities.environments = [makeEnvironment()];
    input.entities.templates = [makeTemplate()];
    input.entities.liveWorkflows = [makeLiveWorkflow()];
    input.entities.liveVariables = [makeLiveVariable()];
    const exp = buildWorkspaceExport(input);
    expect(exp.meta.counts.rules).toBe(1);
    expect(exp.meta.counts.requests).toBe(1);
    expect(exp.meta.counts.environments).toBe(1);
    expect(exp.meta.counts.templates).toBe(1);
    expect(exp.meta.counts.liveWorkflows).toBe(1);
    expect(exp.meta.counts.liveVariables).toBe(1);
    expect(exp.meta.counts.secrets).toBe(0);
  });
});

describe('buildWorkspaceExport — strip rules', () => {
  it('removes OAuth2 clientSecret from request.auth', () => {
    const input = baseInput();
    input.entities.requests = [makeOAuthRequest()];

    const exp = buildWorkspaceExport(input);
    const builtAuth = exp.entities.requests[0].auth;
    expect(builtAuth.type).toBe('oauth2');
    if (builtAuth.type !== 'oauth2') throw new Error('unreachable');
    expect(builtAuth.clientId).toBe('client-id-public');
    expect('clientSecret' in builtAuth).toBe(false);
  });

  it('removes the OAuth2 assertion private key and keeps the rest of the assertion group', () => {
    const input = baseInput();
    input.entities.requests = [
      makeOAuthRequest({
        clientAuthentication: 'private-key-jwt',
        assertionAlgorithm: 'ES256',
        assertionKeyId: 'key-1',
        assertionPrivateKey: '-----BEGIN PRIVATE KEY-----\nDO-NOT-EXPORT\n-----END PRIVATE KEY-----',
      }),
    ];

    const exp = buildWorkspaceExport(input);
    const builtAuth = exp.entities.requests[0].auth;
    if (builtAuth.type !== 'oauth2') throw new Error('unreachable');
    expect('assertionPrivateKey' in builtAuth).toBe(false);
    expect(builtAuth.clientAuthentication).toBe('private-key-jwt');
    expect(builtAuth.assertionAlgorithm).toBe('ES256');
    expect(builtAuth.assertionKeyId).toBe('key-1');
  });

  it('removes OAuth2 clientSecret from collection + folder ancestor auth', () => {
    const input = baseInput();
    const oauth: OAuth2Auth = {
      type: 'oauth2',
      credentialRef: 'cred-anc',
      flow: 'client-credentials',
      tokenEndpoint: 'https://example.openheaders.io/token',
      clientId: 'client-id-public',
      clientSecret: 'super-sensitive-DO-NOT-EXPORT',
      scopes: ['read'],
    };
    input.entities.collections = [makeCollection({ auth: oauth })];
    input.entities.folders = [makeFolder({ auth: oauth })];

    const exp = buildWorkspaceExport(input);
    const collectionAuth = exp.entities.collections[0].auth;
    expect(collectionAuth?.type).toBe('oauth2');
    if (collectionAuth?.type !== 'oauth2') throw new Error('unreachable');
    expect('clientSecret' in collectionAuth).toBe(false);
    const folderAuth = exp.entities.folders[0].auth;
    expect(folderAuth?.type).toBe('oauth2');
    if (folderAuth?.type !== 'oauth2') throw new Error('unreachable');
    expect('clientSecret' in folderAuth).toBe(false);
  });

  it('blanks AWS SigV4 secretAccessKey and drops sessionToken from request.auth', () => {
    const input = baseInput();
    input.entities.requests = [
      makeRequest({
        auth: {
          type: 'aws-sigv4',
          accessKeyId: 'AKIDEXAMPLE',
          secretAccessKey: 'super-sensitive-DO-NOT-EXPORT',
          sessionToken: 'short-lived-DO-NOT-EXPORT',
          service: 'execute-api',
          region: 'us-east-1',
        },
      }),
    ];

    const exp = buildWorkspaceExport(input);
    const builtAuth = exp.entities.requests[0].auth;
    expect(builtAuth.type).toBe('aws-sigv4');
    if (builtAuth.type !== 'aws-sigv4') throw new Error('unreachable');
    expect(builtAuth.accessKeyId).toBe('AKIDEXAMPLE');
    expect(builtAuth.secretAccessKey).toBe('');
    expect('sessionToken' in builtAuth).toBe(false);
    expect(builtAuth.service).toBe('execute-api');
    expect(builtAuth.region).toBe('us-east-1');
  });

  it('blanks the ASAP privateKey and keeps the identifiers and claims', () => {
    const input = baseInput();
    input.entities.requests = [
      makeRequest({
        auth: {
          type: 'asap',
          algorithm: 'ES256',
          issuer: 'openheaders/service',
          audience: 'api.openheaders.io',
          keyId: 'openheaders/service/key-1',
          privateKey: 'super-sensitive-DO-NOT-EXPORT',
          subject: 'svc-user',
          claims: '{"scope":"read"}',
          expiresInSeconds: 600,
        },
      }),
    ];

    const exp = buildWorkspaceExport(input);
    expect(exp.entities.requests[0].auth).toEqual({
      type: 'asap',
      algorithm: 'ES256',
      issuer: 'openheaders/service',
      audience: 'api.openheaders.io',
      keyId: 'openheaders/service/key-1',
      privateKey: '',
      subject: 'svc-user',
      claims: '{"scope":"read"}',
      expiresInSeconds: 600,
    });
  });

  it('blanks both http-signature key fields and keeps the covered list, label and parameters', () => {
    const input = baseInput();
    input.entities.requests = [
      makeRequest({
        auth: {
          type: 'http-signature',
          algorithm: 'hmac-sha256',
          privateKey: 'super-sensitive-DO-NOT-EXPORT',
          secret: 'also-sensitive',
          secretBase64: true,
          keyId: 'key-1',
          components: '@method @target-uri content-digest',
          contentDigest: 'sha-256',
          label: 'sig1',
          expiresInSeconds: 300,
          nonce: true,
          tag: 'app',
        },
      }),
    ];

    const exp = buildWorkspaceExport(input);
    expect(exp.entities.requests[0].auth).toEqual({
      type: 'http-signature',
      algorithm: 'hmac-sha256',
      privateKey: '',
      secret: '',
      secretBase64: true,
      keyId: 'key-1',
      components: '@method @target-uri content-digest',
      contentDigest: 'sha-256',
      label: 'sig1',
      expiresInSeconds: 300,
      nonce: true,
      tag: 'app',
    });
  });

  it('blanks the EdgeGrid clientSecret and keeps the tokens, header list and body window', () => {
    const input = baseInput();
    input.entities.requests = [
      makeRequest({
        auth: {
          type: 'edgegrid',
          clientToken: 'akab-client-token-xxx',
          accessToken: 'akab-access-token-xxx',
          clientSecret: 'super-sensitive-DO-NOT-EXPORT',
          headersToSign: 'X-Test1',
          maxBodySize: 2048,
        },
      }),
    ];

    const exp = buildWorkspaceExport(input);
    const builtAuth = exp.entities.requests[0].auth;
    expect(builtAuth).toEqual({
      type: 'edgegrid',
      clientToken: 'akab-client-token-xxx',
      accessToken: 'akab-access-token-xxx',
      clientSecret: '',
      headersToSign: 'X-Test1',
      maxBodySize: 2048,
    });
  });

  it('blanks OAuth1 consumerSecret and drops tokenSecret and privateKey from request.auth', () => {
    const input = baseInput();
    input.entities.requests = [
      makeRequest({
        auth: {
          type: 'oauth1',
          consumerKey: 'ck_openheaders',
          consumerSecret: 'super-sensitive-DO-NOT-EXPORT',
          token: 'tok_openheaders',
          tokenSecret: 'also-sensitive-DO-NOT-EXPORT',
          signatureMethod: 'HMAC-SHA1',
          privateKey: '-----BEGIN PRIVATE KEY-----\nDO-NOT-EXPORT\n-----END PRIVATE KEY-----',
          paramsLocation: 'header',
        },
      }),
    ];

    const exp = buildWorkspaceExport(input);
    const builtAuth = exp.entities.requests[0].auth;
    expect(builtAuth.type).toBe('oauth1');
    if (builtAuth.type !== 'oauth1') throw new Error('unreachable');
    expect(builtAuth.consumerKey).toBe('ck_openheaders');
    expect(builtAuth.consumerSecret).toBe('');
    expect(builtAuth.token).toBe('tok_openheaders');
    expect('tokenSecret' in builtAuth).toBe(false);
    expect('privateKey' in builtAuth).toBe(false);
    expect(builtAuth.signatureMethod).toBe('HMAC-SHA1');
  });

  it('blanks the Hawk authKey and keeps the id, algorithm and signed attributes', () => {
    const input = baseInput();
    input.entities.requests = [
      makeRequest({
        auth: {
          type: 'hawk',
          authId: 'dh37fgj492je',
          authKey: 'super-sensitive-DO-NOT-EXPORT',
          algorithm: 'sha256',
          ext: 'app-data',
          app: 'openheaders',
          includePayloadHash: true,
        },
      }),
    ];

    const exp = buildWorkspaceExport(input);
    expect(exp.entities.requests[0].auth).toEqual({
      type: 'hawk',
      authId: 'dh37fgj492je',
      authKey: '',
      algorithm: 'sha256',
      ext: 'app-data',
      app: 'openheaders',
      includePayloadHash: true,
    });
  });

  it('blanks both JWT key fields and keeps the claims, header and placement', () => {
    const input = baseInput();
    input.entities.requests = [
      makeRequest({
        auth: {
          type: 'jwt',
          algorithm: 'HS256',
          secret: 'super-sensitive-DO-NOT-EXPORT',
          secretBase64: true,
          privateKey: 'also-sensitive',
          payload: '{"iss":"openheaders"}',
          headers: '{"kid":"key-1"}',
          addTo: 'header',
          headerPrefix: 'Bearer',
          expiresInSeconds: 600,
        },
      }),
    ];

    const exp = buildWorkspaceExport(input);
    expect(exp.entities.requests[0].auth).toEqual({
      type: 'jwt',
      algorithm: 'HS256',
      secret: '',
      secretBase64: true,
      privateKey: '',
      payload: '{"iss":"openheaders"}',
      headers: '{"kid":"key-1"}',
      addTo: 'header',
      headerPrefix: 'Bearer',
      expiresInSeconds: 600,
    });
  });

  it('canonicalizes path via toFolderName(name, uid) regardless of input', () => {
    const input = baseInput();
    input.entities.environments = [makeEnvironment({ path: 'totally-wrong-path', name: 'Staging' })];
    const exp = buildWorkspaceExport(input);
    expect(exp.entities.environments[0].path).toBe('staging-env00001');
  });

  it('passes through collections, folders, templates with canonicalized paths', () => {
    const input = baseInput();
    input.entities.collections = [makeCollection({ path: 'old-path', name: 'API Calls' })];
    input.entities.folders = [makeFolder({ path: 'old-path', name: 'Auth' })];
    input.entities.templates = [makeTemplate({ path: 'old-path', name: 'Bearer' })];
    const exp = buildWorkspaceExport(input);
    expect(exp.entities.collections[0].path).toBe('api-calls-col00001');
    expect(exp.entities.folders[0].path).toBe('auth-fld00001');
    expect(exp.entities.templates[0].path).toBe('bearer-tpl00001');
  });

  it('preserves live workflows and live variables verbatim', () => {
    const input = baseInput();
    input.entities.liveWorkflows = [makeLiveWorkflow()];
    input.entities.liveVariables = [makeLiveVariable()];
    const exp = buildWorkspaceExport(input);
    expect(exp.entities.liveWorkflows).toHaveLength(1);
    expect(exp.entities.liveVariables).toHaveLength(1);
    expect(exp.entities.liveWorkflows[0].uid).toBe('wf000001');
    expect(exp.entities.liveVariables[0].workflowUid).toBe('wf000001');
  });

  it('leaves a workflow’s schedule pause out: an export is never paused', () => {
    const input = baseInput();
    input.entities.liveWorkflows = [makeLiveWorkflow({ schedulePausedAt: 1_764_500_000_000 })];
    const exp = buildWorkspaceExport(input);
    expect(exp.entities.liveWorkflows).toEqual([makeLiveWorkflow()]);
  });
});

describe('buildWorkspaceExport — vault include modes', () => {
  it('defaults to omitted (no vault, secrets count = 0)', () => {
    const exp = buildWorkspaceExport(baseInput());
    expect(exp.entities.vault).toBeUndefined();
    expect(exp.secrets).toBeUndefined();
    expect(exp.meta.counts.secrets).toBe(0);
    expect(exp.meta.redactions.vault).toBe('omitted');
  });

  it('plaintext mode keeps entities.vault and counts secrets', () => {
    const input = baseInput();
    input.entities.vault = {
      schemaVersion: 5,
      secrets: [{ uid: 'scapikey', name: 'API_KEY', kind: 'string', value: 'sekret' }],
    };
    const exp = buildWorkspaceExport(input, { vaultMode: 'plaintext' });
    expect(exp.entities.vault?.secrets).toHaveLength(1);
    expect(exp.secrets).toBeUndefined();
    expect(exp.meta.counts.secrets).toBe(1);
    expect(exp.meta.redactions.vault).toBe('plaintext');
  });

  it('encrypted mode requires a pre-computed secretsBlock', () => {
    expect(() => buildWorkspaceExport(baseInput(), { vaultMode: 'encrypted' })).toThrow(/secretsBlock/);
  });

  it('encrypted mode emits the secrets block and drops entities.vault', () => {
    const input = baseInput();
    input.entities.vault = {
      schemaVersion: 5,
      secrets: [
        { uid: 'scapikey', name: 'API_KEY', kind: 'string', value: 'sekret' },
        { uid: 'scdburlx', name: 'DB_URL', kind: 'string', value: 'postgres://x' },
      ],
    };
    const fakeBlock = {
      encryption: { kind: 'pbkdf2-aes-gcm' as const, salt: 'AAAA', iv: 'BBBB', iterations: 600_000 },
      ciphertext: 'CCCC',
    };
    const exp = buildWorkspaceExport(input, { vaultMode: 'encrypted', secretsBlock: fakeBlock });
    expect(exp.entities.vault).toBeUndefined();
    expect(exp.secrets).toEqual(fakeBlock);
    expect(exp.meta.counts.secrets).toBe(2);
    expect(exp.meta.redactions.vault).toBe('encrypted');
  });
});

describe('encryptVaultBlock + decryptVaultBlock', () => {
  it('round-trips a vault under a passphrase', async () => {
    const { encryptVaultBlock, decryptVaultBlock } = await import('../../src/workspace-export/index');
    const secrets = [{ uid: 'scapikey', name: 'API_KEY', kind: 'string' as const, value: 's' }];
    const enc = await encryptVaultBlock(secrets, 'correct horse battery staple', { iterations: 100_000 });
    expect(enc.block.encryption.kind).toBe('pbkdf2-aes-gcm');
    expect(enc.ciphertextFingerprint).toMatch(/^[0-9a-f]{2}(:[0-9a-f]{2}){7}$/);
    expect(enc.keyFingerprint).toMatch(/^[0-9a-f]{2}(:[0-9a-f]{2}){2}$/);

    const dec = await decryptVaultBlock(enc.block, 'correct horse battery staple');
    expect(dec.secrets).toEqual(secrets);
    expect(dec.drops).toHaveLength(0);
    expect(dec.keyFingerprint).toBe(enc.keyFingerprint);
    expect(dec.ciphertextFingerprint).toBe(enc.ciphertextFingerprint);
  });

  it('wrong passphrase throws VaultDecryptionFailedError', async () => {
    const { encryptVaultBlock, decryptVaultBlock, VaultDecryptionFailedError } = await import(
      '../../src/workspace-export/index'
    );
    const enc = await encryptVaultBlock([], 'one passphrase', { iterations: 100_000 });
    await expect(decryptVaultBlock(enc.block, 'a different passphrase')).rejects.toBeInstanceOf(
      VaultDecryptionFailedError,
    );
  });

  it('AES-GCM IV is fresh per encryption (no IV reuse)', async () => {
    const { encryptVaultBlock } = await import('../../src/workspace-export/index');
    const a = await encryptVaultBlock([], 'pp', { iterations: 100_000 });
    const b = await encryptVaultBlock([], 'pp', { iterations: 100_000 });
    expect(a.block.encryption.iv).not.toBe(b.block.encryption.iv);
    expect(a.block.encryption.salt).not.toBe(b.block.encryption.salt);
    expect(a.block.ciphertext).not.toBe(b.block.ciphertext);
  });
});

describe('buildWorkspaceExport — fresh exportId when not pinned', () => {
  it('generates a fresh 8-char uid when none supplied', () => {
    const input = { ...baseInput(), exportId: undefined };
    const exp = buildWorkspaceExport(input);
    expect(exp.exportId).toMatch(/^[a-z0-9]{8}$/);
  });

  it('produces different exportIds across consecutive calls', () => {
    const a = buildWorkspaceExport({ ...baseInput(), exportId: undefined });
    const b = buildWorkspaceExport({ ...baseInput(), exportId: undefined });
    expect(a.exportId).not.toBe(b.exportId);
  });
});

describe('buildWorkspaceExport — non-ASCII names round-trip', () => {
  it('toFolderName handles emoji + RTL + mixed scripts', () => {
    const input = baseInput();
    input.entities.environments = [makeEnvironment({ uid: 'env00002', name: '🚀 الإنتاج Production' })];
    const exp = buildWorkspaceExport(input);
    // Slug strips non-ASCII; falls back to uid-only when the slug is empty,
    // or appends `-uid` when something survives.
    expect(exp.entities.environments[0].path).toMatch(/env00002$/);
  });
});
