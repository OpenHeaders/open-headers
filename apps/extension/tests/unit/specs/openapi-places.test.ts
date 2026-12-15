/**
 * What stands at a place of an OpenAPI document, by the way the format
 * itself leads there.
 *
 * Pins the contract: a path, a webhook and a reusable path item are
 * path items, and so is what a callback writes under an address; a path
 * item holds its operations and its parameters; an operation its
 * parameters, its request body, its responses and its callbacks; a
 * response its headers and a body under each content type, as a request
 * body and a parameter offered by content type do; a schema stands
 * under a parameter, a header and a content type — its whole body's,
 * and each item's of a body that is a sequence — and inside a schema
 * wherever the dialect writes one; an example stands by its name under
 * a content type, a parameter and a header, and a link under a
 * response. A reusable part of each kind stands under its section, a
 * security scheme among them, which holds none of these. A
 * keyword or a value of an object is no object, what an example says is
 * data, and a place reached another way holds none. A map says what
 * every entry of it is, whatever name the entry goes by, and a place
 * that is no map of such entries says none.
 */

import {
  openApiHeldAt,
  openApiHeldUnder,
  openApiOperationHolder,
} from '@openheaders/ui/workbench/components/specs/openapi-places';
import { describe, expect, it } from 'vitest';

const held = (pointer: string) => openApiHeldAt(pointer.split(' '));
const under = (pointer: string) => openApiHeldUnder(pointer.split(' '));

describe('what stands at a place of an OpenAPI document', () => {
  it('is a path item for a path, a webhook, a reusable one and what a callback writes under an address', () => {
    expect(held('paths /notes')).toBe('pathItem');
    expect(held('webhooks noteChanged')).toBe('pathItem');
    expect(held('components pathItems me')).toBe('pathItem');
    expect(held('paths /notes post callbacks created {$url}')).toBe('pathItem');
    expect(held('components callbacks noteCreated {$url}')).toBe('pathItem');
  });

  it('is an operation under a path item by its verb, and a parameter by its place in either’s list', () => {
    expect(held('paths /notes get')).toBe('operation');
    expect(held('components pathItems me get')).toBe('operation');
    expect(held('components callbacks noteCreated {$url} post')).toBe('operation');
    expect(held('paths /notes/{noteId} parameters 0')).toBe('parameter');
    expect(held('paths /notes get parameters 1')).toBe('parameter');
    expect(held('components parameters limit')).toBe('parameter');
  });

  it('is an operation under `query`, and under a method of the path item’s other methods', () => {
    expect(held('paths /notes query')).toBe('operation');
    expect(held('paths /notes additionalOperations COPY')).toBe('operation');
    expect(held('paths /notes additionalOperations COPY responses 200')).toBe('response');
    expect(held('paths /notes additionalOperations COPY parameters 0')).toBe('parameter');
    // The map is no operation, nor is an entry under a method the path item has a verb for.
    expect(held('paths /notes additionalOperations')).toBeNull();
    expect(held('paths /notes additionalOperations POST')).toBeNull();
    expect(under('paths /notes additionalOperations')).toBe('operation');
    // A reusable path item may go by that very name: the way is walked from the root.
    expect(held('components pathItems additionalOperations get')).toBe('operation');
  });

  it('says the path item an operation is written under, however many names lead to the operation', () => {
    const holder = (pointer: string) => openApiOperationHolder(pointer.split(' '));
    expect(holder('paths /notes get')).toEqual(['paths', '/notes']);
    expect(holder('paths /notes additionalOperations COPY')).toEqual(['paths', '/notes']);
    expect(holder('components pathItems additionalOperations get')).toEqual([
      'components',
      'pathItems',
      'additionalOperations',
    ]);
    expect(holder('paths /notes')).toBeNull();
    expect(holder('paths /notes get responses 200')).toBeNull();
  });

  it('is what an operation holds: its request body, a response by its status, a callback by its name', () => {
    expect(held('paths /notes post requestBody')).toBe('requestBody');
    expect(held('components requestBodies NoteInput')).toBe('requestBody');
    expect(held('paths /notes get responses 200')).toBe('response');
    expect(held('components responses NotFound')).toBe('response');
    expect(held('paths /notes post callbacks created')).toBe('callback');
    expect(held('components callbacks noteCreated')).toBe('callback');
  });

  it('is a header under a response, and a content type under whatever carries a body', () => {
    expect(held('paths /notes get responses 200 headers Link')).toBe('header');
    expect(held('components headers RateLimitRemaining')).toBe('header');
    expect(held('paths /notes get responses 200 content application/json')).toBe('mediaType');
    expect(held('components requestBodies NoteInput content application/xml')).toBe('mediaType');
    expect(held('components parameters filter content application/json')).toBe('mediaType');
  });

  it('is a schema under a parameter, a header and a content type, and wherever one is written inside a schema', () => {
    expect(held('components schemas Note')).toBe('schema');
    expect(held('components parameters limit schema')).toBe('schema');
    expect(held('paths /notes get responses 200 headers Link schema')).toBe('schema');
    expect(held('paths /notes get responses 200 content application/json schema')).toBe('schema');
    expect(held('components schemas Note properties tags items')).toBe('schema');
    expect(held('components schemas Note allOf 0 properties id')).toBe('schema');
  });

  it('is a schema under a content type for each item of a body that is a sequence, and inside it', () => {
    expect(held('paths /notes get responses 200 content application/jsonl itemSchema')).toBe('schema');
    expect(held('components requestBodies NoteInput content application/jsonl itemSchema properties id')).toBe(
      'schema',
    );
    // A parameter and a header say one schema, and what an example says is data.
    expect(held('components parameters limit itemSchema')).toBeNull();
    expect(held('components examples notePage value itemSchema')).toBeNull();
  });

  it('is an example by its name under a content type, a parameter and a header, and a link under a response', () => {
    expect(held('paths /notes get responses 200 content application/json examples firstPage')).toBe('example');
    expect(held('components parameters limit examples small')).toBe('example');
    expect(held('components headers RateLimitRemaining examples low')).toBe('example');
    expect(held('components examples notePage')).toBe('example');
    expect(held('paths /notes post responses 201 links readCreatedNote')).toBe('link');
    expect(held('components links readNote')).toBe('link');
    expect(held('components securitySchemes bearerAuth')).toBe('securityScheme');
    // What an example says is data, and the one example a content type writes itself has no name.
    expect(held('components examples notePage value schema')).toBeNull();
    expect(held('paths /notes get responses 200 content application/json example')).toBeNull();
    expect(held('paths /notes post requestBody examples text')).toBeNull();
  });

  it('is nothing for a keyword or a value of an object, and for a place reached another way', () => {
    expect(held('paths /notes get summary')).toBeNull();
    expect(held('paths /notes get parameters')).toBeNull();
    expect(held('paths /notes get responses')).toBeNull();
    expect(held('components schemas Note properties')).toBeNull();
    expect(held('components schemas Note required')).toBeNull();
    expect(held('components schemas')).toBeNull();
    expect(held('components securitySchemes')).toBeNull();
    expect(held('components securitySchemes oauth2 flows')).toBeNull();
    expect(held('components securitySchemes oauth2 flows authorizationCode')).toBeNull();
    expect(held('paths /notes get x-meta schema')).toBeNull();
    expect(held('paths')).toBeNull();
    expect(held('info')).toBeNull();
    expect(openApiHeldAt([])).toBeNull();
  });
});

describe('what every entry of a map of an OpenAPI document is', () => {
  it('is what the map lists, whatever name an entry goes by', () => {
    expect(under('paths /notes get responses')).toBe('response');
    expect(under('components responses')).toBe('response');
    expect(under('paths /notes get responses 200 content')).toBe('mediaType');
    expect(under('paths /notes get responses 200 headers')).toBe('header');
    expect(under('paths')).toBe('pathItem');
    expect(under('components schemas')).toBe('schema');
  });

  it('is nothing for a place that is no map of such entries', () => {
    expect(under('paths /notes get')).toBeNull();
    expect(under('paths /notes get responses 200')).toBeNull();
    expect(under('paths /notes get summary')).toBeNull();
    expect(under('info')).toBeNull();
    expect(openApiHeldUnder([])).toBeNull();
  });
});
