/**
 * The format a spec file is checked as. A Protobuf file and a GraphQL
 * schema in SDL are told by the file's name, in any case, whatever the
 * text. Any other name is told by its text: a top-level `asyncapi` key
 * says AsyncAPI, in JSON or as a line of YAML, plain or quoted; a JSON
 * document's `__schema` object says a GraphQL introspection result;
 * anything else goes to OpenAPI's reader, which says itself what a text
 * is not.
 */

import { describe, expect, it } from 'vitest';
import { toldSpecFormat } from '../../../src/spec-lint/told-format';

const NOTES_PROTO = 'syntax = "proto3";\n\nmessage Note {\n  string id = 1;\n}\n';

const NOTES_SDL = 'type Query {\n  notes: [String!]!\n}\n';

const OPENAPI_YAML = 'openapi: 3.1.0\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths: {}\n';

describe('toldSpecFormat, by the text', () => {
  it('tells AsyncAPI from a line that starts with the key, wherever the line stands', () => {
    expect(toldSpecFormat('events.yaml', 'asyncapi: 3.0.0\ninfo:\n  title: Notes events\n')).toBe('asyncapi');
    expect(toldSpecFormat('events.yaml', 'info:\n  title: Notes events\nasyncapi: 3.0.0\n')).toBe('asyncapi');
    expect(toldSpecFormat('events.yaml', '# events\r\nasyncapi : "3.0.0"\r\n')).toBe('asyncapi');
  });

  it('takes the key quoted', () => {
    expect(toldSpecFormat('events.yaml', '"asyncapi": 3.0.0\n')).toBe('asyncapi');
    expect(toldSpecFormat('events.yaml', "'asyncapi': 3.0.0\n")).toBe('asyncapi');
  });

  it('tells AsyncAPI from a JSON document that holds the key at its top', () => {
    expect(toldSpecFormat('events.json', '{\n  "info": {},\n  "asyncapi": "3.0.0"\n}\n')).toBe('asyncapi');
    expect(toldSpecFormat('events.json', '  {"asyncapi":"3.0.0"}')).toBe('asyncapi');
  });

  it("hands everything else to OpenAPI's reader", () => {
    expect(toldSpecFormat('notes.yaml', 'openapi: 3.0.3\npaths: {}\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.yaml', 'swagger: "2.0"\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.json', '{"openapi": "3.1.0"}')).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.yaml', 'hello: 1\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.yaml', '')).toBe('openapi-3.1');
  });

  it('is not told AsyncAPI by the key anywhere but the top', () => {
    expect(toldSpecFormat('notes.yaml', 'openapi: 3.1.0\ninfo:\n  asyncapi: 3.0.0\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.json', '{"info": {"asyncapi": "3.0.0"}}')).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.yaml', 'openapi: 3.1.0\ninfo:\n  description: |\n    asyncapi: 3.0.0\n')).toBe(
      'openapi-3.1',
    );
  });

  it('reads a JSON text that does not read, and a YAML root in flow style, as OpenAPI', () => {
    expect(toldSpecFormat('events.json', '{"asyncapi": "3.0.0", "info": }')).toBe('openapi-3.1');
    expect(toldSpecFormat('events.yaml', '{asyncapi: 3.0.0, info: {title: Notes events}}')).toBe('openapi-3.1');
  });

  it('tells a GraphQL introspection result from a JSON document that holds a `__schema` object, bare or under `data`', () => {
    expect(toldSpecFormat('index.json', '{"__schema": {"types": []}}')).toBe('graphql');
    expect(toldSpecFormat('index.json', '\n{\n  "data": {\n    "__schema": {"types": []}\n  }\n}\n')).toBe('graphql');
    expect(toldSpecFormat('schema', '{"__schema": {}}')).toBe('graphql');
  });

  it('is not told GraphQL by a `__schema` that is no object, or one anywhere else', () => {
    expect(toldSpecFormat('index.json', '{"__schema": "none"}')).toBe('openapi-3.1');
    expect(toldSpecFormat('index.json', '{"__schema": [{}]}')).toBe('openapi-3.1');
    expect(toldSpecFormat('index.json', '{"data": [{"__schema": {}}]}')).toBe('openapi-3.1');
    expect(toldSpecFormat('index.json', '{"info": {"__schema": {}}}')).toBe('openapi-3.1');
    expect(toldSpecFormat('index.json', '{"errors": [], "data": null}')).toBe('openapi-3.1');
    expect(toldSpecFormat('index.json', '{"__schema": {"types": [}')).toBe('openapi-3.1');
  });

  it('takes the `asyncapi` key over a `__schema` object in one document', () => {
    expect(toldSpecFormat('events.json', '{"__schema": {}, "asyncapi": "3.0.0"}')).toBe('asyncapi');
  });

  it('has no text tell of Protobuf or of SDL: under another name they go to OpenAPI', () => {
    expect(toldSpecFormat('notes.txt', NOTES_PROTO)).toBe('openapi-3.1');
    expect(toldSpecFormat('schema.txt', NOTES_SDL)).toBe('openapi-3.1');
    expect(toldSpecFormat('schema', NOTES_SDL)).toBe('openapi-3.1');
  });
});

describe('toldSpecFormat, by the name', () => {
  it('tells a Protobuf file by its ending, in any case and under any folder', () => {
    expect(toldSpecFormat('notes.proto', NOTES_PROTO)).toBe('protobuf');
    expect(toldSpecFormat('NOTES.PROTO', NOTES_PROTO)).toBe('protobuf');
    expect(toldSpecFormat('specs/notes/index.proto', NOTES_PROTO)).toBe('protobuf');
    expect(toldSpecFormat('C:\\specs\\notes\\Index.Proto', NOTES_PROTO)).toBe('protobuf');
    expect(toldSpecFormat('.proto', NOTES_PROTO)).toBe('protobuf');
  });

  it('tells a GraphQL schema in SDL by each of its three endings, in any case', () => {
    expect(toldSpecFormat('schema.graphql', NOTES_SDL)).toBe('graphql');
    expect(toldSpecFormat('schema.gql', NOTES_SDL)).toBe('graphql');
    expect(toldSpecFormat('schema.graphqls', NOTES_SDL)).toBe('graphql');
    expect(toldSpecFormat('specs\\shop\\INDEX.GRAPHQL', NOTES_SDL)).toBe('graphql');
    expect(toldSpecFormat('Schema.Gql', NOTES_SDL)).toBe('graphql');
  });

  it('takes the name over the text: the reader the name picks says what the text is not', () => {
    expect(toldSpecFormat('notes.proto', OPENAPI_YAML)).toBe('protobuf');
    expect(toldSpecFormat('notes.proto', 'asyncapi: 3.0.0\n')).toBe('protobuf');
    expect(toldSpecFormat('notes.proto', '{"__schema": {}}')).toBe('protobuf');
    expect(toldSpecFormat('schema.graphql', OPENAPI_YAML)).toBe('graphql');
    expect(toldSpecFormat('schema.gql', '{"asyncapi": "3.0.0"}')).toBe('graphql');
    expect(toldSpecFormat('notes.proto', '')).toBe('protobuf');
    expect(toldSpecFormat('schema.graphql', '')).toBe('graphql');
  });

  it('is told nothing by an ending that is not the last, or by the word with no dot', () => {
    expect(toldSpecFormat('notes.proto.yaml', OPENAPI_YAML)).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.proto.bak', NOTES_PROTO)).toBe('openapi-3.1');
    expect(toldSpecFormat('schema.graphql.json', '{"openapi": "3.1.0"}')).toBe('openapi-3.1');
    expect(toldSpecFormat('proto', NOTES_PROTO)).toBe('openapi-3.1');
    expect(toldSpecFormat('graphql', NOTES_SDL)).toBe('openapi-3.1');
    expect(toldSpecFormat('notes.protobuf', NOTES_PROTO)).toBe('openapi-3.1');
    expect(toldSpecFormat('proto/notes.yaml', 'asyncapi: 3.0.0\n')).toBe('asyncapi');
    expect(toldSpecFormat('schema.graphql/index.json', '{"__schema": {}}')).toBe('graphql');
  });

  it('tells a JSON file by its text alone, whatever its name', () => {
    expect(toldSpecFormat('index.json', '{"openapi": "3.1.0"}')).toBe('openapi-3.1');
    expect(toldSpecFormat('index.json', '{"asyncapi": "3.0.0"}')).toBe('asyncapi');
    expect(toldSpecFormat('index.json', '{"__schema": {}}')).toBe('graphql');
  });
});
