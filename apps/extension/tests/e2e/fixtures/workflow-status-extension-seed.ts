/**
 * Seed builder for the workflow-status-extension spec — run under tsx (the
 * core schemas are TS source the Playwright loader can't resolve), prints
 * a JSON map of `chrome.storage` values to stdout.
 *
 * Every entity is built as a literal and then validated by the REAL core
 * valibot schema, so a schema change fails this script loudly instead of
 * seeding a shape the extension would silently reject.
 *
 * One collection over the spec's own rig — a token that always answers —
 * one workflow of that one call on the shortest interval a schedule
 * takes, and the live variable its capture feeds: the schedule's gate
 * takes no workflow nothing reads.
 *
 * The rig's origin rides OH_E2E_RIG_ORIGIN, the workspace id
 * OH_E2E_WORKSPACE_ID.
 */

import { CollectionSchema, LiveVariableSchema, LiveWorkflowSchema, RequestSchema } from '@openheaders/core/schemas';
import type { Collection, LiveVariable, LiveWorkflow, Request } from '@openheaders/core/types';
import { toFolderName } from '@openheaders/core/utils';
import * as v from 'valibot';

const rigOrigin = process.env.OH_E2E_RIG_ORIGIN;
if (!rigOrigin) throw new Error('OH_E2E_RIG_ORIGIN is required');
const workspaceId = process.env.OH_E2E_WORKSPACE_ID;
if (!workspaceId) throw new Error('OH_E2E_WORKSPACE_ID is required');

const COLLECTION_UID = 'e2ewzcol';
const REQUEST_UID = 'e2ewztok';
const WORKFLOW_UID = 'e2ewzwf1';

const collection: Collection = v.parse(CollectionSchema, {
  schemaVersion: 5,
  uid: COLLECTION_UID,
  path: `requests/${toFolderName('Sign-in', COLLECTION_UID)}`,
  name: 'Sign-in',
  variables: [],
});

const request: Request = v.parse(RequestSchema, {
  schemaVersion: 5,
  uid: REQUEST_UID,
  path: `${collection.path}/${toFolderName('Token', REQUEST_UID)}`,
  name: 'Token',
  method: 'GET',
  url: `${rigOrigin}/token`,
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none', content: '' },
});

const workflow: LiveWorkflow = v.parse(LiveWorkflowSchema, {
  schemaVersion: 5,
  uid: WORKFLOW_UID,
  path: `live-workflows/${toFolderName('Token', WORKFLOW_UID)}`,
  name: 'Token',
  steps: [
    {
      uid: 'e2ewzst1',
      id: 'token',
      requestUid: REQUEST_UID,
      captures: [{ uid: 'e2ewzcap', name: 'token', extractor: { kind: 'json-path', path: '$.token' } }],
    },
  ],
  refresh: { kind: 'interval', seconds: 30 },
  enabled: true,
  published: true,
});

const liveVariable: LiveVariable = v.parse(LiveVariableSchema, {
  schemaVersion: 5,
  uid: 'e2ewzlv1',
  path: 'live-variables/token-e2ewzlv1',
  name: 'token',
  workflowUid: WORKFLOW_UID,
  stepId: 'token',
  captureName: 'token',
  enabled: true,
  published: true,
});

const values: Record<string, unknown> = {
  [`oh.ws.${workspaceId}.requestCollections`]: [collection],
  [`oh.ws.${workspaceId}.requests`]: [request],
  [`oh.ws.${workspaceId}.liveWorkflows`]: [workflow],
  [`oh.ws.${workspaceId}.liveVariables`]: [liveVariable],
};

process.stdout.write(JSON.stringify(values));
