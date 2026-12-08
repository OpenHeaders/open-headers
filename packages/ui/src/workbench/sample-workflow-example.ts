/**
 * The example a new workflow's start offers (the workflow runs plan,
 * Decisions log, S88): steps over the sample collection's requests that
 * pass a value from one to the next — sign in and keep the token, create
 * a note with it and keep the note's id, read that note back. Where the
 * surface authors session steps a listen opens the note topics ahead of
 * the create, and a wait holds for the event of the note just made.
 *
 * The requests are the sample's own (`sample-collection.ts`): the sign-in,
 * and the two of its folder written for a workflow, which read the steps
 * here by their ids. They are taken from a press that just added the
 * sample, or found in a collection the workspace already holds — by the
 * names the plan gives them, each where the plan puts it. Pure.
 */

import { type DraftCapture, type DraftStep, toDraftCapture } from '@openheaders/core/live';
import type { TreeNode } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { DEFAULT_SESSION_TIMEOUT_MS } from './components/live/step-action';
import {
  SAMPLE_EXAMPLE_REQUEST_KEYS,
  SAMPLE_EXAMPLE_STEPS,
  SAMPLE_LIVE_VARIABLE,
  SAMPLE_NOTE_ID_CAPTURE,
  SAMPLE_WORKFLOW_FOLDER_KEY,
  type SampleCollectionPlan,
  type SampleFolder,
  sampleRequests,
} from './sample-collection';

/** The saved requests the example's steps name. */
export interface ExampleRequestUids {
  signIn: string;
  createNote: string;
  readNote: string;
  /** The topics a listen opens — `null` where the collection holds none. */
  noteTopics: string | null;
}

/** What the surface lets the example hold. */
export interface ExampleOffers {
  /** Listen and Wait are offered: the example opens the note topics and waits for the note's event. */
  sessionAuthoring: boolean;
}

/** The ids of the example's session steps; its calls' are the sample's own. */
const EVENTS_STEP = 'events';
const NOTE_EVENT_STEP = 'noteEvent';
const READ_NOTE_STEP = 'readNote';
/** Where a note's events land, as the sample's MQTT request subscribes. */
const NOTE_EVENTS_FILTER = 'notes/+/events';

/** The example's requests among those a press just added, by their keys in the plan. */
export function exampleRequestsOfAdded(requestUids: ReadonlyMap<string, string>): ExampleRequestUids | null {
  const signIn = requestUids.get(SAMPLE_EXAMPLE_REQUEST_KEYS.signIn);
  const createNote = requestUids.get(SAMPLE_EXAMPLE_REQUEST_KEYS.createNote);
  const readNote = requestUids.get(SAMPLE_EXAMPLE_REQUEST_KEYS.readNote);
  if (signIn === undefined || createNote === undefined || readNote === undefined) return null;
  return { signIn, createNote, readNote, noteTopics: requestUids.get(SAMPLE_EXAMPLE_REQUEST_KEYS.noteTopics) ?? null };
}

/**
 * The example's requests in a collection's tree: the sign-in and the
 * topics at its top, the two written for a workflow in their folder —
 * each by the name the plan gives it. `null` where one of the three calls
 * is not there: a collection renamed inside, or a sample from before the
 * folder.
 */
export function exampleRequestsIn(tree: readonly TreeNode[], plan: SampleCollectionPlan): ExampleRequestUids | null {
  const nameOf = (key: string): string | undefined =>
    sampleRequests(plan).find((request) => request.key === key)?.seed.name;
  const folderName = plan.nodes.find(
    (node): node is SampleFolder => node.kind === 'folder' && node.key === SAMPLE_WORKFLOW_FOLDER_KEY,
  )?.name;
  const folder = tree.find((node) => node.type === 'folder' && node.name === folderName);
  const callIn = (nodes: readonly TreeNode[], key: string): string | undefined =>
    nodes.find((node) => node.type === 'request' && node.name === nameOf(key))?.uid;

  const signIn = callIn(tree, SAMPLE_EXAMPLE_REQUEST_KEYS.signIn);
  const inFolder = folder?.type === 'folder' ? folder.children : [];
  const createNote = callIn(inFolder, SAMPLE_EXAMPLE_REQUEST_KEYS.createNote);
  const readNote = callIn(inFolder, SAMPLE_EXAMPLE_REQUEST_KEYS.readNote);
  if (signIn === undefined || createNote === undefined || readNote === undefined) return null;
  const topicsName = nameOf(SAMPLE_EXAMPLE_REQUEST_KEYS.noteTopics);
  const noteTopics = tree.find((node) => node.type === 'mqtt-request' && node.name === topicsName)?.uid ?? null;
  return { signIn, createNote, readNote, noteTopics };
}

/** The first collection of the workspace that holds the example's requests, in the sidebar's order. */
export function findExampleCollection(
  collections: readonly { name: string; tree: TreeNode[] }[],
  plan: SampleCollectionPlan,
): { name: string; requests: ExampleRequestUids } | null {
  for (const collection of collections) {
    const requests = exampleRequestsIn(collection.tree, plan);
    if (requests !== null) return { name: collection.name, requests };
  }
  return null;
}

/** A capture the example reads in a later step: kept in the run, exposed as no live variable. */
function capture(name: string, path: string): DraftCapture {
  return toDraftCapture({ uid: generateUid(), name, extractor: { kind: 'json-path', path } }, null);
}

/**
 * The example's steps, in run order. Each waits on the step it reads
 * from; the create also waits on the listen, so the topics are open
 * before the note is made. The session steps are left out where they are
 * not offered, or where the collection holds no topics to open.
 */
export function buildExampleSteps(requests: ExampleRequestUids, offers: ExampleOffers): DraftStep[] {
  const { signIn, createNote } = SAMPLE_EXAMPLE_STEPS;
  const topics = offers.sessionAuthoring ? requests.noteTopics : null;
  const noteId = `{{step.${createNote}.${SAMPLE_NOTE_ID_CAPTURE}}}`;

  const signInStep: DraftStep = {
    uid: generateUid(),
    id: signIn,
    requestUid: requests.signIn,
    dependsOn: [],
    captures: [capture(SAMPLE_LIVE_VARIABLE, '$.accessToken')],
    successCriteria: [{ kind: 'status', uid: generateUid(), match: '2xx' }],
  };
  const createNoteStep: DraftStep = {
    uid: generateUid(),
    id: createNote,
    requestUid: requests.createNote,
    dependsOn: topics === null ? [signIn] : [signIn, EVENTS_STEP],
    captures: [capture(SAMPLE_NOTE_ID_CAPTURE, '$.id')],
    successCriteria: [{ kind: 'status', uid: generateUid(), match: '2xx' }],
  };
  const readNoteStep: DraftStep = {
    uid: generateUid(),
    id: READ_NOTE_STEP,
    requestUid: requests.readNote,
    dependsOn: [topics === null ? createNote : NOTE_EVENT_STEP],
    captures: [],
    successCriteria: [{ kind: 'status', uid: generateUid(), match: ['eq', 200] }],
  };
  if (topics === null) return [signInStep, createNoteStep, readNoteStep];

  const eventsStep: DraftStep = {
    uid: generateUid(),
    id: EVENTS_STEP,
    action: 'listen',
    sessionRequestUid: topics,
    timeoutMs: DEFAULT_SESSION_TIMEOUT_MS,
    dependsOn: [],
    captures: [],
  };
  const noteEventStep: DraftStep = {
    uid: generateUid(),
    id: NOTE_EVENT_STEP,
    action: 'expect',
    on: EVENTS_STEP,
    after: createNote,
    address: NOTE_EVENTS_FILTER,
    match: [{ kind: 'equals', uid: generateUid(), extractor: { kind: 'json-path', path: '$.note.id' }, value: noteId }],
    timeoutMs: DEFAULT_SESSION_TIMEOUT_MS,
    dependsOn: [createNote],
    captures: [capture('change', '$.change')],
  };
  return [signInStep, eventsStep, createNoteStep, noteEventStep, readNoteStep];
}
