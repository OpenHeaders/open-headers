/**
 * specOutlineSymbols — a spec's parts as the names Go to symbol lists:
 * groups dissolve into their parts, an OpenAPI operation reads as its
 * method and path beside its path, and every part points at its place
 * in the text.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { type SpecSymbol, specOutlineSymbols } from '@openheaders/ui/workbench/components/specs/spec-symbols';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';

const OPENAPI_YAML = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io
tags:
  - name: notes
paths:
  /notes:
    get:
      summary: List notes
    post: {}
components:
  schemas:
    Note:
      type: object
  securitySchemes:
    bearer:
      type: http
security:
  - bearer: []
`;

function symbolsOf(text: string, format: SpecFormat): SpecSymbol[] {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the fixture does not parse');
  return specOutlineSymbols(groups);
}

const shape = (symbols: readonly SpecSymbol[]): unknown[] =>
  symbols.map((symbol) => ({
    name: symbol.name,
    detail: symbol.detail,
    kind: symbol.kind,
    ...(symbol.children.length > 0 ? { children: shape(symbol.children) } : {}),
  }));

describe('specOutlineSymbols', () => {
  it('lists the parts of an OpenAPI text, groups dissolved', () => {
    expect(shape(symbolsOf(OPENAPI_YAML, 'openapi-3.1'))).toEqual([
      { name: 'https://api.openheaders.io', detail: '', kind: 'server' },
      { name: 'notes', detail: '', kind: 'tag' },
      { name: '/notes', detail: '', kind: 'path' },
      { name: 'GET /notes', detail: 'List notes', kind: 'operation' },
      { name: 'POST /notes', detail: '', kind: 'operation' },
      { name: 'Note', detail: '', kind: 'schema' },
      { name: 'bearer', detail: '', kind: 'securityScheme' },
      { name: 'bearer', detail: '', kind: 'securityRequirement' },
    ]);
  });

  it('points every part at its place in the text', () => {
    const symbols = symbolsOf(OPENAPI_YAML, 'openapi-3.1');
    const path = symbols.find((symbol) => symbol.kind === 'path');
    const operation = symbols.find((symbol) => symbol.kind === 'operation');
    const schema = symbols.find((symbol) => symbol.kind === 'schema');
    expect(OPENAPI_YAML.slice(path?.offset, path?.end)).toMatch(/^\/notes:\n {4}get:[\s\S]*post: \{\}\n$/);
    expect(OPENAPI_YAML.slice(operation?.offset).startsWith('get:')).toBe(true);
    expect(OPENAPI_YAML.slice(schema?.offset).startsWith('Note:')).toBe(true);
  });

  it('lists the same parts when the text is JSON', () => {
    const json = JSON.stringify(
      {
        openapi: '3.1.0',
        info: { title: 'Notes API', version: '1.0.0' },
        paths: { '/notes': { get: { summary: 'List notes' } } },
        components: { schemas: { Note: { type: 'object' } } },
      },
      null,
      2,
    );
    const symbols = symbolsOf(json, 'openapi-3.1');
    expect(shape(symbols)).toEqual([
      { name: '/notes', detail: '', kind: 'path' },
      { name: 'GET /notes', detail: 'List notes', kind: 'operation' },
      { name: 'Note', detail: '', kind: 'schema' },
    ]);
    expect(json.slice(symbols[2].offset).startsWith('"Note"')).toBe(true);
  });

  it('names a webhook’s operation by its method and the webhook, beside it, and a reusable part by its name', () => {
    const text = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
webhooks:
  noteChanged:
    post:
      summary: A note changed
components:
  responses:
    NotFound:
      description: No such note
`;
    expect(shape(symbolsOf(text, 'openapi-3.1'))).toEqual([
      { name: 'noteChanged', detail: '', kind: 'webhook' },
      { name: 'POST noteChanged', detail: 'A note changed', kind: 'operation' },
      { name: 'NotFound', detail: '', kind: 'component' },
    ]);
  });

  it('lists a Protobuf text by service, call and message, a part with no end spanning none', () => {
    const proto = `syntax = "proto3";
package notes.v1;

service Notes {
  rpc List (ListRequest) returns (ListReply);
}

message ListRequest {}
message ListReply {}
`;
    const symbols = symbolsOf(proto, 'protobuf');
    expect(shape(symbols)).toEqual([
      { name: 'notes.v1', detail: '', kind: 'package' },
      { name: 'Notes', detail: '', kind: 'service', children: [{ name: 'List', detail: '', kind: 'rpc' }] },
      { name: 'ListRequest', detail: '', kind: 'message' },
      { name: 'ListReply', detail: '', kind: 'message' },
    ]);
    expect(symbols.every((symbol) => symbol.end === undefined)).toBe(true);
  });

  it('lists a GraphQL schema by type, a field beside its declared type', () => {
    const sdl = `type Query {
  note(id: ID!): Note
}

type Note {
  id: ID!
}
`;
    const symbols = symbolsOf(sdl, 'graphql');
    const note = symbols.find((symbol) => symbol.name === 'Note');
    expect(note?.kind).toBe('type');
    expect(shape(note?.children ?? [])).toEqual([{ name: 'id', detail: 'ID!', kind: 'field' }]);
    expect(sdl.slice(note?.offset).startsWith('type Note')).toBe(true);
  });

  it('lists nothing for a text with no parts', () => {
    expect(symbolsOf('openapi: 3.1.0\n', 'openapi-3.1')).toEqual([]);
  });
});
