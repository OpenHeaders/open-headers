import { describe, expect, it } from 'vitest';
import type { Request } from '../../src/types/request';
import type { ResolvedVariable } from '../../src/types/variable';
import {
  collectRequestResolutionErrors,
  isRequestComplete,
  isRequestResolvable,
  missingPathParamKeys,
  requestIncompleteReason,
  requestReferencesReading,
  scannedReferencesReading,
} from '../../src/utils/request-validation';
import type { ScopedLookupFn } from '../../src/variables';

function makeRequest(overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'req00001',
    path: 'requests/demo-req00001',
    name: 'Demo',
    method: 'GET',
    url: 'https://api.openheaders.io/ping',
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    ...overrides,
  };
}

describe('isRequestComplete — url', () => {
  it('returns true for a request with a non-empty URL', () => {
    expect(isRequestComplete(makeRequest())).toBe(true);
  });

  it('returns false for an empty URL', () => {
    expect(isRequestComplete(makeRequest({ url: '' }))).toBe(false);
  });

  it('returns false for a whitespace-only URL', () => {
    expect(isRequestComplete(makeRequest({ url: '   ' }))).toBe(false);
  });

  it('accepts a templated URL verbatim — resolution happens at execute time', () => {
    expect(isRequestComplete(makeRequest({ url: '{{env.BASE}}/login' }))).toBe(true);
  });
});

describe('isRequestComplete — auth', () => {
  it('none is always complete', () => {
    expect(isRequestComplete(makeRequest({ auth: { type: 'none' } }))).toBe(true);
  });

  it('inherit is always complete', () => {
    expect(isRequestComplete(makeRequest({ auth: { type: 'inherit' } }))).toBe(true);
  });

  it('basic: requires a non-empty username', () => {
    expect(isRequestComplete(makeRequest({ auth: { type: 'basic', username: 'alice', password: '' } }))).toBe(true);
    expect(isRequestComplete(makeRequest({ auth: { type: 'basic', username: '', password: 'pw' } }))).toBe(false);
    expect(isRequestComplete(makeRequest({ auth: { type: 'basic', username: '   ', password: 'pw' } }))).toBe(false);
  });

  it('bearer: requires a non-empty token', () => {
    expect(isRequestComplete(makeRequest({ auth: { type: 'bearer', token: 'eyJ...' } }))).toBe(true);
    expect(isRequestComplete(makeRequest({ auth: { type: 'bearer', token: '' } }))).toBe(false);
  });

  it('api-key: requires non-empty key AND value', () => {
    expect(
      isRequestComplete(makeRequest({ auth: { type: 'api-key', key: 'X-API-Key', value: 'k', in: 'header' } })),
    ).toBe(true);
    expect(isRequestComplete(makeRequest({ auth: { type: 'api-key', key: '', value: 'k', in: 'header' } }))).toBe(
      false,
    );
    expect(isRequestComplete(makeRequest({ auth: { type: 'api-key', key: 'X', value: '', in: 'header' } }))).toBe(
      false,
    );
  });

  it('aws-sigv4: requires accessKeyId and secretAccessKey; the scope pair derives from the host', () => {
    const full = {
      type: 'aws-sigv4' as const,
      accessKeyId: 'AKIDEXAMPLE',
      secretAccessKey: '{{vault.aws_secret}}',
      service: 'execute-api',
      region: 'us-east-1',
    };
    expect(isRequestComplete(makeRequest({ auth: full }))).toBe(true);
    expect(isRequestComplete(makeRequest({ auth: { ...full, accessKeyId: '' } }))).toBe(false);
    expect(isRequestComplete(makeRequest({ auth: { ...full, secretAccessKey: ' ' } }))).toBe(false);
    expect(isRequestComplete(makeRequest({ auth: { ...full, service: '', region: '' } }))).toBe(true);
  });

  it('oauth1: requires only a non-empty consumerKey', () => {
    const full = {
      type: 'oauth1' as const,
      consumerKey: 'ck_openheaders',
      consumerSecret: '{{vault.oauth1_secret}}',
      signatureMethod: 'HMAC-SHA1' as const,
      paramsLocation: 'header' as const,
    };
    expect(isRequestComplete(makeRequest({ auth: full }))).toBe(true);
    expect(isRequestComplete(makeRequest({ auth: { ...full, consumerSecret: '' } }))).toBe(true);
    expect(isRequestComplete(makeRequest({ auth: { ...full, consumerKey: ' ' } }))).toBe(false);
  });

  it('oauth2: always complete at the request level (runtime token state is separate)', () => {
    expect(
      isRequestComplete(
        makeRequest({
          auth: {
            type: 'oauth2',
            credentialRef: 'cred-abc',
            flow: 'client-credentials',
            tokenEndpoint: 'https://example.openheaders.io/token',
            clientId: 'client-id',
            scopes: [],
          },
        }),
      ),
    ).toBe(true);
  });
});

describe('isRequestComplete — works without storage fields (pre-save drafts)', () => {
  it('accepts an Omit<Request, "uid" | "path" | "schemaVersion" | "version">', () => {
    const draft = {
      name: 'Draft',
      method: 'GET' as const,
      url: 'https://openheaders.io',
      headers: [],
      params: [],
      auth: { type: 'none' as const },
      body: { type: 'none' as const },
    };
    expect(isRequestComplete(draft)).toBe(true);
  });
});

describe('missingPathParamKeys', () => {
  const url = 'https://api.openheaders.io/users/:id/posts/:postId';

  it('names every parameter the URL has and no row fills, in path order', () => {
    expect(missingPathParamKeys(url, undefined)).toEqual(['id', 'postId']);
    expect(missingPathParamKeys(url, [])).toEqual(['id', 'postId']);
    expect(missingPathParamKeys(url, [{ uid: 'pth00001', key: 'id', value: '42' }])).toEqual(['postId']);
  });

  it('a blank value is missing; a templated value counts as present', () => {
    expect(missingPathParamKeys(url, [{ uid: 'pth00001', key: 'id', value: '   ' }])).toEqual(['id', 'postId']);
    expect(
      missingPathParamKeys(url, [
        { uid: 'pth00001', key: 'id', value: '{{userId}}' },
        { uid: 'pth00002', key: 'postId', value: '{{dynamic.uuid}}' },
      ]),
    ).toEqual([]);
  });

  it('a row the URL no longer names is ignored; a URL naming nothing misses nothing', () => {
    expect(
      missingPathParamKeys('https://api.openheaders.io/users/:id', [{ uid: 'pth00009', key: 'old', value: '1' }]),
    ).toEqual(['id']);
    expect(
      missingPathParamKeys('https://api.openheaders.io/users', [{ uid: 'pth00009', key: 'old', value: '1' }]),
    ).toEqual([]);
  });
});

describe('isRequestComplete — path params', () => {
  it('a named parameter without a value never makes the request incomplete — it sends as written', () => {
    const url = 'https://api.openheaders.io/spacecrafts/:id.json';
    expect(isRequestComplete(makeRequest({ url }))).toBe(true);
    expect(isRequestComplete(makeRequest({ url, pathParams: [{ uid: 'pth00001', key: 'id', value: '' }] }))).toBe(true);
    expect(isRequestComplete(makeRequest({ url, pathParams: [{ uid: 'pth00001', key: 'id', value: '42' }] }))).toBe(
      true,
    );
  });
});

describe('requestIncompleteReason', () => {
  it('returns null when the request is complete', () => {
    expect(requestIncompleteReason(makeRequest())).toBeNull();
  });

  it('reports missing-url first', () => {
    expect(requestIncompleteReason(makeRequest({ url: '' }))).toBe('missing-url');
  });

  it('a path parameter without a value is no reason — the auth reasons read through it', () => {
    const url = 'https://api.openheaders.io/users/:id';
    expect(requestIncompleteReason(makeRequest({ url }))).toBeNull();
    expect(requestIncompleteReason(makeRequest({ url, auth: { type: 'bearer', token: '' } }))).toBe(
      'bearer-missing-token',
    );
  });

  it('reports basic-missing-username when URL is set but username empty', () => {
    expect(requestIncompleteReason(makeRequest({ auth: { type: 'basic', username: '', password: 'pw' } }))).toBe(
      'basic-missing-username',
    );
  });

  it('reports bearer-missing-token when token empty', () => {
    expect(requestIncompleteReason(makeRequest({ auth: { type: 'bearer', token: '' } }))).toBe('bearer-missing-token');
  });

  it('reports api-key-missing-key before api-key-missing-value', () => {
    expect(requestIncompleteReason(makeRequest({ auth: { type: 'api-key', key: '', value: '', in: 'header' } }))).toBe(
      'api-key-missing-key',
    );
    expect(requestIncompleteReason(makeRequest({ auth: { type: 'api-key', key: 'X', value: '', in: 'header' } }))).toBe(
      'api-key-missing-value',
    );
  });

  it('reports each missing asap field in declaration order', () => {
    const full = {
      type: 'asap' as const,
      algorithm: 'RS256' as const,
      issuer: 'openheaders/service',
      audience: 'api.openheaders.io',
      keyId: 'openheaders/service/key-1',
      privateKey: '{{vault.asap_key}}',
    };
    expect(requestIncompleteReason(makeRequest({ auth: full }))).toBeNull();
    expect(isRequestComplete(makeRequest({ auth: full }))).toBe(true);
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, issuer: '' } }))).toBe('asap-missing-issuer');
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, audience: ' ' } }))).toBe('asap-missing-audience');
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, keyId: '' } }))).toBe('asap-missing-key-id');
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, privateKey: '' } }))).toBe(
      'asap-missing-private-key',
    );
    expect(isRequestComplete(makeRequest({ auth: { ...full, privateKey: '' } }))).toBe(false);
  });

  it('reports the missing http-signature key per family', () => {
    const hmac = {
      type: 'http-signature' as const,
      algorithm: 'hmac-sha256' as const,
      privateKey: '',
      secret: '{{vault.signing_secret}}',
      components: '@method @target-uri',
    };
    expect(requestIncompleteReason(makeRequest({ auth: hmac }))).toBeNull();
    expect(isRequestComplete(makeRequest({ auth: hmac }))).toBe(true);
    expect(requestIncompleteReason(makeRequest({ auth: { ...hmac, secret: ' ' } }))).toBe(
      'http-signature-missing-secret',
    );
    const ed = { ...hmac, algorithm: 'ed25519' as const, secret: '', privateKey: '{{vault.signing_key}}' };
    expect(requestIncompleteReason(makeRequest({ auth: ed }))).toBeNull();
    expect(requestIncompleteReason(makeRequest({ auth: { ...ed, privateKey: '' } }))).toBe(
      'http-signature-missing-private-key',
    );
    // An empty covered list is legal (RFC 9421 B.2.1) — never a completeness gap.
    expect(requestIncompleteReason(makeRequest({ auth: { ...ed, components: '' } }))).toBeNull();
    expect(isRequestComplete(makeRequest({ auth: { ...ed, privateKey: '' } }))).toBe(false);
  });

  it('reports each missing edgegrid credential in declaration order', () => {
    const full = {
      type: 'edgegrid' as const,
      clientToken: 'akab-client-token-xxx',
      accessToken: 'akab-access-token-xxx',
      clientSecret: 'secret',
    };
    expect(requestIncompleteReason(makeRequest({ auth: full }))).toBeNull();
    expect(isRequestComplete(makeRequest({ auth: full }))).toBe(true);
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, clientToken: '' } }))).toBe(
      'edgegrid-missing-client-token',
    );
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, accessToken: ' ' } }))).toBe(
      'edgegrid-missing-access-token',
    );
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, clientSecret: '' } }))).toBe(
      'edgegrid-missing-client-secret',
    );
    expect(isRequestComplete(makeRequest({ auth: { ...full, clientSecret: '' } }))).toBe(false);
  });

  it('reports each missing aws-sigv4 credential in declaration order; a blank scope is not a reason', () => {
    const full = {
      type: 'aws-sigv4' as const,
      accessKeyId: 'AKIDEXAMPLE',
      secretAccessKey: 'secret',
      service: 's3',
      region: 'eu-west-1',
    };
    expect(requestIncompleteReason(makeRequest({ auth: full }))).toBeNull();
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, accessKeyId: '' } }))).toBe(
      'aws-sigv4-missing-access-key',
    );
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, secretAccessKey: '' } }))).toBe(
      'aws-sigv4-missing-secret-key',
    );
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, service: '', region: '' } }))).toBeNull();
  });

  it('reports oauth1-missing-consumer-key when the consumer key is blank', () => {
    const full = {
      type: 'oauth1' as const,
      consumerKey: 'ck_openheaders',
      consumerSecret: 'cs_openheaders',
      signatureMethod: 'PLAINTEXT' as const,
      paramsLocation: 'query' as const,
    };
    expect(requestIncompleteReason(makeRequest({ auth: full }))).toBeNull();
    expect(requestIncompleteReason(makeRequest({ auth: { ...full, consumerKey: '' } }))).toBe(
      'oauth1-missing-consumer-key',
    );
  });
});

// ── isRequestResolvable — reference-gating ─────────────────────────

describe('isRequestResolvable', () => {
  const lookupFromMap = (values: Record<string, string>) => {
    return (name: string): ResolvedVariable | null => {
      const v = values[name];
      if (v === undefined) return null;
      return { name, value: v, scope: 'workspace', isSensitive: false };
    };
  };

  it('returns true when the request has no templates', () => {
    expect(isRequestResolvable(makeRequest({ url: 'https://api.openheaders.io/ping' }), () => null)).toBe(true);
  });

  it('returns true when every URL reference resolves', () => {
    const req = makeRequest({ url: 'https://{{HOST}}/ping' });
    expect(isRequestResolvable(req, lookupFromMap({ HOST: 'api.openheaders.io' }))).toBe(true);
  });

  it('returns false when a URL reference is unresolved — the executor refuses to ship `{{HOST}}` literally', () => {
    const req = makeRequest({ url: 'https://{{HOST}}/ping' });
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });

  it('walks enabled headers (key + value) but skips disabled ones', () => {
    const req = makeRequest({
      headers: [
        { uid: 'disabld1', key: 'X-Disabled', value: '{{NEVER}}', enabled: false },
        { uid: 'enabledh', key: 'X-Auth', value: '{{TOKEN}}', enabled: true },
      ],
    });
    // Disabled header's unresolved ref doesn't block the request.
    expect(isRequestResolvable(req, lookupFromMap({ TOKEN: 'abc' }))).toBe(true);
    // Enabled header's unresolved ref does.
    expect(isRequestResolvable(req, lookupFromMap({ NEVER: 'x' }))).toBe(false);
  });

  it('walks enabled query params but skips disabled ones', () => {
    const req = makeRequest({
      params: [
        { uid: 'tzparam1', key: 'tz', value: '{{TZ}}', enabled: false },
        { uid: 'usrparam', key: 'user', value: '{{USER}}', enabled: true },
      ],
    });
    expect(isRequestResolvable(req, lookupFromMap({ USER: 'alice' }))).toBe(true);
    expect(isRequestResolvable(req, lookupFromMap({ TZ: 'UTC' }))).toBe(false);
  });

  it('walks basic auth fields (username + password)', () => {
    const req = makeRequest({ auth: { type: 'basic', username: '{{USER}}', password: '{{PASS}}' } });
    expect(isRequestResolvable(req, lookupFromMap({ USER: 'alice', PASS: 'secret' }))).toBe(true);
    expect(isRequestResolvable(req, lookupFromMap({ USER: 'alice' }))).toBe(false);
  });

  it('walks bearer auth token', () => {
    const req = makeRequest({ auth: { type: 'bearer', token: '{{TOKEN}}' } });
    expect(isRequestResolvable(req, lookupFromMap({ TOKEN: 'abc' }))).toBe(true);
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });

  it('walks body content when the body has a string payload', () => {
    const req = makeRequest({
      body: { type: 'json', content: '{"user":"{{USER}}"}' },
    });
    expect(isRequestResolvable(req, lookupFromMap({ USER: 'alice' }))).toBe(true);
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });

  it('gates `{{dynamic.X}}` on the scoped lookup like any other scope', () => {
    const req = makeRequest({ url: 'https://api.openheaders.io/t/{{dynamic.timestamp}}' });
    // Scoped lookup resolving the generator (the real resolver path)
    // passes the gate; a miss (unknown generator) blocks the send.
    expect(
      isRequestResolvable(
        req,
        () => null,
        (name) => ({
          name,
          value: '1751500000',
          scope: 'dynamic',
          isSensitive: false,
        }),
      ),
    ).toBe(true);
    expect(
      isRequestResolvable(
        req,
        () => null,
        () => null,
      ),
    ).toBe(false);
  });
});

// ── isRequestResolvable — malformed persisted entities ─────────────
//
// The gate runs over rows the renderer reads raw from host storage
// (git-synced workspace files, rows written by another version). A
// malformed row must answer "not resolvable" — never throw into the
// render path (one bad entity used to blank the whole workbench).

describe('isRequestResolvable — malformed entities', () => {
  it('a form body missing formParts answers false instead of throwing', () => {
    const req = makeRequest({ body: { type: 'form' } as unknown as Request['body'] });
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });

  it('a multipart body missing multipartParts answers false instead of throwing', () => {
    const req = makeRequest({ body: { type: 'multipart' } as unknown as Request['body'] });
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });

  it('a request missing headers/params arrays answers false instead of throwing', () => {
    const req = makeRequest();
    delete (req as Partial<Request>).headers;
    delete (req as Partial<Request>).params;
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });

  it('a request missing auth answers false instead of throwing', () => {
    const req = makeRequest();
    delete (req as Partial<Request>).auth;
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });

  it('a request missing body answers false instead of throwing', () => {
    const req = makeRequest();
    delete (req as Partial<Request>).body;
    expect(isRequestResolvable(req, () => null)).toBe(false);
  });
});

describe('isRequestComplete — malformed entities', () => {
  it('a request missing auth answers false instead of throwing', () => {
    const req = makeRequest();
    delete (req as Partial<Request>).auth;
    expect(isRequestComplete(req)).toBe(false);
  });

  it('a basic auth missing username answers false instead of throwing', () => {
    const req = makeRequest({ auth: { type: 'basic' } as unknown as Request['auth'] });
    expect(isRequestComplete(req)).toBe(false);
  });
});

describe('collectRequestResolutionErrors', () => {
  it('names every unresolved reference once, with the scoped lookup reason', () => {
    const req = makeRequest({
      url: 'https://{{HOST}}/{{HOST}}',
      headers: [{ uid: 'authhdr1', key: 'Authorization', value: 'Bearer {{vault.opToken}}', enabled: true }],
    });
    const errors = collectRequestResolutionErrors(
      req,
      () => null,
      (name, namespace) =>
        namespace === 'vault' && name === 'opToken'
          ? { resolved: null, failureReason: 'secret-not-found' }
          : { resolved: null },
    );
    expect(errors.map((e) => [e.reference, e.reason])).toEqual([
      ['HOST', 'unresolved'],
      ['vault.opToken', 'secret-not-found'],
    ]);
    expect(errors[1]?.hint).toContain('could not find a secret at this reference');
  });

  it('answers empty when everything resolves and for a malformed request', () => {
    expect(collectRequestResolutionErrors(makeRequest(), () => null)).toEqual([]);
    const req = makeRequest();
    delete (req as Partial<Request>).body;
    expect(collectRequestResolutionErrors(req, () => null)).toEqual([]);
  });
});

describe('requestReferencesReading', () => {
  /** A surface’s scoped lookup: told the live variables that exist and hold no value. */
  const told =
    (names: string[]): ScopedLookupFn =>
    (name, namespace) =>
      namespace === 'live' && names.includes(name)
        ? { resolved: null, failureReason: 'live-no-value' }
        : { resolved: null };
  const bearer = (token: string, url = 'https://api.openheaders.io/notes') =>
    makeRequest({ url, auth: { type: 'bearer', token } });

  it('reads resolved where no reference is left unfilled', () => {
    expect(requestReferencesReading(makeRequest(), () => null, told([]))).toBe('resolved');
  });

  it('reads no value where the only unfilled reference is a live variable that holds none', () => {
    const req = bearer('{{live.accessToken}}');
    expect(requestReferencesReading(req, () => null, told(['accessToken']))).toBe('no-value');
  });

  it('reads unresolved for a name no live variable has, and where a miss stands beside the variable', () => {
    expect(requestReferencesReading(bearer('{{live.ghost}}'), () => null, told(['accessToken']))).toBe('unresolved');
    const both = bearer('{{live.accessToken}}', 'https://{{HOST}}/notes');
    expect(requestReferencesReading(both, () => null, told(['accessToken']))).toBe('unresolved');
  });

  it('reads unresolved for a malformed request and for a scan that throws, and never throws', () => {
    const req = makeRequest({ body: { type: 'form' } as unknown as Request['body'] });
    expect(requestReferencesReading(req, () => null, told([]))).toBe('unresolved');
    const broken = () => {
      throw new Error('not a request');
    };
    expect(scannedReferencesReading(broken, () => null)).toBe('unresolved');
  });

  it('reads any kind’s scan by the same rule', () => {
    const scan = () => ['', 'grpc.openheaders.io:443', 'Bearer {{live.accessToken}}'];
    expect(scannedReferencesReading(scan, () => null, told(['accessToken']))).toBe('no-value');
    expect(scannedReferencesReading(scan, () => null, told([]))).toBe('unresolved');
  });

  /** A surface’s scoped lookup outside a run: a step’s capture is said to be out of its context. */
  const outsideRun: ScopedLookupFn = (_name, namespace) =>
    namespace === 'step' ? { resolved: null, failureReason: 'step-out-of-context' } : { resolved: null };

  it('reads no value for a step’s capture read outside a run: a run of its workflow fills it', () => {
    const req = bearer('{{step.signIn.accessToken}}');
    expect(requestReferencesReading(req, () => null, outsideRun)).toBe('no-value');
  });

  it('reads unresolved where a miss stands beside a step’s capture', () => {
    const req = bearer('{{step.signIn.accessToken}}', 'https://{{HOST}}/notes');
    expect(requestReferencesReading(req, () => null, outsideRun)).toBe('unresolved');
  });
});
