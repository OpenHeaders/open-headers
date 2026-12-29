/**
 * Landing for the sample request collection — writes a plan from
 * `sample-collection.ts` through the ordinary create paths, in the order
 * the pieces need each other: the spec the gRPC request links, the
 * collection, its mock and then its variable — `baseUrl` holds the
 * address the mock was given — each folder before its requests, then the
 * workflow that sends the sign-in request and the live variable that
 * reads the workflow's capture, and last the secret the sign-in sends,
 * where the vault holds none of its name.
 *
 * Where the mock does not land, `baseUrl` stays as the plan writes it.
 *
 * The workflow and the variable land as the workflow editor's Save
 * leaves them: the workflow saved, the variable live from the first
 * run that succeeds. Until then no schedule and no warm pass sends
 * anything — the first call is the user's Run.
 *
 * Every piece is its own write, as collection generation's are. A write
 * that fails is counted and the rest still land; only the collection's
 * own failure ends the press.
 */

import { REQUEST_COLLECTION_ENTITY_TYPE } from '@openheaders/core/sync';
import type { LiveWorkflow, Spec } from '@openheaders/core/types';
import { generateUid, toFolderName } from '@openheaders/core/utils';
import { applyGraphqlRequestCreate } from '@openheaders/ui/shared/sync/graphql-request-write-client';
import { applyGrpcRequestCreate } from '@openheaders/ui/shared/sync/grpc-request-write-client';
import { applyLiveVariableCreate } from '@openheaders/ui/shared/sync/live-variable-write-client';
import {
  applyLiveWorkflowCreate,
  applyLiveWorkflowPublish,
} from '@openheaders/ui/shared/sync/live-workflow-write-client';
import { applyMockAddRoutes } from '@openheaders/ui/shared/sync/mock-write-client';
import { applyMqttRequestCreate } from '@openheaders/ui/shared/sync/mqtt-request-write-client';
import {
  applyRequestCollectionCreate,
  applyRequestCollectionVariablesReplacement,
} from '@openheaders/ui/shared/sync/request-collection-write-client';
import { applyRequestFolderCreate } from '@openheaders/ui/shared/sync/request-folder-write-client';
import { applyRequestCreate } from '@openheaders/ui/shared/sync/request-write-client';
import { applySpecCreate } from '@openheaders/ui/shared/sync/spec-write-client';
import { applyVaultSecretSet } from '@openheaders/ui/shared/sync/vault-write-client';
import { applyWebSocketRequestCreate } from '@openheaders/ui/shared/sync/websocket-request-write-client';
import { createBlankSpecSeed } from './components/specs/spec-scaffold';
import {
  SAMPLE_BASE_URL_VARIABLE,
  type SampleCollectionPlan,
  type SampleRequest,
  sampleMockBaseUrl,
  sampleRequests,
} from './sample-collection';

export interface AddSampleCollectionInput {
  plan: SampleCollectionPlan;
  /** The collection's name, already unique among the workspace's collections. */
  name: string;
  /** Off when the workspace already holds a live variable of the plan's
   *  name — the copy's requests then read that one. */
  withWorkflow: boolean;
  /** Off when the vault already holds a secret of the plan's name — it is left as it is. */
  withApiKey: boolean;
  /** The caller's answer that the person may add it. Only a yes is taken: a caller asks before it writes. */
  mayAdd: true;
  workspaceId: string;
  surfaceId: string;
}

export interface AddedSampleCollection {
  /** The collection's name as it landed. */
  name: string;
  /** Each request that landed, by its key in the plan. */
  requestUids: ReadonlyMap<string, string>;
  /** The request the workflow sends — the one to open first. */
  signIn: { uid: string; name: string } | null;
  workflow: LiveWorkflow | null;
  /** The mock that answers the collection, as it landed. */
  mock: { uid: string; name: string } | null;
  /** The secret the sign-in sends was added to the vault. */
  apiKeyAdded: boolean;
  created: number;
  failed: number;
}

interface WriteOptions {
  workspaceId: string;
  surfaceId: string;
}

/** Create one request under `parentPath`; resolves its uid, or null when the write failed. */
async function createRequest(
  request: SampleRequest,
  parentPath: string,
  spec: Spec | null,
  opts: WriteOptions,
): Promise<string | null> {
  const uid = generateUid();
  const identity = { schemaVersion: 5 as const, uid, path: `${parentPath}/${toFolderName(request.seed.name, uid)}` };
  const write = (() => {
    switch (request.kind) {
      case 'http':
        return applyRequestCreate({ ...identity, ...request.seed }, opts);
      case 'graphql':
        return applyGraphqlRequestCreate({ ...identity, ...request.seed }, opts);
      case 'grpc':
        return applyGrpcRequestCreate(
          { ...identity, ...request.seed, ...(spec !== null ? { specLink: { specUid: spec.uid } } : {}) },
          opts,
        );
      case 'websocket':
        return applyWebSocketRequestCreate({ ...identity, ...request.seed }, opts);
      case 'mqtt':
        return applyMqttRequestCreate({ ...identity, ...request.seed }, opts);
    }
  })();
  return (await write).ok ? uid : null;
}

/** Write a sample collection plan. Resolves null when the collection itself could not be created. */
export async function addSampleCollection(input: AddSampleCollectionInput): Promise<AddedSampleCollection | null> {
  const { plan, name } = input;
  const opts: WriteOptions = { workspaceId: input.workspaceId, surfaceId: input.surfaceId };
  let created = 0;
  let failed = 0;
  const count = (ok: boolean) => {
    if (ok) created++;
    else failed++;
  };

  const specResult = await applySpecCreate({ spec: createBlankSpecSeed(name, plan.specKind) }, opts);
  const spec = specResult.ok ? specResult.spec : null;
  count(specResult.ok);

  const collectionResult = await applyRequestCollectionCreate({ name }, opts);
  if (!collectionResult.ok) return null;
  const collection = collectionResult.collection;
  created++;

  const mockResult = await applyMockAddRoutes({ newMockName: name }, plan.mockRoutes, opts);
  const mock = mockResult.ok ? mockResult.mock : null;
  count(mockResult.ok);
  const variables =
    mock === null
      ? plan.variables
      : plan.variables.map((variable) =>
          variable.name === SAMPLE_BASE_URL_VARIABLE ? { ...variable, value: sampleMockBaseUrl(mock.port) } : variable,
        );
  count((await applyRequestCollectionVariablesReplacement(collection.uid, variables, [], opts)).ok);

  const requestUids = new Map<string, string>();
  const land = async (request: SampleRequest, parentPath: string) => {
    const uid = await createRequest(request, parentPath, spec, opts);
    if (uid !== null) requestUids.set(request.key, uid);
    count(uid !== null);
  };
  for (const node of plan.nodes) {
    if (node.kind !== 'folder') {
      await land(node, collection.path);
      continue;
    }
    const folderUid = generateUid();
    const folder = await applyRequestFolderCreate(
      { folderUid, parent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collection.uid }, name: node.name },
      opts,
    );
    count(folder.ok);
    if (!folder.ok) {
      failed += node.requests.length;
      continue;
    }
    const folderPath = `${collection.path}/${toFolderName(node.name, folderUid)}`;
    for (const request of node.requests) await land(request, folderPath);
  }

  const signInUid = requestUids.get(plan.workflow.requestKey);
  const signInRequest = sampleRequests(plan).find((request) => request.key === plan.workflow.requestKey);
  const signIn =
    signInUid !== undefined && signInRequest !== undefined ? { uid: signInUid, name: signInRequest.seed.name } : null;

  let workflow: LiveWorkflow | null = null;
  if (input.withWorkflow && signIn !== null) {
    const workflowResult = await applyLiveWorkflowCreate(
      {
        workflow: {
          name: plan.workflow.name,
          enabled: true,
          steps: [{ ...plan.workflow.step, requestUid: signIn.uid }],
          refresh: plan.workflow.refresh,
        },
        parentPath: 'live-workflows',
      },
      opts,
    );
    count(workflowResult.ok);
    if (workflowResult.ok) {
      workflow = workflowResult.workflow;
      count((await applyLiveWorkflowPublish(workflow.uid, opts)).ok);
      const variableResult = await applyLiveVariableCreate(
        {
          liveVariable: { ...plan.liveVariable, workflowUid: workflow.uid, enabled: true },
          parentPath: 'live-variables',
        },
        opts,
      );
      count(variableResult.ok);
    }
  }

  let apiKeyAdded = false;
  if (input.withApiKey) {
    const secret = { uid: generateUid(), kind: 'string' as const, ...plan.apiKey };
    apiKeyAdded = (await applyVaultSecretSet({ secret }, opts)).ok;
    count(apiKeyAdded);
  }

  return {
    name,
    requestUids,
    signIn,
    workflow,
    mock: mock === null ? null : { uid: mock.uid, name: mock.name },
    apiKeyAdded,
    created,
    failed,
  };
}
