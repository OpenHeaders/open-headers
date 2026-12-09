/**
 * The sample request collection — the plan one press writes.
 *
 * Every request is a complete entity its schema accepts; every reference
 * is one of the fixed names; every address reads the collection variable
 * and no request names a host; every name comes from the catalog; the
 * gRPC call and the GraphQL documents are ones the notes starters hold;
 * the workflow's step sends the sign-in request and the live variable
 * reads a capture of that step; the two requests written for a workflow
 * are in a folder of their own and read the run's own steps.
 */

import { parseDocument, readGraphqlSchemaSource, validateDocument } from '@openheaders/core/graphql';
import {
  GraphqlRequestSchema,
  GrpcRequestSchema,
  LiveVariableSchema,
  LiveWorkflowSchema,
  MqttRequestSchema,
  RequestSchema,
  VariableSchema,
  WebSocketRequestSchema,
} from '@openheaders/core/schemas';
import type { Spec } from '@openheaders/core/types';
import { getTranslator } from '@openheaders/i18n';
import { deriveGrpcMethods } from '@openheaders/ui/workbench/components/grpc-request-editor/method-selector';
import { createBlankSpecSeed, GRAPHQL_SDL_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import {
  buildSampleCollectionPlan,
  SAMPLE_BASE_URL_VARIABLE,
  SAMPLE_EXAMPLE_REQUEST_KEYS,
  SAMPLE_EXAMPLE_STEPS,
  SAMPLE_LIVE_VARIABLE,
  SAMPLE_NOTE_ID_CAPTURE,
  SAMPLE_WORKFLOW_FOLDER_KEY,
  type SampleRequest,
  sampleRequests,
} from '@openheaders/ui/workbench/sample-collection';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

const plan = buildSampleCollectionPlan(getTranslator('en'));
const requests = sampleRequests(plan);
const IDENTITY = { schemaVersion: 5, uid: 'smpl0001', path: 'requests/notes-sample-smpl0000/request-smpl0001' };

const ALLOWED_REFERENCES = new Set([
  `collection.${SAMPLE_BASE_URL_VARIABLE}`,
  `live.${SAMPLE_LIVE_VARIABLE}`,
  'vault.API_KEY',
  'dynamic.uuid',
  // The two requests written for a workflow read the run's own steps.
  `step.${SAMPLE_EXAMPLE_STEPS.signIn}.${SAMPLE_LIVE_VARIABLE}`,
  `step.${SAMPLE_EXAMPLE_STEPS.createNote}.${SAMPLE_NOTE_ID_CAPTURE}`,
]);

function parsed(request: SampleRequest) {
  switch (request.kind) {
    case 'http':
      return v.safeParse(RequestSchema, { ...IDENTITY, ...request.seed });
    case 'graphql':
      return v.safeParse(GraphqlRequestSchema, { ...IDENTITY, ...request.seed });
    case 'grpc':
      return v.safeParse(GrpcRequestSchema, { ...IDENTITY, ...request.seed, specLink: { specUid: 'smplspec' } });
    case 'websocket':
      return v.safeParse(WebSocketRequestSchema, { ...IDENTITY, ...request.seed });
    case 'mqtt':
      return v.safeParse(MqttRequestSchema, { ...IDENTITY, ...request.seed });
  }
}

/** The JSON texts a request carries — its body, variables, message or payload. */
function jsonTextsOf(request: SampleRequest): string[] {
  switch (request.kind) {
    case 'http':
      return request.seed.body.type === 'json' ? [request.seed.body.content] : [];
    case 'graphql':
      return request.seed.variables !== undefined ? [request.seed.variables] : [];
    case 'grpc':
      return [request.seed.message];
    case 'websocket':
      return [request.seed.message, ...(request.seed.savedMessages ?? []).map((m) => m.message)];
    case 'mqtt':
      return [request.seed.payload, ...request.seed.savedMessages.map((m) => m.payload)];
  }
}

function referencesOf(value: unknown): string[] {
  return [...JSON.stringify(value).matchAll(/\{\{([^}]+)\}\}/g)].map((match) => match[1]);
}

describe('the sample collection plan', () => {
  it('holds a request of every kind, each key once', () => {
    expect(requests.map((r) => r.key)).toEqual([
      'sign-in',
      'list-notes',
      'read-note',
      'create-note',
      'viewer-notes',
      'note-created',
      'workflow-create-note',
      'workflow-read-note',
      'get-note',
      'note-events',
      'join-room',
      'note-topics',
    ]);
    expect(new Set(requests.map((r) => r.kind))).toEqual(new Set(['http', 'graphql', 'grpc', 'websocket', 'mqtt']));
    expect(requests.filter((r) => r.kind === 'websocket').map((r) => r.seed.flavor)).toEqual(['raw', 'socketio']);
  });

  it.each(requests.map((request) => [request.key, request] as const))(
    '%s is an entity its schema accepts',
    (_key, request) => {
      const result = parsed(request);
      expect(result.issues ?? []).toEqual([]);
    },
  );

  it('names every piece from the catalog', () => {
    const names = [
      plan.name,
      plan.workflow.name,
      plan.exampleName,
      ...plan.nodes.filter((node) => node.kind === 'folder').map((folder) => folder.name),
      ...requests.map((r) => r.seed.name),
      ...requests.flatMap((r) =>
        r.kind === 'websocket' || r.kind === 'mqtt' ? (r.seed.savedMessages ?? []).map((m) => m.name) : [],
      ),
    ];
    for (const name of names) {
      expect(name).not.toBe('');
      expect(name).not.toMatch(/^shared\.sampleCollection\./);
    }
    expect(new Set(requests.map((r) => r.seed.name)).size).toBe(requests.length);
  });

  it('reads only the fixed names', () => {
    const references = referencesOf(plan);
    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(ALLOWED_REFERENCES).toContain(reference);
    expect(references).toContain('vault.API_KEY');
    expect(references).toContain(`live.${SAMPLE_LIVE_VARIABLE}`);
  });

  it('dials the collection variable and names no host', () => {
    expect(plan.variables.map((variable) => variable.name)).toEqual([SAMPLE_BASE_URL_VARIABLE]);
    for (const variable of plan.variables) expect(v.safeParse(VariableSchema, variable).issues ?? []).toEqual([]);
    const host = `{{collection.${SAMPLE_BASE_URL_VARIABLE}}}`;
    for (const request of requests) {
      const afterScheme = request.seed.url.replace(/^(https?|wss?):\/\//, '');
      expect(afterScheme.startsWith(host)).toBe(true);
    }
    // The one address in the plan is the variable's own value, on this machine.
    expect(plan.variables[0].value).toBe('localhost:3000');
    expect(JSON.stringify(plan.nodes)).not.toMatch(/[a-z0-9-]+\.(com|io|org|net)\b/i);
  });

  it('writes every body and message as JSON on notes', () => {
    const texts = requests.flatMap(jsonTextsOf);
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) expect(() => JSON.parse(text)).not.toThrow();
    const createNote = requests.find((r) => r.key === 'create-note');
    expect(
      createNote?.kind === 'http' && createNote.seed.body.type === 'json' && createNote.seed.body.content,
    ).toContain('Release checklist');
  });

  it('calls an rpc the Protobuf starter declares', () => {
    const spec: Spec = {
      schemaVersion: 5,
      uid: 'smplspec',
      path: 'specs/notes-smplspec',
      ...createBlankSpecSeed('Notes', plan.specKind),
    };
    const derivation = deriveGrpcMethods(spec);
    expect(derivation.parseFailures).toEqual([]);
    const declared = derivation.groups.flatMap((group) => group.options.map((o) => `${o.service}/${o.rpc}`));
    const getNote = requests.find((r) => r.kind === 'grpc');
    expect(getNote?.kind === 'grpc' && `${getNote.seed.method.service}/${getNote.seed.method.rpc}`).toBe(
      'sample.notes.v1.NotesService/GetNote',
    );
    expect(declared).toContain('sample.notes.v1.NotesService/GetNote');
    expect(getNote?.seed.name).toBe('GetNote');
  });

  it('writes GraphQL documents the notes schema accepts', () => {
    const { result } = readGraphqlSchemaSource(GRAPHQL_SDL_SCAFFOLD);
    expect(result.schema).not.toBeNull();
    const documents = requests.flatMap((r) => (r.kind === 'graphql' ? [r.seed.query] : []));
    expect(documents).toHaveLength(2);
    for (const source of documents) {
      const { document, errors } = parseDocument(source);
      expect(errors).toEqual([]);
      expect(document).not.toBeNull();
      if (document !== null) expect(validateDocument(document, result.schema)).toEqual([]);
    }
  });

  it('keeps the requests written for a workflow in a folder of their own, reading the run’s own steps', () => {
    const folder = plan.nodes.find((node) => node.kind === 'folder' && node.key === SAMPLE_WORKFLOW_FOLDER_KEY);
    expect(folder?.kind === 'folder' && folder.requests.map((request) => request.key)).toEqual([
      SAMPLE_EXAMPLE_REQUEST_KEYS.createNote,
      SAMPLE_EXAMPLE_REQUEST_KEYS.readNote,
    ]);
    const inFolder = folder?.kind === 'folder' ? folder.requests : [];
    const stepToken = `step.${SAMPLE_EXAMPLE_STEPS.signIn}.${SAMPLE_LIVE_VARIABLE}`;
    for (const request of inFolder) {
      expect(referencesOf(request)).toContain(stepToken);
      expect(referencesOf(request)).not.toContain(`live.${SAMPLE_LIVE_VARIABLE}`);
    }
    expect(referencesOf(inFolder[1])).toContain(`step.${SAMPLE_EXAMPLE_STEPS.createNote}.${SAMPLE_NOTE_ID_CAPTURE}`);
    // No other request of the sample reads a step: each is sent by itself.
    const others = requests.filter((request) => !inFolder.includes(request));
    expect(referencesOf(others).filter((reference) => reference.startsWith('step.'))).toEqual([]);
  });

  it('signs in from the workflow and fills the live variable from its capture', () => {
    const signIn = requests.find((r) => r.key === plan.workflow.requestKey);
    expect(signIn?.kind).toBe('http');
    expect(plan.workflow.refresh).toEqual({ kind: 'manual' });
    const workflow = {
      schemaVersion: 5,
      uid: 'smplflow',
      path: 'live-workflows/keep-the-token-fresh-smplflow',
      name: plan.workflow.name,
      steps: [{ ...plan.workflow.step, requestUid: IDENTITY.uid }],
      refresh: plan.workflow.refresh,
      enabled: true,
    };
    expect(v.safeParse(LiveWorkflowSchema, workflow).issues ?? []).toEqual([]);
    const variable = {
      schemaVersion: 5,
      uid: 'smplvar0',
      path: 'live-variables/access-token-smplvar0',
      ...plan.liveVariable,
      workflowUid: workflow.uid,
      enabled: true,
    };
    expect(v.safeParse(LiveVariableSchema, variable).issues ?? []).toEqual([]);
    expect(plan.liveVariable.name).toBe(SAMPLE_LIVE_VARIABLE);
    expect(plan.liveVariable.stepId).toBe(plan.workflow.step.id);
    expect(plan.workflow.step.captures.map((capture) => capture.name)).toContain(plan.liveVariable.captureName);
  });
});
