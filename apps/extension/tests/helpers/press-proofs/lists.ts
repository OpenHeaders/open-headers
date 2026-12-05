/**
 * The presses of the sidebar's flat lists — API specs, mocks,
 * environments, workflows and live variables — each through the write
 * client its control calls.
 */

import {
  buildEmptyLiveVariable,
  buildEmptyLiveWorkflow,
  buildEmptyRequest,
  generateUid,
  type LiveWorkflowSeed,
  toFolderName,
} from '@openheaders/core/utils';
import {
  applyEnvironmentCreate,
  applyEnvironmentDelete,
  applyRenameEnvironment,
} from '@openheaders/ui/shared/sync/env-write-client';
import {
  applyLiveVariableCreate,
  applyLiveVariableDelete,
  applyLiveVariableUpdate,
} from '@openheaders/ui/shared/sync/live-variable-write-client';
import {
  applyLiveWorkflowCreate,
  applyLiveWorkflowDelete,
  applyLiveWorkflowUpdate,
} from '@openheaders/ui/shared/sync/live-workflow-write-client';
import {
  applyMockCreate,
  applyMockDelete,
  applyMockDuplicate,
  applyMockUpdate,
} from '@openheaders/ui/shared/sync/mock-write-client';
import { applyRequestCollectionCreate } from '@openheaders/ui/shared/sync/request-collection-write-client';
import { applyRequestCreate } from '@openheaders/ui/shared/sync/request-write-client';
import { applySpecRulesRemove, applySpecRulesSet } from '@openheaders/ui/shared/sync/spec-rules-write-client';
import {
  applySpecCreate,
  applySpecDelete,
  applySpecRemoveFile,
  applySpecSetFile,
  applySpecUpdate,
} from '@openheaders/ui/shared/sync/spec-write-client';
import {
  createBlankSpecSeed,
  createImportedGraphqlSpecSeed,
  createImportedProtoSpecSeed,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { landed, type OtherRoad, type ProofSlice, type WriteOptions } from './proof';

const WORKFLOWS_PATH = 'live-workflows';
const LIVE_VARIABLES_PATH = 'live-variables';

async function aSpec(opts: WriteOptions) {
  return landed(await applySpecCreate({ spec: createBlankSpecSeed('A spec') }, opts)).spec;
}

/** A spec with a second file beside its root; resolves the spec and that file. */
async function aSpecOfTwoFiles(opts: WriteOptions) {
  const spec = await aSpec(opts);
  const file = { uid: generateUid(), fileName: 'schemas.yaml', content: '' };
  landed(await applySpecSetFile(spec.uid, file, opts));
  return { spec, file };
}

async function aMock(opts: WriteOptions) {
  return landed(await applyMockCreate({ name: 'A mock' }, opts)).mock;
}

export async function anEnvironment(opts: WriteOptions) {
  return landed(await applyEnvironmentCreate({ name: 'Staging' }, opts)).environment;
}

/** A workflow as its editor saves it: its one step sends a request the workspace holds. */
async function aWorkflowSeed(opts: WriteOptions): Promise<LiveWorkflowSeed> {
  const collection = landed(await applyRequestCollectionCreate({ name: 'Requests' }, opts)).collection;
  const uid = generateUid();
  const name = 'Sign in';
  landed(
    await applyRequestCreate(
      buildEmptyRequest({ uid, path: `${collection.path}/${toFolderName(name, uid)}`, name }),
      opts,
    ),
  );
  const seed = buildEmptyLiveWorkflow('A workflow');
  return { ...seed, steps: seed.steps.map((step) => ({ ...step, requestUid: uid })) };
}

export async function aWorkflow(opts: WriteOptions) {
  const workflow = await aWorkflowSeed(opts);
  return landed(await applyLiveWorkflowCreate({ workflow, parentPath: WORKFLOWS_PATH }, opts)).workflow;
}

/** A live variable named `token`, bound to a capture of `workflowUid`'s step. */
export function aLiveVariableOf(workflowUid: string, opts: WriteOptions) {
  return applyLiveVariableCreate(
    {
      liveVariable: buildEmptyLiveVariable({ name: 'token', workflowUid, stepId: 'step1', captureName: 'token' }),
      parentPath: LIVE_VARIABLES_PATH,
    },
    opts,
  );
}

export const LIST_PROOFS = {
  'spec.create': async (page) => () => applySpecCreate({ spec: createBlankSpecSeed('A spec') }, page.writeOptions()),
  'spec.rename': async (page) => {
    const spec = await aSpec(page.writeOptions());
    return () => applySpecUpdate(spec.uid, { name: 'Renamed' }, page.writeOptions());
  },
  'spec.delete': async (page) => {
    const spec = await aSpec(page.writeOptions());
    return () => applySpecDelete(spec.uid, page.writeOptions());
  },
  'spec-file.rename': async (page) => {
    const { spec, file } = await aSpecOfTwoFiles(page.writeOptions());
    return () => applySpecSetFile(spec.uid, { ...file, fileName: 'renamed.yaml' }, page.writeOptions());
  },
  'spec-file.make-root': async (page) => {
    const { spec, file } = await aSpecOfTwoFiles(page.writeOptions());
    return () => applySpecUpdate(spec.uid, { rootFileUid: file.uid }, page.writeOptions());
  },
  'spec-file.delete': async (page) => {
    const { spec, file } = await aSpecOfTwoFiles(page.writeOptions());
    return () => applySpecRemoveFile(spec.uid, file.uid, page.writeOptions());
  },
  'spec-rules.delete': async (page) => {
    landed(await applySpecRulesSet({ text: 'extends: [[oas, recommended]]\n' }, page.writeOptions()));
    return () => applySpecRulesRemove(page.writeOptions());
  },

  'mock.create': async (page) => () => applyMockCreate({ name: 'A mock' }, page.writeOptions()),
  'mock.rename': async (page) => {
    const mock = await aMock(page.writeOptions());
    return () => applyMockUpdate(mock.uid, { name: 'Renamed' }, page.writeOptions());
  },
  'mock.duplicate': async (page) => {
    const mock = await aMock(page.writeOptions());
    return () => applyMockDuplicate(mock.uid, page.writeOptions());
  },
  'mock.delete': async (page) => {
    const mock = await aMock(page.writeOptions());
    return () => applyMockDelete(mock.uid, page.writeOptions());
  },

  'environment.create': async (page) => () => applyEnvironmentCreate({ name: 'Staging' }, page.writeOptions()),
  'environment.rename': async (page) => {
    const environment = await anEnvironment(page.writeOptions());
    return () => applyRenameEnvironment({ envId: environment.uid, name: 'Renamed' }, page.writeOptions());
  },
  'environment.delete': async (page) => {
    const environment = await anEnvironment(page.writeOptions());
    return () => applyEnvironmentDelete({ envId: environment.uid }, page.writeOptions());
  },

  'workflow.create': async (page) => {
    const workflow = await aWorkflowSeed(page.writeOptions());
    return () => applyLiveWorkflowCreate({ workflow, parentPath: WORKFLOWS_PATH }, page.writeOptions());
  },
  'workflow.rename': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    return () => applyLiveWorkflowUpdate(workflow.uid, { name: 'Renamed' }, page.writeOptions());
  },
  'workflow.delete': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    return () => applyLiveWorkflowDelete(workflow.uid, page.writeOptions());
  },
  'live-variable.create': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    return () => aLiveVariableOf(workflow.uid, page.writeOptions());
  },
  'live-variable.rename': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    const variable = landed(await aLiveVariableOf(workflow.uid, page.writeOptions())).liveVariable;
    return () => applyLiveVariableUpdate(variable.uid, { name: 'renamed' }, page.writeOptions());
  },
  'live-variable.delete': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    const variable = landed(await aLiveVariableOf(workflow.uid, page.writeOptions())).liveVariable;
    return () => applyLiveVariableDelete(variable.uid, page.writeOptions());
  },
} satisfies ProofSlice;

/** A spec is also made from a file a request's tab imports — the same press, by another seed. */
export const SPEC_IMPORT_ROADS: readonly OtherRoad[] = [
  {
    road: 'a .proto file imported from a gRPC request',
    press: 'spec.create',
    proof: async (page) => () =>
      applySpecCreate(
        { spec: createImportedProtoSpecSeed('greeter', 'greeter.proto', 'syntax = "proto3";\n') },
        page.writeOptions(),
      ),
  },
  {
    road: 'a schema file imported from a GraphQL request',
    press: 'spec.create',
    proof: async (page) => () =>
      applySpecCreate(
        { spec: createImportedGraphqlSpecSeed('shop', 'shop.graphql', 'type Query {\n  ok: Boolean\n}\n') },
        page.writeOptions(),
      ),
  },
];
