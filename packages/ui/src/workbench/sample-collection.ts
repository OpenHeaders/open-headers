/**
 * The sample request collection — starting content for API Requests,
 * added on one press.
 *
 * A plan of the kind the spec generation plans return, with no spec to
 * read: a collection with one variable, three folders, a request of
 * every kind, the workflow that signs in and the live variable it fills.
 * The call site writes it through the ordinary create paths, so
 * everything it makes is ordinary data.
 *
 * The third folder holds two requests written for a workflow: each reads
 * what the steps before it captured — the token of the run's own sign-in,
 * the id of the note it made — so the example workflow chains for real
 * (`sample-workflow-example.ts`). Sent by themselves they resolve nothing.
 *
 * Every body and message is on one sample subject — notes, the subject
 * of the spec starters and the rule templates. No request names a host:
 * each reads the collection variable `baseUrl`, a host and a port, and
 * writes its own scheme, because one address cannot be an HTTP URL, a
 * WebSocket URL and a gRPC target at once. A value that is a secret is a
 * reference, under the names the rule templates use.
 *
 * A mock comes with it (`sample-mock.ts`), and the landing writes the
 * mock's address on this computer as `baseUrl`: started, it answers the
 * HTTP requests and the first GraphQL query. The other kinds dial the
 * same address and are answered by a server of the user's own, once
 * `baseUrl` names it. The secret the sign-in sends is added with a
 * sample value where the vault holds none of its name, so the request
 * leaves on the first press.
 *
 * Names a user reads come through `t`; bodies, messages and identifiers
 * are data and stay as written.
 */

import type {
  CallWorkflowStep,
  GraphqlRequestSeed,
  GrpcMethodRef,
  GrpcRequestSeed,
  MockRoute,
  MqttRequestSeed,
  RefreshPolicy,
  RequestSeed,
  Variable,
  WebSocketRequestSeed,
} from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { SpecCreateKind } from './components/specs/spec-scaffold';
import { buildSampleMockRoutes } from './sample-mock';

/** The one value a user changes: the host and port every request dials. */
export const SAMPLE_BASE_URL_VARIABLE = 'baseUrl';
/** The live variable the workflow fills — the name the rule template
 *  "Bearer token kept fresh by a workflow" reads. */
export const SAMPLE_LIVE_VARIABLE = 'accessToken';
/** The vault secret the sign-in sends, under the name the rule templates use. */
export const SAMPLE_API_KEY_SECRET = 'API_KEY';

/** The host and port the sample's mock answers on, as `baseUrl` holds them. */
export function sampleMockBaseUrl(port: number): string {
  return `localhost:${port}`;
}

export type SampleRequest =
  | { kind: 'http'; key: string; seed: RequestSeed }
  | { kind: 'graphql'; key: string; seed: GraphqlRequestSeed }
  /** `specLink` is bound at the landing, to the spec the press creates. */
  | { kind: 'grpc'; key: string; seed: Omit<GrpcRequestSeed, 'specLink'> & { method: GrpcMethodRef } }
  | { kind: 'websocket'; key: string; seed: WebSocketRequestSeed }
  | { kind: 'mqtt'; key: string; seed: MqttRequestSeed };

export interface SampleFolder {
  kind: 'folder';
  key: string;
  name: string;
  requests: SampleRequest[];
}

export type SampleNode = SampleFolder | SampleRequest;

export interface SampleCollectionPlan {
  name: string;
  /** `baseUrl` holds the address of a server of the user's own; the landing writes the mock's over it. */
  variables: Variable[];
  /** The routes of the mock that comes with the collection, named like it. */
  mockRoutes: MockRoute[];
  /** The secret the sign-in sends, added where the vault holds none of its name. */
  apiKey: { name: string; value: string };
  /** The starter the gRPC request reads its method from. */
  specKind: SpecCreateKind;
  /** The collection's children, in the order they land. */
  nodes: SampleNode[];
  workflow: {
    name: string;
    /** `key` of the request the step sends. */
    requestKey: string;
    step: Omit<CallWorkflowStep, 'requestUid'>;
    refresh: RefreshPolicy;
  };
  liveVariable: { name: string; stepId: string; captureName: string };
  /** The name of the example workflow a new workflow's start builds over these requests. */
  exampleName: string;
}

/**
 * The requests the example workflow steps over (`sample-workflow-example.ts`),
 * by their keys in the plan: the sign-in, the two of the folder written
 * for a workflow, and the topics a listen opens.
 */
export const SAMPLE_EXAMPLE_REQUEST_KEYS = {
  signIn: 'sign-in',
  createNote: 'workflow-create-note',
  readNote: 'workflow-read-note',
  noteTopics: 'note-topics',
} as const;
/** The folder of the two requests that read the steps before them. */
export const SAMPLE_WORKFLOW_FOLDER_KEY = 'workflow';
/** The example's steps and captures its requests name — a request reads a step by its id. */
export const SAMPLE_EXAMPLE_STEPS = { signIn: 'signIn', createNote: 'createNote' } as const;
export const SAMPLE_NOTE_ID_CAPTURE = 'noteId';

const HOST = `{{collection.${SAMPLE_BASE_URL_VARIABLE}}}`;
const HTTP_BASE = `http://${HOST}`;
const WS_BASE = `ws://${HOST}`;
const BEARER = { type: 'bearer' as const, token: `{{live.${SAMPLE_LIVE_VARIABLE}}}` };
/** The token the run in hand signed in for — read from its step, not from the live variable. */
const STEP_BEARER = {
  type: 'bearer' as const,
  token: `{{step.${SAMPLE_EXAMPLE_STEPS.signIn}.${SAMPLE_LIVE_VARIABLE}}}`,
};

const SIGN_IN_KEY = SAMPLE_EXAMPLE_REQUEST_KEYS.signIn;
const SIGN_IN_STEP_ID = SAMPLE_EXAMPLE_STEPS.signIn;
const EXPIRES_IN_CAPTURE = 'expiresIn';

const json = (value: unknown): string => JSON.stringify(value, null, 2);

const NOTE_INPUT = { title: 'Release checklist', body: 'Tag the build, then publish.', tags: ['release'] };
const NOTE_UPDATED_EVENT = {
  change: 'updated',
  note: { id: 'note_1', title: 'Release checklist', tags: ['release'] },
  sequence: 2,
};
const SUBSCRIBE_MESSAGE = json({ tags: ['release'], format: 'full' });
const NOTE_TOPIC = 'notes/note_1/events';

const VIEWER_NOTES_QUERY = `query ViewerNotes($first: Int = 10) {
  viewer {
    id
    name
    notes(first: $first) {
      id
      title
      tags
      createdAt
    }
  }
}
`;

const NOTE_CREATED_SUBSCRIPTION = `subscription NoteCreated {
  noteCreated {
    id
    title
    tags
    author {
      name
    }
  }
}
`;

/** The sample collection as a plan — nothing is written here. */
export function buildSampleCollectionPlan(t: Translate): SampleCollectionPlan {
  return {
    name: t('shared.sampleCollection.name'),
    variables: [{ uid: generateUid(), name: SAMPLE_BASE_URL_VARIABLE, value: 'localhost:3000', type: 'default' }],
    mockRoutes: buildSampleMockRoutes(t),
    apiKey: { name: SAMPLE_API_KEY_SECRET, value: 'notes-sample-api-key' },
    specKind: 'grpc',
    nodes: [
      {
        kind: 'http',
        key: SIGN_IN_KEY,
        seed: {
          name: t('shared.sampleCollection.signIn.name'),
          description: t('shared.sampleCollection.signIn.description', {
            workflow: t('shared.sampleCollection.workflow.name'),
          }),
          method: 'POST',
          url: `${HTTP_BASE}/auth/token`,
          headers: [],
          params: [],
          auth: { type: 'none' },
          body: { type: 'json', content: json({ apiKey: `{{vault.${SAMPLE_API_KEY_SECRET}}}` }) },
        },
      },
      {
        kind: 'folder',
        key: 'http',
        name: t('shared.sampleCollection.folder.http'),
        requests: [
          {
            kind: 'http',
            key: 'list-notes',
            seed: {
              name: t('shared.sampleCollection.listNotes.name'),
              method: 'GET',
              url: `${HTTP_BASE}/notes`,
              headers: [],
              params: [
                { uid: generateUid(), key: 'tag', value: 'release', hasEquals: true },
                { uid: generateUid(), key: 'limit', value: '20', hasEquals: true },
              ],
              auth: BEARER,
              body: { type: 'none' },
            },
          },
          {
            kind: 'http',
            key: 'read-note',
            seed: {
              name: t('shared.sampleCollection.readNote.name'),
              method: 'GET',
              url: `${HTTP_BASE}/notes/:noteId`,
              headers: [],
              params: [],
              pathParams: [{ uid: generateUid(), key: 'noteId', value: 'note_1' }],
              auth: BEARER,
              body: { type: 'none' },
            },
          },
          {
            kind: 'http',
            key: 'create-note',
            seed: {
              name: t('shared.sampleCollection.createNote.name'),
              method: 'POST',
              url: `${HTTP_BASE}/notes`,
              headers: [{ uid: generateUid(), key: 'Idempotency-Key', value: '{{dynamic.uuid}}' }],
              params: [],
              auth: BEARER,
              body: { type: 'json', content: json(NOTE_INPUT) },
            },
          },
        ],
      },
      {
        kind: 'folder',
        key: 'graphql',
        name: t('shared.sampleCollection.folder.graphql'),
        requests: [
          {
            kind: 'graphql',
            key: 'viewer-notes',
            seed: {
              name: t('shared.sampleCollection.viewerNotes.name'),
              url: `${HTTP_BASE}/graphql`,
              query: VIEWER_NOTES_QUERY,
              variables: json({ first: 5 }),
              headers: [],
              auth: BEARER,
            },
          },
          {
            kind: 'graphql',
            key: 'note-created',
            seed: {
              name: t('shared.sampleCollection.noteCreated.name'),
              url: `${HTTP_BASE}/graphql`,
              query: NOTE_CREATED_SUBSCRIPTION,
              headers: [],
              auth: BEARER,
            },
          },
        ],
      },
      {
        kind: 'folder',
        key: SAMPLE_WORKFLOW_FOLDER_KEY,
        name: t('shared.sampleCollection.folder.workflow'),
        requests: [
          {
            kind: 'http',
            key: SAMPLE_EXAMPLE_REQUEST_KEYS.createNote,
            seed: {
              name: t('shared.sampleCollection.createNoteStep.name'),
              description: t('shared.sampleCollection.inWorkflow.description'),
              method: 'POST',
              url: `${HTTP_BASE}/notes`,
              headers: [{ uid: generateUid(), key: 'Idempotency-Key', value: '{{dynamic.uuid}}' }],
              params: [],
              auth: STEP_BEARER,
              body: { type: 'json', content: json(NOTE_INPUT) },
            },
          },
          {
            kind: 'http',
            key: SAMPLE_EXAMPLE_REQUEST_KEYS.readNote,
            seed: {
              name: t('shared.sampleCollection.readCreatedNote.name'),
              description: t('shared.sampleCollection.inWorkflow.description'),
              method: 'GET',
              url: `${HTTP_BASE}/notes/:noteId`,
              headers: [],
              params: [],
              pathParams: [
                {
                  uid: generateUid(),
                  key: 'noteId',
                  value: `{{step.${SAMPLE_EXAMPLE_STEPS.createNote}.${SAMPLE_NOTE_ID_CAPTURE}}}`,
                },
              ],
              auth: STEP_BEARER,
              body: { type: 'none' },
            },
          },
        ],
      },
      {
        kind: 'grpc',
        key: 'get-note',
        seed: {
          // Named after its rpc, as a request generated from a spec is.
          name: 'GetNote',
          url: HOST,
          tls: false,
          method: { service: 'sample.notes.v1.NotesService', rpc: 'GetNote' },
          message: json({ id: 'note_1' }),
          metadata: [],
          auth: BEARER,
        },
      },
      {
        kind: 'websocket',
        key: 'note-events',
        seed: {
          name: t('shared.sampleCollection.noteEvents.name'),
          url: `${WS_BASE}/notes/events`,
          flavor: 'raw',
          subprotocols: [],
          headers: [],
          params: [],
          message: SUBSCRIBE_MESSAGE,
          messageFormat: 'json',
          savedMessages: [
            {
              uid: generateUid(),
              name: t('shared.sampleCollection.subscribe.name'),
              message: SUBSCRIBE_MESSAGE,
              messageFormat: 'json',
            },
          ],
        },
      },
      {
        kind: 'websocket',
        key: 'join-room',
        seed: {
          name: t('shared.sampleCollection.joinRoom.name'),
          url: WS_BASE,
          flavor: 'socketio',
          subprotocols: [],
          headers: [],
          params: [],
          eventName: 'join',
          message: json(['notes:release']),
        },
      },
      {
        kind: 'mqtt',
        key: 'note-topics',
        seed: {
          name: t('shared.sampleCollection.noteTopics.name'),
          // Over WebSocket, so it shares the one host and runs in a browser.
          url: `${WS_BASE}/mqtt`,
          topic: NOTE_TOPIC,
          payload: json(NOTE_UPDATED_EVENT),
          payloadFormat: 'json',
          topics: [{ uid: generateUid(), topicFilter: 'notes/+/events' }],
          savedMessages: [
            {
              uid: generateUid(),
              name: t('shared.sampleCollection.noteUpdated.name'),
              topic: NOTE_TOPIC,
              payload: json(NOTE_UPDATED_EVENT),
              format: 'json',
            },
          ],
          userProperties: [],
        },
      },
    ],
    workflow: {
      name: t('shared.sampleCollection.workflow.name'),
      requestKey: SIGN_IN_KEY,
      step: {
        uid: generateUid(),
        id: SIGN_IN_STEP_ID,
        captures: [
          { uid: generateUid(), name: SAMPLE_LIVE_VARIABLE, extractor: { kind: 'json-path', path: '$.accessToken' } },
          { uid: generateUid(), name: EXPIRES_IN_CAPTURE, extractor: { kind: 'json-path', path: '$.expiresIn' } },
        ],
      },
      refresh: { kind: 'manual' },
    },
    liveVariable: { name: SAMPLE_LIVE_VARIABLE, stepId: SIGN_IN_STEP_ID, captureName: SAMPLE_LIVE_VARIABLE },
    exampleName: t('shared.sampleCollection.example.name'),
  };
}

/** Every request of a plan, in landing order — folders flattened. */
export function sampleRequests(plan: SampleCollectionPlan): SampleRequest[] {
  return plan.nodes.flatMap((node) => (node.kind === 'folder' ? node.requests : [node]));
}
