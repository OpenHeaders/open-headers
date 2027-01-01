/**
 * Blank "New Specification" scaffolds — the seed content for a spec
 * created from the sidebar, one per request kind a spec feeds and per
 * version of its format the create menu offers (`SPEC_STARTERS`), all
 * on one sample subject (notes).
 *
 * Each demonstrates its format on a fresh spec: it opens with no
 * problems, fills every outline group, and generates a collection.
 * The OpenAPI and AsyncAPI templates keep the built-in rules a host
 * checks a spec against (a contact, an id and a description on every
 * operation, and for AsyncAPI a license and tags); the AsyncAPI ones
 * declare the version their menu row names, which those rules note
 * where it is not the latest.
 * The OpenAPI template is a notes API whose request body and
 * responses carry concrete examples, so generated requests arrive
 * with a body and saved response examples; its 3.x text is one for
 * 3.0, 3.1 and 3.2, a transport's AsyncAPI 3.x text one for 3.0 and
 * 3.1, and the OpenAPI 2.0 text and the AsyncAPI 2.6 texts, each
 * written its version's own way, have files of their own
 * (`spec-scaffold-openapi-20`, `spec-scaffold-asyncapi-26`). The
 * Protobuf template is a notes service covering all four rpc call
 * shapes plus enum/map/oneof anatomy; its text is one for proto2 and
 * proto3 bar the line that declares the version and the label a plain
 * field takes there. AsyncAPI feeds two kinds and a document is
 * written for one transport, so a version has two note-events templates:
 * the WebSocket one names ws servers and addresses that are URL
 * paths, the MQTT one a broker and addresses that are topics; both
 * carry send+receive operations and component messages and schemas
 * behind `$ref`s. The GraphQL template is an SDL notes schema covering
 * the three root types, object / interface / union / enum / input /
 * scalar types and a directive.
 * Creation only ever mints the single root file; the schema's
 * multi-file shape is exercised by future phases.
 */

import {
  GRAPHQL_INTROSPECTION_ROOT_FILE_NAME,
  GRAPHQL_SDL_ROOT_FILE_NAME,
  graphqlSchemaSourceKind,
  isGraphqlSchemaFileName,
} from '@openheaders/core/graphql';
import { readDeclaredSpecVersion, type SpecFamily, specVersionBefore } from '@openheaders/core/spec-version';
import type { Spec, SpecFormat } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import type { RequestKind } from '../../request-kind-menu';
import { ASYNCAPI_26_MQTT_SCAFFOLD, ASYNCAPI_26_WEBSOCKET_SCAFFOLD } from './spec-scaffold-asyncapi-26';
import { OPENAPI_20_SCAFFOLD } from './spec-scaffold-openapi-20';

export const SPEC_ROOT_FILE_NAME = 'index.yaml';
export const JSON_SPEC_ROOT_FILE_NAME = 'index.json';
export const PROTO_SPEC_ROOT_FILE_NAME = 'index.proto';

const OPENAPI_3_NOTES = `info:
  version: '1.0.0'
  title: 'Notes API'
  description: Write, tag and find notes
  contact:
    name: OpenHeaders
    url: https://openheaders.com

servers:
  - url: https://api.openheaders.com/v1
    description: Production
tags:
  - name: notes
    description: Notes and their tags
paths:
  /notes:
    get:
      tags:
        - notes
      summary: List notes
      description: Returns the notes, newest first. A tag narrows the list.
      operationId: listNotes
      parameters:
        - name: tag
          description: Only the notes carrying this tag
          in: query
          schema:
            type: string
        - name: limit
          description: How many notes to return
          in: query
          schema:
            type: integer
            default: 20
      responses:
        '200':
          description: The notes, newest first
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Note'
              example:
                - id: note_1
                  title: Release checklist
                  body: Tag the build, then publish.
                  tags:
                    - release
                  createdAt: '2026-01-15T09:30:00Z'
    post:
      tags:
        - notes
      summary: Create a note
      description: Creates a note from a title, with an optional body and tags.
      operationId: createNote
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NoteInput'
            example:
              title: Release checklist
              body: Tag the build, then publish.
              tags:
                - release
      responses:
        '201':
          description: The created note
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'
              example:
                id: note_1
                title: Release checklist
                body: Tag the build, then publish.
                tags:
                  - release
                createdAt: '2026-01-15T09:30:00Z'
  /notes/{noteId}:
    parameters:
      - name: noteId
        description: The unique identifier of the note
        in: path
        required: true
        example: note_1
        schema:
          $ref: '#/components/schemas/NoteId'
    get:
      tags:
        - notes
      summary: Read a note
      description: Returns the note with the provided id.
      operationId: readNote
      responses:
        '200':
          description: The note with the provided id
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'
              example:
                id: note_1
                title: Release checklist
                body: Tag the build, then publish.
                tags:
                  - release
                createdAt: '2026-01-15T09:30:00Z'
        '404':
          description: No note has the provided id
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
              example:
                message: Note not found
    delete:
      tags:
        - notes
      summary: Delete a note
      description: Deletes the note with the provided id.
      operationId: deleteNote
      responses:
        '204':
          description: The note is deleted
components:
  schemas:
    NoteId:
      description: The unique identifier of a note
      type: string
    Note:
      type: object
      required:
        - id
        - title
        - tags
        - createdAt
      properties:
        id:
          $ref: '#/components/schemas/NoteId'
        title:
          type: string
        body:
          type: string
        tags:
          type: array
          items:
            type: string
        createdAt:
          type: string
          format: date-time
    NoteInput:
      type: object
      required:
        - title
      properties:
        title:
          type: string
        body:
          type: string
        tags:
          type: array
          items:
            type: string
    Error:
      type: object
      required:
        - message
      properties:
        message:
          description: A human readable error message
          type: string
  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
security:
  - BearerAuth: []
`;

/** The notes API as a 3.x text of one version: it says nothing a 3.0 text cannot, so the three differ in their first line. */
const openApi3Notes = (version: string) => `openapi: '${version}'\n${OPENAPI_3_NOTES}`;

export const OPENAPI_32_SCAFFOLD = openApi3Notes('3.2.0');
export const OPENAPI_31_SCAFFOLD = openApi3Notes('3.1.0');
export const OPENAPI_30_SCAFFOLD = openApi3Notes('3.0.0');

/** The notes service in a version of the language: `label` is what a plain field leads with there. */
const protoNotes = (declaration: string, label: string): string => `${declaration}

package sample.notes.v1;

import "google/protobuf/timestamp.proto";

// Sample notes service covering the four gRPC call shapes.
service NotesService {
  // Unary: one request, one response.
  rpc GetNote(GetNoteRequest) returns (Note);
  // Server streaming: one request, a stream of responses.
  rpc ListNotes(ListNotesRequest) returns (stream Note);
  // Client streaming: a stream of requests, one response.
  rpc ImportNotes(stream ImportNoteRequest) returns (ImportNotesSummary);
  // Bidirectional streaming: both sides stream.
  rpc SyncNotes(stream NoteEdit) returns (stream NoteEdit);
}

message Note {
  ${label}string id = 1;
  ${label}string title = 2;
  ${label}string body = 3;
  repeated string tags = 4;
  ${label}Visibility visibility = 5;
  ${label}google.protobuf.Timestamp created_at = 6;
  map<string, string> labels = 7;

  oneof placement {
    bool pinned = 8;
    google.protobuf.Timestamp archived_at = 9;
  }
}

enum Visibility {
  VISIBILITY_UNSPECIFIED = 0;
  PRIVATE = 1;
  SHARED = 2;
}

message GetNoteRequest {
  ${label}string id = 1;
}

message ListNotesRequest {
  optional Visibility visibility = 1;
  ${label}uint32 page_size = 2;
}

message ImportNoteRequest {
  ${label}Note note = 1;
}

message ImportNotesSummary {
  ${label}uint32 imported = 1;
}

message NoteEdit {
  ${label}string note_id = 1;
  ${label}string body = 2;
}
`;

export const PROTO3_SCAFFOLD = protoNotes('syntax = "proto3";', '');
export const PROTO2_SCAFFOLD = protoNotes('syntax = "proto2";', 'optional ');

const ASYNCAPI_3_WEBSOCKET_NOTES = `info:
  title: Note Events API
  version: 1.0.0
  description: Live changes to notes, over WebSocket
  contact:
    name: OpenHeaders
    url: https://openheaders.com
    email: contact@openheaders.com
  license:
    name: Apache 2.0
    url: https://www.apache.org/licenses/LICENSE-2.0
  tags:
    - name: notes
      description: Notes and their changes

servers:
  production:
    host: ws.openheaders.com
    protocol: wss
    description: Public event stream
  development:
    host: localhost:8080
    protocol: ws
    description: Local playground

channels:
  noteEvents:
    address: /notes/events
    description: Every change to a note — subscribe, then events arrive.
    messages:
      subscribe:
        $ref: '#/components/messages/Subscribe'
      noteEvent:
        $ref: '#/components/messages/NoteEvent'
  presence:
    address: /notes/presence
    messages:
      ping:
        name: ping
        payload:
          type: object
          properties:
            op:
              const: ping

operations:
  sendSubscribe:
    action: send
    channel:
      $ref: '#/channels/noteEvents'
    summary: Follow the notes carrying a tag
    description: Send once after connecting; the events of the matching notes follow.
  onNoteEvent:
    action: receive
    channel:
      $ref: '#/channels/noteEvents'
    summary: A note was created, updated or deleted
    description: Arrives for every change to a note the session follows.
  sendPing:
    action: send
    channel:
      $ref: '#/channels/presence'
    summary: Keep the session alive
    description: Send every 30 seconds so the server keeps the session open.

components:
  messages:
    Subscribe:
      summary: Which notes to follow
      payload:
        type: object
        required:
          - tags
        properties:
          tags:
            type: array
            items:
              type: string
            examples:
              - [release]
          format:
            enum: [full, compact]
            default: full
    NoteEvent:
      summary: One change to one note
      payload:
        $ref: '#/components/schemas/NoteEvent'
  schemas:
    NoteEvent:
      type: object
      required:
        - change
        - note
        - sequence
      properties:
        change:
          enum: [created, updated, deleted]
        note:
          $ref: '#/components/schemas/Note'
        sequence:
          type: integer
    Note:
      type: object
      required:
        - id
        - title
      properties:
        id:
          type: string
          examples:
            - note_1
        title:
          type: string
          examples:
            - Release checklist
        tags:
          type: array
          items:
            type: string
          examples:
            - [release]
`;

const ASYNCAPI_3_MQTT_NOTES = `info:
  title: Note Topics API
  version: 1.0.0
  description: Live changes to notes, over MQTT
  contact:
    name: OpenHeaders
    url: https://openheaders.com
    email: contact@openheaders.com
  license:
    name: Apache 2.0
    url: https://www.apache.org/licenses/LICENSE-2.0
  tags:
    - name: notes
      description: Notes and their changes

servers:
  production:
    host: mqtt.openheaders.com
    protocol: mqtts
    description: Public broker
  development:
    host: localhost:1883
    protocol: mqtt
    description: Local broker

channels:
  noteEvents:
    address: notes/events
    description: Every change to a note — subscribe to the topic, then events arrive.
    messages:
      noteEvent:
        $ref: '#/components/messages/NoteEvent'
  noteCommands:
    address: notes/commands
    description: What a client asks the service to do.
    messages:
      createNote:
        $ref: '#/components/messages/CreateNote'
  presence:
    address: notes/presence
    messages:
      status:
        name: status
        payload:
          type: object
          properties:
            online:
              const: true

operations:
  onNoteEvent:
    action: receive
    channel:
      $ref: '#/channels/noteEvents'
    summary: A note was created, updated or deleted
    description: Published by the service for every change to a note.
  sendCreateNote:
    action: send
    channel:
      $ref: '#/channels/noteCommands'
    summary: Create a note
    description: Publish to ask the service for a new note.
  sendStatus:
    action: send
    channel:
      $ref: '#/channels/presence'
    summary: Announce that this client is online
    description: Publish once after connecting.

components:
  messages:
    NoteEvent:
      summary: One change to one note
      payload:
        $ref: '#/components/schemas/NoteEvent'
    CreateNote:
      summary: The fields a new note carries
      payload:
        type: object
        required:
          - title
        properties:
          title:
            type: string
            examples:
              - Release checklist
          body:
            type: string
            examples:
              - Tag the build, then publish.
          tags:
            type: array
            items:
              type: string
            examples:
              - [release]
  schemas:
    NoteEvent:
      type: object
      required:
        - change
        - note
        - sequence
      properties:
        change:
          enum: [created, updated, deleted]
        note:
          $ref: '#/components/schemas/Note'
        sequence:
          type: integer
    Note:
      type: object
      required:
        - id
        - title
      properties:
        id:
          type: string
          examples:
            - note_1
        title:
          type: string
          examples:
            - Release checklist
        tags:
          type: array
          items:
            type: string
          examples:
            - [release]
`;

/** The note events as a 3.x text of one version: they say nothing a 3.0 text cannot, so a transport's two differ in their first line. */
const asyncApi3Notes = (version: string, notes: string) => `asyncapi: ${version}\n${notes}`;

export const ASYNCAPI_31_WEBSOCKET_SCAFFOLD = asyncApi3Notes('3.1.0', ASYNCAPI_3_WEBSOCKET_NOTES);
export const ASYNCAPI_31_MQTT_SCAFFOLD = asyncApi3Notes('3.1.0', ASYNCAPI_3_MQTT_NOTES);
export const ASYNCAPI_30_WEBSOCKET_SCAFFOLD = asyncApi3Notes('3.0.0', ASYNCAPI_3_WEBSOCKET_NOTES);
export const ASYNCAPI_30_MQTT_SCAFFOLD = asyncApi3Notes('3.0.0', ASYNCAPI_3_MQTT_NOTES);

export const GRAPHQL_SDL_SCAFFOLD = `"""
Sample notes API — every construct the GraphQL client's explorer,
completion and validation read.
"""
schema {
  query: Query
  mutation: Mutation
  subscription: Subscription
}

"""An ISO-8601 date-time string."""
scalar DateTime

"""Anything with a globally unique id."""
interface Node {
  id: ID!
}

"""A person with an account."""
type User implements Node {
  id: ID!
  name: String!
  email: String!
  role: Role!
  """Notes the user authored, newest first."""
  notes(first: Int = 10, after: String): [Note!]!
}

"""A note attached to a request or folder."""
type Note implements Node {
  id: ID!
  title: String!
  body: String
  tags: [String!]!
  author: User!
  createdAt: DateTime!
}

"""A user's role inside a workspace."""
enum Role {
  OWNER
  EDITOR
  VIEWER
}

"""Anything a search can find."""
union SearchResult = User | Note

"""The fields a new note carries."""
input NoteInput {
  title: String!
  body: String
  tags: [String!] = []
  authorId: ID!
}

type Query {
  """The signed-in user, or null when anonymous."""
  viewer: User
  """One user by id."""
  user(id: ID!): User
  """Full-text search across users and notes."""
  search(term: String!, limit: Int = 5): [SearchResult!]!
}

type Mutation {
  """Creates a note."""
  createNote(input: NoteInput!): Note!
  """Deletes a note; true when it existed."""
  deleteNote(id: ID!): Boolean!
}

type Subscription {
  """Fires for every note created."""
  noteCreated: Note!
}

"""Marks a field as expensive to resolve."""
directive @cost(weight: Int! = 1) on FIELD_DEFINITION
`;

/** The request kinds the sidebar's create menu offers a spec for. A
 *  Socket.IO request links the WebSocket kind's spec. */
export type SpecCreateKind = Exclude<RequestKind, 'socketio'>;

/**
 * A text a new spec starts from: the request kind it feeds, the format
 * its record is kept under and its root file. Its version is its text's
 * own to say.
 */
export interface SpecStarter {
  kind: SpecCreateKind;
  format: SpecFormat;
  fileName: string;
  content: string;
}

const openApiStarter = (format: Extract<SpecFormat, 'openapi-3.0' | 'openapi-3.1'>, content: string): SpecStarter => ({
  kind: 'http',
  format,
  fileName: SPEC_ROOT_FILE_NAME,
  content,
});

const asyncApiStarter = (kind: Extract<SpecCreateKind, 'websocket' | 'mqtt'>, content: string): SpecStarter => ({
  kind,
  format: 'asyncapi',
  fileName: SPEC_ROOT_FILE_NAME,
  content,
});

const protoStarter = (content: string): SpecStarter => ({
  kind: 'grpc',
  format: 'protobuf',
  fileName: PROTO_SPEC_ROOT_FILE_NAME,
  content,
});

/** The starter a kind's spec is made from where no version is picked. */
export const KIND_STARTERS: Record<SpecCreateKind, SpecStarter> = {
  http: openApiStarter('openapi-3.1', OPENAPI_31_SCAFFOLD),
  grpc: protoStarter(PROTO3_SCAFFOLD),
  websocket: asyncApiStarter('websocket', ASYNCAPI_30_WEBSOCKET_SCAFFOLD),
  mqtt: asyncApiStarter('mqtt', ASYNCAPI_30_MQTT_SCAFFOLD),
  graphql: { kind: 'graphql', format: 'graphql', fileName: GRAPHQL_SDL_ROOT_FILE_NAME, content: GRAPHQL_SDL_SCAFFOLD },
};

/**
 * Every starter, as the create menu lists them: those that feed one
 * kind of request together, the newest version first — so AsyncAPI's
 * versions stand twice, under WebSocket and then under MQTT. A record's
 * format has no value for OpenAPI 2.0 or 3.2: each is kept under the
 * one an imported text of its version is.
 */
export const SPEC_STARTERS: readonly SpecStarter[] = [
  openApiStarter('openapi-3.1', OPENAPI_32_SCAFFOLD),
  KIND_STARTERS.http,
  openApiStarter('openapi-3.0', OPENAPI_30_SCAFFOLD),
  openApiStarter('openapi-3.0', OPENAPI_20_SCAFFOLD),
  KIND_STARTERS.grpc,
  protoStarter(PROTO2_SCAFFOLD),
  asyncApiStarter('websocket', ASYNCAPI_31_WEBSOCKET_SCAFFOLD),
  KIND_STARTERS.websocket,
  asyncApiStarter('websocket', ASYNCAPI_26_WEBSOCKET_SCAFFOLD),
  asyncApiStarter('mqtt', ASYNCAPI_31_MQTT_SCAFFOLD),
  KIND_STARTERS.mqtt,
  asyncApiStarter('mqtt', ASYNCAPI_26_MQTT_SCAFFOLD),
  KIND_STARTERS.graphql,
];

/**
 * Seed for `applySpecCreate`: a named spec holding a starter's one root
 * file. Mints the file uid and marks it as the document root.
 */
export function createStarterSpecSeed(
  name: string,
  { format, fileName, content }: SpecStarter,
): Omit<Spec, 'uid' | 'path' | 'schemaVersion'> {
  const rootFileUid = generateUid();
  return {
    name,
    format,
    rootFileUid,
    files: [{ uid: rootFileUid, fileName, content }],
  };
}

/** The seed of a request kind's spec, from the kind's own starter. */
export function createBlankSpecSeed(
  name: string,
  kind: SpecCreateKind = 'http',
): Omit<Spec, 'uid' | 'path' | 'schemaVersion'> {
  return createStarterSpecSeed(name, KIND_STARTERS[kind]);
}

function isJsonDocument(content: string): boolean {
  try {
    JSON.parse(content);
    return true;
  } catch {
    return false;
  }
}

/**
 * Seed for `applySpecCreate` from an imported .proto file (the gRPC
 * editor's method-selector import action). The source lands verbatim
 * as the single root file under its original file name, so intra-file
 * import paths keep meaning what they meant on disk.
 */
export function createImportedProtoSpecSeed(
  name: string,
  fileName: string,
  content: string,
): Omit<Spec, 'uid' | 'path' | 'schemaVersion'> {
  const rootFileUid = generateUid();
  return {
    name,
    format: 'protobuf',
    rootFileUid,
    files: [{ uid: rootFileUid, fileName, content }],
  };
}

/**
 * Seed for `applySpecCreate` from an imported GraphQL schema file (the
 * GraphQL editor's Schema tab / explorer import action). SDL or an
 * introspection result, verbatim as the single root file; the file
 * keeps its own name when its extension names the syntax, else the
 * root takes the canonical name for the syntax the text sniffs as —
 * the extension picks the parser (invariant #15).
 */
export function createImportedGraphqlSpecSeed(
  name: string,
  fileName: string,
  content: string,
): Omit<Spec, 'uid' | 'path' | 'schemaVersion'> {
  const rootFileUid = generateUid();
  const canonical =
    graphqlSchemaSourceKind(content) === 'introspection'
      ? GRAPHQL_INTROSPECTION_ROOT_FILE_NAME
      : GRAPHQL_SDL_ROOT_FILE_NAME;
  return {
    name,
    format: 'graphql',
    rootFileUid,
    files: [{ uid: rootFileUid, fileName: isGraphqlSchemaFileName(fileName) ? fileName : canonical, content }],
  };
}

/** The formats a document imported as a spec is kept under. */
export type ImportedDocumentFormat = Extract<SpecFormat, 'openapi-3.0' | 'openapi-3.1' | 'asyncapi'>;

/**
 * The format an OpenAPI or AsyncAPI text is kept under, by the version it
 * declares; null for a text that declares none of the family's. A
 * record's format has no value for OpenAPI 2.0 or 3.2: a 2.0 text is
 * kept under the oldest it has, a 3.2 one under the newest.
 */
export function importedDocumentFormat(
  content: string,
  family: Extract<SpecFamily, 'openapi' | 'asyncapi'>,
): ImportedDocumentFormat | null {
  const declared = readDeclaredSpecVersion(content, family);
  if (declared === null) return null;
  if (family === 'asyncapi') return 'asyncapi';
  return specVersionBefore(declared, 3) || declared.minor === 0 ? 'openapi-3.0' : 'openapi-3.1';
}

/**
 * Seed for `applySpecCreate` from an imported OpenAPI or AsyncAPI
 * document (import hub "Specification with a Collection", Insomnia
 * `api_spec` retention, a request's Spec tab). The source lands verbatim
 * as the single root file; the extension follows the document's syntax
 * so language derivation (invariant #15) reads it right.
 */
export function createImportedSpecSeed(
  name: string,
  content: string,
  format: ImportedDocumentFormat,
): Omit<Spec, 'uid' | 'path' | 'schemaVersion'> {
  const rootFileUid = generateUid();
  const fileName = isJsonDocument(content) ? JSON_SPEC_ROOT_FILE_NAME : SPEC_ROOT_FILE_NAME;
  return {
    name,
    format,
    rootFileUid,
    files: [{ uid: rootFileUid, fileName, content }],
  };
}
