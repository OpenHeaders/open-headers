/**
 * The two landings of an import, each by its own road: what the page's
 * own write clients make of a paste or another tool's file, and what the
 * host emits for a workspace file — its batches put to the engine's
 * gate, as the workspace's server judges them.
 */

import { withDefaultAuthConfig } from '@openheaders/core/auth-inheritance';
import { hostBridge } from '@openheaders/core/bridge';
import { REQUEST_COLLECTION_ENTITY_TYPE } from '@openheaders/core/sync';
import {
  type EmissionBatch,
  synthesizeImportEmission,
} from '@openheaders/core/sync-builders/mutations/workspace-import-emission';
import type {
  Collection,
  ConcreteAuthConfig,
  Environment,
  LiveVariable,
  LiveWorkflow,
  Mock,
  Request,
  Rule,
  Spec,
  Template,
  TrustedRoot,
  Variable,
} from '@openheaders/core/types';
import {
  buildEmptyGraphqlRequest,
  buildEmptyLiveWorkflow,
  buildEmptyRequest,
  buildEmptyRule,
  generateUid,
  toFolderName,
} from '@openheaders/core/utils';
import type { ImportPlan, PlanEntry } from '@openheaders/core/workspace-export';
import { acquireResidentWorkspaceService, releaseWorkspaceService } from '@openheaders/oracle/sync/service';
import { getRequestCollectionSyncMirrorForWorkspace } from '@openheaders/ui/context/mirrors/request-collection-sync-mirror';
import { applyCollectionCreate } from '@openheaders/ui/shared/sync/collection-write-client';
import { applyEnvironmentCreate } from '@openheaders/ui/shared/sync/env-write-client';
import { applyGraphqlRequestCreate } from '@openheaders/ui/shared/sync/graphql-request-write-client';
import { applyLiveWorkflowCreate } from '@openheaders/ui/shared/sync/live-workflow-write-client';
import { applyMockCreate } from '@openheaders/ui/shared/sync/mock-write-client';
import {
  applyRequestCollectionCreate,
  applyRequestCollectionSetAuthPool,
  applyRequestCollectionSetScripts,
  applyRequestCollectionSetSpecLink,
  applyRequestCollectionVariablesReplacement,
} from '@openheaders/ui/shared/sync/request-collection-write-client';
import {
  applyRequestFolderCreate,
  applyRequestFolderSetAuthPool,
  applyRequestFolderSetScripts,
} from '@openheaders/ui/shared/sync/request-folder-write-client';
import { applyRequestCreate } from '@openheaders/ui/shared/sync/request-write-client';
import { applyRuleCreate } from '@openheaders/ui/shared/sync/rule-write-client';
import { applySpecCreate } from '@openheaders/ui/shared/sync/spec-write-client';
import { applyTemplateCollectionCreate } from '@openheaders/ui/shared/sync/template-collection-write-client';
import { applyTemplateCreate } from '@openheaders/ui/shared/sync/template-write-client';
import { applyTrustedRootAdd } from '@openheaders/ui/shared/sync/trusted-roots-write-client';
import { createBlankSpecSeed, createImportedSpecSeed } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import type { PageOverEngine } from '../page-over-engine';
import { aLiveVariableOf } from './lists';
import { landed, type ProofSlice, type WriteOptions } from './proof';

const SAVED_AT = '2026-12-05T10:00:00.000Z';
const WORKFLOWS_PATH = 'live-workflows';

const A_VARIABLE: Variable = {
  uid: generateUid(),
  name: 'baseUrl',
  type: 'default',
  value: 'https://api.openheaders.io',
};
const AN_AUTH: ConcreteAuthConfig = { type: 'bearer', token: '{{token}}' };
const A_SCRIPT = { path: 'preRequestScript' as const, value: "oh.variables.set('at', Date.now());" };
const AN_OPENAPI_DOCUMENT = 'openapi: 3.1.0\ninfo:\n  title: Petstore\n  version: 1.0.0\npaths: {}\n';
const A_RULES_FILE = 'extends: [[oas, recommended]]\n';
const A_ROOT_PEM = '-----BEGIN CERTIFICATE-----\nROOT\n-----END CERTIFICATE-----\n';

interface Placed {
  uid: string;
  path: string;
  name: string;
}

function placedUnder(parentPath: string, name: string): Placed {
  const uid = generateUid();
  return { uid, path: `${parentPath}/${toFolderName(name, uid)}`, name };
}

/** Everything a paste or another tool's file can make, by the clients the import windows call. */
async function landASource(opts: WriteOptions): Promise<void> {
  const collection = landed(await applyRequestCollectionCreate({ name: 'Imported' }, opts)).collection;
  const folderUid = generateUid();
  landed(
    await applyRequestFolderCreate(
      { folderUid, parent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collection.uid }, name: 'A folder' },
      opts,
    ),
  );
  landed(await applyRequestCollectionSetScripts({ collectionUid: collection.uid, updates: [A_SCRIPT] }, opts));
  landed(await applyRequestFolderSetScripts({ folderUid, updates: [A_SCRIPT] }, opts));
  landed(
    await applyRequestCollectionSetAuthPool(
      { collectionUid: collection.uid, ...withDefaultAuthConfig(collection, AN_AUTH, generateUid) },
      opts,
    ),
  );
  landed(await applyRequestFolderSetAuthPool({ folderUid, ...withDefaultAuthConfig({}, AN_AUTH, generateUid) }, opts));
  landed(await applyRequestCollectionVariablesReplacement(collection.uid, [A_VARIABLE], [], opts));
  landed(await applyRequestCreate(buildEmptyRequest(placedUnder(collection.path, 'A request')), opts));
  landed(await applyGraphqlRequestCreate(buildEmptyGraphqlRequest(placedUnder(collection.path, 'A query')), opts));
  const spec = landed(
    await applySpecCreate({ spec: createImportedSpecSeed('Petstore', AN_OPENAPI_DOCUMENT, 'openapi-3.1') }, opts),
  ).spec;
  landed(
    await applyRequestCollectionSetSpecLink(
      { collectionUid: collection.uid, specLink: { specUid: spec.uid, sourceHash: 'the-imported-text' } },
      opts,
    ),
  );
  landed(await applyEnvironmentCreate({ name: 'Staging', variables: [A_VARIABLE] }, opts));
  const presets = landed(await applyCollectionCreate({ name: 'Imported header presets' }, opts)).collection;
  landed(await applyRuleCreate({ rule: buildEmptyRule('header', 'A preset'), parentPath: presets.path }, opts));
}

/** One thing of every kind a workspace file carries, as the workspace holds it. */
interface Held {
  ruleCollection: Collection;
  rule: Rule;
  requestCollection: Collection;
  request: Request;
  templateCollection: Collection;
  template: Template;
  environment: Environment;
  workflow: LiveWorkflow;
  liveVariable: LiveVariable;
  spec: Spec;
  mock: Mock;
  root: TrustedRoot;
}

async function oneOfEveryKind(opts: WriteOptions): Promise<Held> {
  const ruleCollection = landed(await applyCollectionCreate({ name: 'Rules' }, opts)).collection;
  const rule = landed(
    await applyRuleCreate({ rule: buildEmptyRule('header', 'A rule'), parentPath: ruleCollection.path }, opts),
  ).rule;
  const requestCollection = landed(await applyRequestCollectionCreate({ name: 'Requests' }, opts)).collection;
  const request = buildEmptyRequest(placedUnder(requestCollection.path, 'A request'));
  landed(await applyRequestCreate(request, opts));
  const templateCollection = landed(await applyTemplateCollectionCreate({ name: 'Templates' }, opts)).collection;
  const template: Template = {
    schemaVersion: 5,
    ...placedUnder(templateCollection.path, 'A template'),
    ruleType: 'header',
    icon: '',
    description: '',
    includes: { conditions: true, formValues: true },
    conditions: [],
    formValues: {},
    createdAt: SAVED_AT,
    updatedAt: SAVED_AT,
  };
  landed(await applyTemplateCreate(template, opts));
  const environment = landed(await applyEnvironmentCreate({ name: 'Staging' }, opts)).environment;
  const seed = buildEmptyLiveWorkflow('A workflow');
  const workflow = landed(
    await applyLiveWorkflowCreate(
      {
        workflow: { ...seed, steps: seed.steps.map((step) => ({ ...step, requestUid: request.uid })) },
        parentPath: WORKFLOWS_PATH,
      },
      opts,
    ),
  ).workflow;
  const liveVariable = landed(await aLiveVariableOf(workflow.uid, opts)).liveVariable;
  const spec = landed(await applySpecCreate({ spec: createBlankSpecSeed('A spec') }, opts)).spec;
  const mock = landed(await applyMockCreate({ name: 'A mock' }, opts)).mock;
  const root = landed(await applyTrustedRootAdd({ name: 'Team Root', certPem: A_ROOT_PEM }, opts)).root;
  return {
    ruleCollection,
    rule,
    requestCollection,
    request,
    templateCollection,
    template,
    environment,
    workflow,
    liveVariable,
    spec,
    mock,
    root,
  };
}

/** The same thing as a file brings it into a workspace that holds none like it: under a uid of its own. */
function broughtIn<T extends { uid: string; path: string; name: string }>(thing: T, parentPath?: string): PlanEntry<T> {
  const under = parentPath ?? thing.path.slice(0, thing.path.lastIndexOf('/'));
  return { action: 'create', entity: { ...thing, ...placedUnder(under, thing.name) } };
}

/** The batches the host emits for a workspace file that brings one new thing of every kind. */
function emissionOfAWorkspaceFile(held: Held, page: PageOverEngine): EmissionBatch[] {
  const ruleCollection = broughtIn(held.ruleCollection);
  const requestCollection = broughtIn(held.requestCollection);
  const templateCollection = broughtIn(held.templateCollection);
  const workflow = broughtIn(held.workflow);
  const plan: ImportPlan = {
    collections: [ruleCollection, requestCollection, templateCollection],
    folders: [],
    rules: [broughtIn(held.rule, ruleCollection.entity.path)],
    requests: [broughtIn(held.request, requestCollection.entity.path)],
    templates: [broughtIn(held.template, templateCollection.entity.path)],
    environments: [{ action: 'create', entity: { ...held.environment, uid: generateUid(), name: 'Production' } }],
    liveWorkflows: [workflow],
    liveVariables: [broughtIn({ ...held.liveVariable, name: 'session', workflowUid: workflow.entity.uid })],
    specs: [broughtIn(held.spec)],
    mocks: [broughtIn(held.mock)],
    workspaceVars: { action: 'replace', variables: [A_VARIABLE] },
    vault: { action: 'skip', secrets: [] },
    trustedRoots: {
      action: 'replace',
      roots: [held.root, { ...held.root, uid: generateUid(), name: 'Imported Root' }],
    },
    specRules: { action: 'replace', text: A_RULES_FILE },
    uidRemap: {},
  };
  const service = acquireResidentWorkspaceService(page.workspaceId);
  if (service === null) throw new Error('no engine holds the workspace');
  try {
    return synthesizeImportEmission(
      {
        plan,
        ruleCollections: [ruleCollection],
        requestCollections: [requestCollection],
        templateCollections: [templateCollection],
        ruleFolders: [],
        requestFolders: [],
        templateFolders: [],
      },
      {
        rules: [held.rule],
        requests: [held.request],
        templates: [held.template],
        environments: [held.environment],
        liveWorkflows: [held.workflow],
        liveVariables: [held.liveVariable],
        specs: [held.spec],
        mocks: [held.mock],
        ruleCollections: [held.ruleCollection],
        requestCollections: [held.requestCollection],
        templateCollections: [held.templateCollection],
        ruleFolders: [],
        requestFolders: [],
        templateFolders: [],
        trustedRoots: { schemaVersion: 5, roots: [held.root] },
      },
      {
        nextCtx: () => service.context.next({ surfaceId: 'sw' }),
        liveSetEntries: (entityType, id, setPath) =>
          service.oracle
            .liveOrderedSetItems(entityType, id, setPath)
            .map((entry) => ({ itemId: entry.itemId, orderKey: entry.key, item: entry.item })),
      },
    );
  } finally {
    releaseWorkspaceService(page.workspaceId);
  }
}

export const IMPORT_PROOFS = {
  'import.source': async (page) => {
    await getRequestCollectionSyncMirrorForWorkspace(page.workspaceId).hydrated;
    return () => landASource(page.writeOptions());
  },
  'import.workspace-file': async (page) => {
    const held = await oneOfEveryKind(page.writeOptions());
    return async () => {
      for (const { batch } of emissionOfAWorkspaceFile(held, page)) {
        await hostBridge.call('oh.sync.apply', { batch });
      }
    };
  },
} satisfies ProofSlice;
