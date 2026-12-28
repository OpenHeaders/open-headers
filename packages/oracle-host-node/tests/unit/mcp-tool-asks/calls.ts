/**
 * The calls each writing tool is proven by — between them, every kind of
 * batch the tool sends. A call first makes what it stands on, as who
 * holds every act, and answers the arguments the tool is then called
 * with.
 *
 * A tool that names an act and sends no batch has its calls apart: the
 * suite holds that they send none. A tool whose arguments name what it
 * does is a row wherever a call of its goes: a run of a workflow among
 * the calls that send, a run of a collection among the ones that do not.
 */

import { snapshotCollectionPostStates, snapshotRequestCollectionPostStates } from '@openheaders/oracle/sync/service';
import { EXCHANGE_ID, SOURCE_UID } from './a-tap-with-one-exchange';
import { A_CALL_A_MOCK_TOOK, type ToolAsksRig } from './rig';

export type ToolCall = (rig: ToolAsksRig) => Promise<Record<string, unknown>>;

const A_HEADER_RULE = {
  name: 'API key header',
  type: 'header',
  enabled: true,
  conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
  action: {
    requestHeaders: [{ operation: 'override', headerName: 'X-Api-Key', value: 'abc' }],
    responseHeaders: [],
  },
};

const A_REQUEST = { name: 'Sign in', method: 'POST', url: 'https://api.openheaders.io/session' };

/** A header rule the workspace holds, made as who holds every act. */
export async function aRule(rig: ToolAsksRig, overrides: Record<string, unknown> = {}): Promise<string> {
  const made = (await rig.make('rules_create', { rule: { ...A_HEADER_RULE, ...overrides } })) as {
    rule: { uid: string };
  };
  return made.rule.uid;
}

/** A grant that needs no browser: the exchange is made at the call, and its token is the caller's write. */
const A_CLIENT_CREDENTIALS_GRANT = {
  type: 'oauth2',
  credentialRef: 'oauth2-cred-johndoe',
  flow: 'client-credentials',
  tokenEndpoint: 'https://auth.openheaders.io/oauth/token',
  clientId: 'john-doe',
  clientSecret: 'secret-of-john-doe',
  scopes: [],
};

async function aRequest(rig: ToolAsksRig, overrides: Record<string, unknown> = {}): Promise<string> {
  const made = (await rig.make('requests_save', { request: { ...A_REQUEST, ...overrides } })) as {
    request: { uid: string };
  };
  return made.request.uid;
}

async function anEnvironment(rig: ToolAsksRig): Promise<string> {
  const made = (await rig.make('environments_create', {
    name: 'Staging',
    variables: [
      { name: 'host', value: 'staging.openheaders.io' },
      { name: 'region', value: 'eu' },
    ],
  })) as { environment: { uid: string } };
  return made.environment.uid;
}

function aWorkflowOver(requestUid: string): Record<string, unknown> {
  return {
    name: 'Session token',
    refresh: { kind: 'interval', seconds: 60 },
    steps: [{ id: 'signIn', requestUid, captures: [{ name: 'token', extractor: { kind: 'whole-body' } }] }],
  };
}

async function aWorkflow(rig: ToolAsksRig): Promise<string> {
  const made = (await rig.make('workflows_save', { workflow: aWorkflowOver(await aRequest(rig)) })) as {
    workflow: { uid: string };
  };
  return made.workflow.uid;
}

/** A workflow whose one capture a draft variable is bound to: a run's first value brings the variable live. */
async function aWorkflowWithADraftVariable(rig: ToolAsksRig): Promise<string> {
  const made = (await rig.make('workflows_save', {
    workflow: aWorkflowOver(await aRequest(rig)),
    exposes: [{ name: 'sessionToken', stepId: 'signIn', captureName: 'token' }],
  })) as { workflow: { uid: string } };
  return made.workflow.uid;
}

function theOneCollection(collections: readonly { collection: { uid: string } }[]): string {
  const [only] = collections;
  if (!only) throw new Error('the workspace holds no collection yet');
  return only.collection.uid;
}

export const CALLS: Readonly<Record<string, readonly ToolCall[]>> = {
  rules_toggle: [async (rig) => ({ uid: await aRule(rig, { published: true }), enabled: false })],
  // The first rule of a workspace also makes the collection it lands in.
  rules_create: [async () => ({ rule: A_HEADER_RULE })],
  rules_update: [async (rig) => ({ uid: await aRule(rig), updates: { name: 'API key, renamed', enabled: false } })],
  rules_delete: [async (rig) => ({ uid: await aRule(rig) })],

  environments_create: [async () => ({ name: 'Production', variables: [{ name: 'host', value: 'openheaders.io' }] })],
  environments_edit: [
    async (rig) => ({
      uid: await anEnvironment(rig),
      name: 'Staging, renamed',
      setVariables: [
        { name: 'host', value: 'staging.openheaders.com' },
        { name: 'tenant', value: 'john-doe' },
      ],
      removeVariables: ['region'],
    }),
  ],
  variables_set: [
    async () => ({ name: 'tenant', value: 'john-doe' }),
    async (rig) => {
      await aRule(rig);
      const collectionId = theOneCollection(snapshotCollectionPostStates(rig.workspaceId));
      return { name: 'tenant', value: 'john-doe', collectionId };
    },
    async (rig) => {
      await aRequest(rig);
      const collectionId = theOneCollection(snapshotRequestCollectionPostStates(rig.workspaceId));
      return { name: 'tenant', value: 'john-doe', collectionId };
    },
  ],

  // The first request of a workspace also makes the collection it lands in.
  requests_save: [
    async () => ({ request: A_REQUEST }),
    async (rig) => ({ uid: await aRequest(rig), request: { name: 'Sign in, renamed' } }),
  ],
  requests_import: [
    async () => ({ format: 'curl', content: "curl 'https://api.openheaders.io/v1/me' -H 'accept: application/json'" }),
  ],

  workflows_save: [
    async (rig) => ({
      workflow: aWorkflowOver(await aRequest(rig)),
      exposes: [{ name: 'sessionToken', stepId: 'signIn', captureName: 'token' }],
    }),
    async (rig) => ({ uid: await aWorkflow(rig), workflow: { name: 'Session token, renamed', enabled: false } }),
  ],
  workflows_pause: [async (rig) => ({ uid: await aWorkflow(rig) })],
  workflows_resume: [
    async (rig) => {
      const uid = await aWorkflow(rig);
      await rig.make('workflows_pause', { uid });
      return { uid };
    },
  ],

  traffic_to_rule: [async () => ({ uid: SOURCE_UID, requestId: EXCHANGE_ID })],

  // The token an exchange comes back with is written as the caller's.
  requests_authorize: [async (rig) => ({ uid: await aRequest(rig, { auth: A_CLIENT_CREDENTIALS_GRANT }) })],
  // A run writes nothing as its caller: the host leaves the value it captured and brings the draft variable live.
  workflows_run: [async (rig) => ({ uid: await aWorkflowWithADraftVariable(rig) })],
  runs_execute: [async (rig) => ({ kind: 'workflow', ref: await aWorkflowWithADraftVariable(rig) })],
};

/** A send from the host — one request, and the requests of a collection: each is answered, and writes nothing. */
export const SENDS: Readonly<Record<string, readonly ToolCall[]>> = {
  requests_send: [async (rig) => ({ uid: await aRequest(rig) })],
  runs_execute: [
    async (rig) => {
      await aRequest(rig);
      return { kind: 'collection', ref: theOneCollection(snapshotRequestCollectionPostStates(rig.workspaceId)) };
    },
  ],
};

/**
 * A mock at the host's door — started, stopped, and a call of its opened
 * as it came: each is the host's own work, answered, and writes nothing.
 */
export const MOCK_RUNS: Readonly<Record<string, readonly ToolCall[]>> = {
  mocks_start: [async (rig) => ({ uid: await rig.aMock() })],
  mocks_stop: [async (rig) => ({ uid: await rig.aMock() })],
  mocks_call_get: [async (rig) => ({ uid: await rig.aMock(), seq: A_CALL_A_MOCK_TOOK, unmasked: true })],
};

/** A Stop cuts the runs going on the host and writes nothing; none goes here, and it answers that it stopped none. */
export const CALLS_THAT_SEND_NOTHING: Readonly<Record<string, readonly ToolCall[]>> = {
  workflows_stop: [async (rig) => ({ uid: await aWorkflow(rig) })],
  ...SENDS,
  ...MOCK_RUNS,
};
