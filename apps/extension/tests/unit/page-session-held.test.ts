/**
 * A page session this device holds back — the page realm's reading of
 * trust at arrival over the REAL page-session factories: the host's read
 * is asked once per Connect, by the collection the trees place the
 * request in; a held session's scope answers nothing the device keeps
 * secret, asks no secret manager, mints no code and gates none, and
 * hands the hold on — and the one mapping every page host injects a
 * scope through carries it to the executor.
 */

import type { Collection, CollectionTree, MqttRequest, Vault } from '@openheaders/core/types';
import type { UnresolvedReferences } from '@openheaders/core/variables';
import type { RendererResolverInputs } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { makeGrpcPageInvokeFactory } from '@openheaders/ui/workbench/components/grpc-request-editor/grpc-page-invoke';
import { makeWorkflowRunScope } from '@openheaders/ui/workbench/components/live/workflow-run-scope';
import { makeMqttPageResolutionFactory } from '@openheaders/ui/workbench/components/mqtt-request-editor/mqtt-page-session';
import type { RequestAncestryInputs } from '@openheaders/ui/workbench/components/request-container/ancestry';
import type { PageLeafHeld } from '@openheaders/ui/workbench/components/shared/page-session-hold';
import { makeWsPageResolutionFactory } from '@openheaders/ui/workbench/components/websocket-request-editor/ws-page-session';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { injectedSessionHalves } from '@/host/page-session-halves';

const managerAsked = vi.fn();
vi.mock('@openheaders/ui/shared/secret-manager', async (original) => ({
  ...(await original<typeof import('@openheaders/ui/shared/secret-manager')>()),
  resolveSecretManagerBatch: async (entries: ReadonlyArray<{ name: string }>) => {
    managerAsked(entries.map((entry) => entry.name));
    return new Map(entries.map((entry) => [entry.name, { ok: true, value: 'from-the-manager' }]));
  },
}));

const mintedCodes = vi.fn();
vi.mock('@openheaders/core/totp', async (original) => {
  const totp = await original<typeof import('@openheaders/core/totp')>();
  return {
    ...totp,
    generateTotp: (...args: Parameters<typeof totp.generateTotp>) => {
      mintedCodes();
      return totp.generateTotp(...args);
    },
  };
});

afterEach(() => {
  vi.clearAllMocks();
});

const HELD_HINT = 'Not read: this device has not trusted this request yet.';

const SECRETS: Vault = {
  schemaVersion: 5,
  secrets: [
    { uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' },
    { uid: 'totp0001', kind: 'totp', name: 'otp', seed: 'JBSWY3DPEHPK3PXP', algorithm: 'SHA1', digits: 6, period: 30 },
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
};

const INPUTS: RendererResolverInputs = {
  vault: SECRETS,
  environments: [
    {
      schemaVersion: 5,
      uid: 'env00001',
      name: 'Staging',
      variables: [
        { uid: 'ev000001', name: 'ENV_SECRET', value: 'env-john-doe', type: 'secret' },
        { uid: 'ev000002', name: 'STAGE', value: 'staging', type: 'default' },
      ],
    },
  ],
  activeEnvironmentId: 'env00001',
  defaultEnvironmentId: null,
  workspaceVariables: {
    schemaVersion: 5,
    variables: [
      { uid: 'wv000001', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      { uid: 'wv000002', name: 'HOST', value: 'events.openheaders.io', type: 'default' },
    ],
  },
  collections: { ruleCollections: [], requestCollections: [], templateCollections: [] },
  files: [],
  liveRegistry: new Map(),
  liveNamesWithoutValue: new Set(),
};

const ARRIVED: Collection = {
  schemaVersion: 5,
  uid: 'rcol0001',
  path: 'requests/arrived-rcol0001',
  name: 'Arrived',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};

const TREE: CollectionTree = {
  ...ARRIVED,
  tree: [
    {
      type: 'websocket-request',
      uid: 'wsrq0001',
      name: 'Live',
      path: `${ARRIVED.path}/live-wsrq0001`,
      flavor: 'raw',
    },
    { type: 'mqtt-request', uid: 'mqtt0001', name: 'Probe', path: `${ARRIVED.path}/probe-mqtt0001` },
  ],
};

const ANCESTRY: RequestAncestryInputs = { collectionTrees: [TREE], collections: [ARRIVED], folders: [] };

const MQTT_REQUEST: MqttRequest = {
  schemaVersion: 5,
  uid: 'mqtt0001',
  path: `${ARRIVED.path}/probe-mqtt0001`,
  name: 'Probe',
  url: 'mqtt://broker.openheaders.io:1883',
  topic: 'probe/echo',
  payload: '',
  topics: [],
  savedMessages: [],
  userProperties: [],
};

const deviceSays = (held: boolean) => vi.fn<PageLeafHeld>(async () => held);

const factories = [
  [
    'WebSocket',
    (leafHeld: PageLeafHeld, uid = 'wsrq0001') =>
      makeWsPageResolutionFactory(INPUTS, ANCESTRY, 'ws-page')({ uid }, leafHeld),
  ],
  [
    'MQTT',
    (leafHeld: PageLeafHeld, uid = 'mqtt0001') =>
      makeMqttPageResolutionFactory(INPUTS, ANCESTRY, 'ws-page')({ ...MQTT_REQUEST, uid }, leafHeld),
  ],
] as const;

describe.each(factories)('a %s page session', (_family, sessionScope) => {
  it('asks the device once, by the workspace it runs under and the collection the trees place it in', async () => {
    const leafHeld = deviceSays(false);
    const scope = await sessionScope(leafHeld);
    scope.resolve('{{HOST}}', new Map());
    await scope.prepare(['{{vault.otp}}']);

    expect(leafHeld).toHaveBeenCalledTimes(1);
    expect(leafHeld).toHaveBeenCalledWith('ws-page', ARRIVED.uid);
  });

  it('a draft in no tree is asked about with no collection', async () => {
    const leafHeld = deviceSays(false);
    await sessionScope(leafHeld, 'draft001');

    expect(leafHeld).toHaveBeenCalledWith('ws-page', undefined);
  });

  it('held, answers nothing the device keeps secret and says which references it took', async () => {
    const scope = await sessionScope(deviceSays(true));
    const unresolved: UnresolvedReferences = new Map();

    expect(
      scope.resolve(
        '{{vault.api_key}} {{API_TOKEN}} {{env.ENV_SECRET}} {{HOST}} {{env.STAGE}} {{env.NOPE}}',
        unresolved,
      ),
    ).toBe('{{vault.api_key}} {{API_TOKEN}} {{env.ENV_SECRET}} events.openheaders.io staging {{env.NOPE}}');
    expect([...unresolved.values()].map((error) => [error.reference, scope.held?.took(error)])).toEqual([
      ['vault.api_key', true],
      ['API_TOKEN', true],
      ['env.ENV_SECRET', true],
      ['env.NOPE', false],
    ]);
  });

  it('held, asks no secret manager, mints no code and gates none', async () => {
    const scope = await sessionScope(deviceSays(true));

    expect(scope.prepare(['{{vault.otp}}', '{{vault.opToken}}'])).toBeNull();
    expect(scope.resolve('{{vault.otp}} {{vault.opToken}}', new Map())).toBe('{{vault.otp}} {{vault.opToken}}');
    expect(mintedCodes).not.toHaveBeenCalled();
    expect(managerAsked).not.toHaveBeenCalled();
    expect(scope.totp.tracker()).toBeNull();
    expect(scope.referencesSecret(['{{vault.opToken}}'])).toBe(false);
  });

  it('a plain miss of a held session reads the line it reads in a session that is not held', async () => {
    const held: UnresolvedReferences = new Map();
    (await sessionScope(deviceSays(true))).resolve('{{env.NOPE}}', held);
    const trusted: UnresolvedReferences = new Map();
    (await sessionScope(deviceSays(false))).resolve('{{env.NOPE}}', trusted);

    expect([...held.values()]).toEqual([...trusted.values()]);
    expect(HELD_HINT).not.toBe([...held.values()][0]?.hint);
  });

  it('not held, reads as it always did and hands no hold on', async () => {
    const scope = await sessionScope(deviceSays(false));

    expect(scope.held).toBeUndefined();
    await scope.prepare(['{{vault.opToken}}', '{{vault.otp}}']);
    expect(scope.resolve('{{vault.api_key}} {{API_TOKEN}} {{vault.opToken}}', new Map())).toBe(
      'k-john-doe ws-john-doe from-the-manager',
    );
    expect(managerAsked).toHaveBeenCalledWith(['opToken']);
    expect(mintedCodes).toHaveBeenCalled();
    expect(scope.totp.tracker()).not.toBeNull();
  });
});

describe('the factories built on them', () => {
  it('a gRPC invoke scope is built under the same word', async () => {
    const leafHeld = deviceSays(true);
    const scope = await makeGrpcPageInvokeFactory(
      INPUTS,
      ANCESTRY,
      'ws-page',
      [],
      [],
    )(
      {
        schemaVersion: 5,
        uid: 'wsrq0001',
        path: `${ARRIVED.path}/note-wsrq0001`,
        name: 'Note',
        url: 'grpc.openheaders.io:443',
        message: '{}',
        metadata: [],
      },
      leafHeld,
    );

    expect(leafHeld).toHaveBeenCalledWith('ws-page', ARRIVED.uid);
    expect(scope.held).toBeDefined();
    expect(scope.resolve('{{vault.api_key}}', new Map())).toBe('{{vault.api_key}}');
  });

  it('a session a workflow run opens is built under the same word, in the run’s environment', async () => {
    const leafHeld = deviceSays(true);
    const scope = makeWorkflowRunScope({
      workspaceId: 'ws-page',
      resolver: INPUTS,
      ancestry: ANCESTRY,
      workflows: [],
      mqttRequests: [MQTT_REQUEST],
      packages: [],
      places: {
        facts: {
          markers: {
            requestRuntime: 'browser',
            remoteRequestDispatch: null,
            wsPageSession: true,
            mqttPageSession: true,
            delegatedRequestDispatch: true,
            delegatedSessionDispatch: true,
            delegatedGrpcDispatch: true,
          },
          desktopApp: 'not-installed',
          desktopAppLaunchable: false,
          desktopAppBackendId: null,
          server: null,
          serverAllowed: true,
          serverSendOffered: true,
        },
        placeOf: () => undefined,
        global: 'auto',
      },
    });
    const stepCaptures = new Map([['login', new Map([['token', 'captured-john-doe']])]]);
    const session = await scope.mqttSession(MQTT_REQUEST, leafHeld, { environmentId: null, stepCaptures });
    const unresolved: UnresolvedReferences = new Map();

    expect(leafHeld).toHaveBeenCalledWith('ws-page', ARRIVED.uid);
    // A step's capture is the device's too: held back, and said.
    expect(session.resolve('{{step.login.token}} {{HOST}}', unresolved)).toBe(
      '{{step.login.token}} events.openheaders.io',
    );
    expect([...unresolved.values()].map((error) => session.held?.took(error))).toEqual([true]);
  });
});

describe('the halves a page host injects', () => {
  it('carry the hold of a held scope beside its resolution', async () => {
    const scope = await makeWsPageResolutionFactory(INPUTS, ANCESTRY, 'ws-page')({ uid: 'wsrq0001' }, deviceSays(true));
    const halves = injectedSessionHalves(scope);

    expect(halves.held).toBe(scope.held);
    expect(halves).toMatchObject({
      resolution: scope.resolve,
      prepareResolution: scope.prepare,
      referencesSecret: scope.referencesSecret,
      totp: scope.totp,
      authChain: scope.authChain,
      scriptChain: scope.scriptChain,
      settingsChain: scope.settingsChain,
    });
  });

  it('carry no hold for a scope that is not held, and never the write half', async () => {
    const scope = await makeMqttPageResolutionFactory(INPUTS, ANCESTRY, 'ws-page')(MQTT_REQUEST, deviceSays(false));
    const halves = injectedSessionHalves(scope);

    expect('held' in halves).toBe(false);
    expect('takeWorkspaceVariable' in halves).toBe(false);
  });
});
