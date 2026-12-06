import { describe, expect, it } from 'vitest';
import { holdLookups, type TemplateLookups } from '../../src/arrival-trust';
import { resolveTemplate, VariableResolver } from '../../src/variables';

const CONTEXT = { collectionId: 'rcol0001', environmentId: 'env00001' };

/** A resolver as a held send's is built: every scope fed, no TOTP code, no secret manager's value. */
function makeResolver(): VariableResolver {
  const resolver = new VariableResolver();
  resolver.setVault({
    schemaVersion: 5,
    secrets: [
      { uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' },
      {
        uid: 'totp0001',
        kind: 'totp',
        name: 'otp',
        seed: 'JBSWY3DPEHPK3PXP',
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
      },
      {
        uid: 'smrow001',
        kind: 'secret-manager',
        name: 'opToken',
        locator: {
          provider: 'onepassword',
          connectionId: 'conn0001',
          vault: 'Engineering',
          item: 'api.openheaders.io',
          field: 'token',
        },
      },
    ],
  });
  resolver.setDeferredVaultMode('defer');
  resolver.setEnvironments([
    {
      schemaVersion: 5,
      uid: 'env00001',
      name: 'Dev',
      variables: [
        { uid: 'ev000001', name: 'ENV_SECRET', value: 'env-john-doe', type: 'secret' },
        { uid: 'ev000002', name: 'STAGE', value: 'dev', type: 'default' },
      ],
    },
  ]);
  resolver.setCollectionVariables('rcol0001', [
    { uid: 'cv000001', name: 'COLL_SECRET', value: 'coll-john-doe', type: 'secret' },
    { uid: 'cv000002', name: 'COLL_PLAIN', value: 'coll-plain', type: 'default' },
  ]);
  resolver.setWorkspaceVariables({
    schemaVersion: 5,
    variables: [
      { uid: 'wv000001', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      { uid: 'wv000002', name: 'HOST', value: 'api.openheaders.io', type: 'default' },
    ],
  });
  resolver.setLiveRegistry(
    new Map([
      ['SESSION', { value: 'live-john-doe', workflowUid: 'wf000001' }],
      ['BUILD', { value: 'build-7', workflowUid: 'wf000001', isSensitive: false }],
    ]),
  );
  resolver.setStepCaptures(new Map([['login', new Map([['token', 'captured-john-doe']])]]));
  return resolver;
}

function lookupsOf(resolver: VariableResolver): TemplateLookups {
  return {
    flat: (name) => resolver.resolve(name, CONTEXT),
    scoped: (name, namespace) => resolver.resolveScopedWithDiagnostics(name, namespace, CONTEXT),
  };
}

const held = () => holdLookups(lookupsOf(makeResolver()));

describe('held lookups — what a held leaf reads of the device', () => {
  it.each([
    ['a vault text entry', 'vault', 'api_key'],
    ['a vault TOTP entry, no code minted for it', 'vault', 'otp'],
    ['a vault secret manager entry, never asked', 'vault', 'opToken'],
    ['an environment variable marked secret', 'env', 'ENV_SECRET'],
    ['a collection variable marked secret', 'collection', 'COLL_SECRET'],
    ['a workspace variable marked secret', 'workspace', 'API_TOKEN'],
    ['a live value not marked plain', 'live', 'SESSION'],
    ["a step's capture", 'step', 'login.token'],
  ] as const)('takes %s', (_what, namespace, name) => {
    const lookups = held();
    expect(lookups.scoped(name, namespace)).toEqual({ resolved: null });
    expect(lookups.took(namespace, name)).toBe(true);
  });

  it.each([
    ['an environment variable', 'env', 'STAGE', 'dev'],
    ['a collection variable', 'collection', 'COLL_PLAIN', 'coll-plain'],
    ['a workspace variable', 'workspace', 'HOST', 'api.openheaders.io'],
    ['a live value marked plain', 'live', 'BUILD', 'build-7'],
  ] as const)('answers %s that is not secret', (_what, namespace, name, value) => {
    const lookups = held();
    expect(lookups.scoped(name, namespace).resolved?.value).toBe(value);
    expect(lookups.took(namespace, name)).toBe(false);
  });

  it('answers a generated value', () => {
    const lookups = held();
    expect(lookups.scoped('uuid', 'dynamic').resolved?.value).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('takes a flat name by whichever scope would have answered it', () => {
    const lookups = held();
    expect(lookups.flat('api_key')).toBeNull();
    expect(lookups.flat('ENV_SECRET')).toBeNull();
    expect(lookups.flat('API_TOKEN')).toBeNull();
    expect(lookups.flat('HOST')?.value).toBe('api.openheaders.io');
    expect(lookups.took(null, 'api_key')).toBe(true);
    expect(lookups.took(null, 'ENV_SECRET')).toBe(true);
    expect(lookups.took(null, 'API_TOKEN')).toBe(true);
    expect(lookups.took(null, 'HOST')).toBe(false);
  });

  it('a name nothing answers is a plain miss, not a taking, and keeps its reason', () => {
    const lookups = held();
    expect(lookups.flat('NO_SUCH_NAME')).toBeNull();
    expect(lookups.scoped('no_such_entry', 'vault')).toEqual({ resolved: null });
    expect(lookups.took(null, 'NO_SUCH_NAME')).toBe(false);
    expect(lookups.took('vault', 'no_such_entry')).toBe(false);

    const outside = new VariableResolver();
    const reasoned = holdLookups(lookupsOf(outside)).scoped('login.token', 'step');
    expect(reasoned).toEqual({ resolved: null, failureReason: 'step-out-of-context' });
  });

  it('a flat name and a scoped one are two references', () => {
    const lookups = held();
    lookups.scoped('api_key', 'vault');
    expect(lookups.took('vault', 'api_key')).toBe(true);
    expect(lookups.took(null, 'api_key')).toBe(false);
    expect(lookups.took(null, 'vault.api_key')).toBe(false);
    expect(lookups.took('env', 'api_key')).toBe(false);
  });

  it('nothing is taken before it is asked for', () => {
    expect(held().took('vault', 'api_key')).toBe(false);
  });

  it('a template resolved through them carries what is plain and leaves the rest as written', () => {
    const lookups = held();
    const { result, errors } = resolveTemplate(
      'https://{{HOST}}/{{env.STAGE}}?k={{vault.api_key}}&t={{API_TOKEN}}',
      lookups.flat,
      lookups.scoped,
    );
    expect(result).toBe('https://api.openheaders.io/dev?k={{vault.api_key}}&t={{API_TOKEN}}');
    expect(errors.map((error) => [error.reference, lookups.took(error.namespace, error.variableName)])).toEqual([
      ['vault.api_key', true],
      ['API_TOKEN', true],
    ]);
  });
});
