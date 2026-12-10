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
 * under a parameter, a header and a content type, and inside a schema
 * wherever the dialect writes one. A reusable part of each kind stands
 * under its section. A keyword or a value of an object is no object,
 * and a place reached another way holds none.
 */

import { openApiHeldAt } from '@openheaders/ui/workbench/components/specs/openapi-places';
import { describe, expect, it } from 'vitest';

const held = (pointer: string) => openApiHeldAt(pointer.split(' '));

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

  it('is nothing for a keyword or a value of an object, and for a place reached another way', () => {
    expect(held('paths /notes get summary')).toBeNull();
    expect(held('paths /notes get parameters')).toBeNull();
    expect(held('paths /notes get responses')).toBeNull();
    expect(held('components schemas Note properties')).toBeNull();
    expect(held('components schemas Note required')).toBeNull();
    expect(held('components schemas')).toBeNull();
    expect(held('components securitySchemes bearerAuth')).toBeNull();
    expect(held('paths /notes get x-meta schema')).toBeNull();
    expect(held('paths')).toBeNull();
    expect(held('info')).toBeNull();
    expect(openApiHeldAt([])).toBeNull();
  });
});
