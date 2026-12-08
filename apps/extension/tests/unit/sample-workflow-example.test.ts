/**
 * The example a new workflow's start offers — steps over the sample
 * collection that pass a value from one to the next.
 *
 * The steps are a workflow the model accepts, with and without the
 * session steps; every step the sample's requests read is one of the
 * example's, captured before the request is sent; no capture is exposed
 * as a live variable; and the requests are found in a collection as the
 * sample's press lands it — by name, each where the plan puts it — or
 * taken from the press itself.
 */

import {
  isCallStep,
  isExpectStep,
  isKnownStep,
  isListenStep,
  stripDraftSteps,
  validateSessionSteps,
  validateStepReferences,
  validateWorkflowShape,
} from '@openheaders/core/live';
import { LiveWorkflowSchema } from '@openheaders/core/schemas';
import type { LiveWorkflow, TreeNode } from '@openheaders/core/types';
import { getTranslator } from '@openheaders/i18n';
import {
  buildSampleCollectionPlan,
  SAMPLE_EXAMPLE_REQUEST_KEYS,
  type SampleRequest,
  sampleRequests,
} from '@openheaders/ui/workbench/sample-collection';
import {
  buildExampleSteps,
  type ExampleRequestUids,
  exampleRequestsIn,
  exampleRequestsOfAdded,
  findExampleCollection,
} from '@openheaders/ui/workbench/sample-workflow-example';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

const plan = buildSampleCollectionPlan(getTranslator('en'));
const KEYS = SAMPLE_EXAMPLE_REQUEST_KEYS;
/** A uid for each request of the plan: its place in the plan, so every one is its own. */
const UID_OF = new Map(
  sampleRequests(plan).map((request, index) => [request.key, `smplrq${String(index).padStart(2, '0')}`]),
);
const uidOf = (key: string): string => UID_OF.get(key) ?? '';
const REQUESTS: ExampleRequestUids = {
  signIn: uidOf(KEYS.signIn),
  createNote: uidOf(KEYS.createNote),
  readNote: uidOf(KEYS.readNote),
  noteTopics: uidOf(KEYS.noteTopics),
};

const NODE_TYPE = {
  http: 'request',
  graphql: 'graphql-request',
  grpc: 'grpc-request',
  websocket: 'websocket-request',
  mqtt: 'mqtt-request',
} as const;

function leaf(request: SampleRequest): TreeNode {
  const base = { uid: uidOf(request.key), name: request.seed.name, path: `requests/notes-sample/${request.key}` };
  if (request.kind === 'http') return { ...base, type: 'request', method: request.seed.method };
  if (request.kind === 'websocket') return { ...base, type: 'websocket-request', flavor: request.seed.flavor };
  return { ...base, type: NODE_TYPE[request.kind] };
}

/** The sample's tree as its press lands it. */
function sampleTree(): TreeNode[] {
  return plan.nodes.map(
    (node): TreeNode =>
      node.kind === 'folder'
        ? {
            type: 'folder',
            uid: `smplfd${node.key.slice(0, 2)}`,
            name: node.name,
            path: `requests/notes-sample/${node.key}`,
            children: node.requests.map(leaf),
          }
        : leaf(node),
  );
}

function workflowOf(sessionAuthoring: boolean, requests: ExampleRequestUids = REQUESTS): LiveWorkflow {
  return {
    schemaVersion: 5,
    uid: 'smplexmp',
    path: 'live-workflows/example-smplexmp',
    name: plan.exampleName,
    enabled: true,
    refresh: { kind: 'manual' },
    steps: stripDraftSteps(buildExampleSteps(requests, { sessionAuthoring })),
  };
}

/** Every text of a sample request, as the validator scans a request's templates. */
function requestInfo(requestUid: string) {
  const request = sampleRequests(plan).find((each) => uidOf(each.key) === requestUid);
  return request === undefined ? null : { templates: [JSON.stringify(request.seed)], incompleteReason: null };
}

describe('the example’s steps', () => {
  it.each([
    ['calls alone', false, ['signIn', 'createNote', 'readNote']],
    ['with a listen and a wait', true, ['signIn', 'events', 'createNote', 'noteEvent', 'readNote']],
  ] as const)('are a workflow the model accepts — %s', (_name, sessionAuthoring, ids) => {
    const workflow = workflowOf(sessionAuthoring);

    expect(workflow.steps.map((step) => step.id)).toEqual(ids);
    expect(v.safeParse(LiveWorkflowSchema, workflow).issues ?? []).toEqual([]);
    expect(validateWorkflowShape(workflow)).toEqual([]);
    expect(validateSessionSteps(workflow)).toEqual([]);
    expect(validateStepReferences(workflow, requestInfo)).toEqual([]);
  });

  it('send the sample’s own requests: the sign-in, then the two written for a workflow', () => {
    const calls = workflowOf(false).steps.filter(isCallStep);

    expect(calls.map((step) => step.requestUid)).toEqual([REQUESTS.signIn, REQUESTS.createNote, REQUESTS.readNote]);
  });

  it('capture what the next request reads: the token of the sign-in, the id of the note made', () => {
    const [signIn, createNote, readNote] = workflowOf(false).steps.filter(isCallStep);

    expect(signIn.captures.map((capture) => capture.name)).toEqual(['accessToken']);
    expect(createNote.captures.map((capture) => capture.name)).toEqual(['noteId']);
    expect(createNote.dependsOn).toEqual(['signIn']);
    expect(readNote.dependsOn).toEqual(['createNote']);
  });

  it('open the note topics ahead of the create, and wait for the event of the note just made', () => {
    const workflow = workflowOf(true);
    const listen = workflow.steps.find(isListenStep);
    const wait = workflow.steps.find(isExpectStep);
    const create = workflow.steps.find((step) => step.id === 'createNote');

    expect(listen?.sessionRequestUid).toBe(REQUESTS.noteTopics);
    expect(create !== undefined && isCallStep(create) && create.dependsOn).toEqual(['signIn', 'events']);
    expect(wait?.on).toBe('events');
    expect(wait?.after).toBe('createNote');
    expect(wait?.address).toBe('notes/+/events');
    expect(wait?.match).toMatchObject([{ kind: 'equals', value: '{{step.createNote.noteId}}' }]);
  });

  it('leave the session steps out where the collection holds no topics to open', () => {
    const workflow = workflowOf(true, { ...REQUESTS, noteTopics: null });

    expect(workflow.steps.map((step) => step.id)).toEqual(['signIn', 'createNote', 'readNote']);
  });

  it('expose no capture as a live variable: the sample’s own workflow fills that name', () => {
    const steps = buildExampleSteps(REQUESTS, { sessionAuthoring: true });

    expect(
      steps.flatMap((step) => (isKnownStep(step) ? step.captures : [])).filter((capture) => capture.exposed),
    ).toEqual([]);
  });
});

describe('the example’s requests', () => {
  it('are found in a collection as the sample’s press lands it', () => {
    expect(exampleRequestsIn(sampleTree(), plan)).toEqual(REQUESTS);
  });

  it('are not found where one of the three calls is gone or renamed — a sample from before the folder', () => {
    const withoutFolder = sampleTree().filter((node) => node.name !== 'Notes in a workflow');
    const renamed = sampleTree().map((node) => (node.uid === REQUESTS.signIn ? { ...node, name: 'Log in' } : node));

    expect(exampleRequestsIn(withoutFolder, plan)).toBeNull();
    expect(exampleRequestsIn(renamed, plan)).toBeNull();
    expect(exampleRequestsIn([], plan)).toBeNull();
  });

  it('are found without the topics where the collection holds none', () => {
    const noTopics = sampleTree().filter((node) => node.type !== 'mqtt-request');

    expect(exampleRequestsIn(noTopics, plan)).toEqual({ ...REQUESTS, noteTopics: null });
  });

  it('come from the first collection that holds them, in the sidebar’s order', () => {
    const collections = [
      { name: 'Devices', tree: [] },
      { name: 'Notes sample', tree: sampleTree() },
      { name: 'Notes sample (2)', tree: sampleTree() },
    ];

    expect(findExampleCollection(collections, plan)).toEqual({ name: 'Notes sample', requests: REQUESTS });
    expect(findExampleCollection(collections.slice(0, 1), plan)).toBeNull();
  });

  it('are taken from a press that just added the sample, by their keys in the plan', () => {
    expect(exampleRequestsOfAdded(UID_OF)).toEqual(REQUESTS);
    expect(exampleRequestsOfAdded(new Map([[KEYS.signIn, REQUESTS.signIn]]))).toBeNull();
  });
});
