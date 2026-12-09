/**
 * What a part of an OpenAPI text can say and does not yet, the sets its
 * fields take one of, and the text a field is first written with.
 *
 * Pins the contract: a part lists the keywords its kind says that it
 * does not, in its object's order — an operation, a parameter, a
 * server, a tag, a security scheme by the type it says; a part written
 * as a reference, a schema, a callback, a security requirement and a
 * place that is no part list none. A parameter's place, a security
 * scheme's type and where a key is carried are each one of a set. A
 * field is written as its part's last lines with its first value
 * selected — under an item of a list too, and under one whose only key
 * stands on its mark — and never where the part says it already, in a
 * text written in JSON, or for a keyword its kind does not say.
 */

import { openApiFieldValues, openApiLackedFields } from '@openheaders/ui/workbench/components/specs/openapi-fields';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { planSpecField } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specPartFields } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  return readSpecCardSource(text, 'openapi-3.1', groups);
}

function readingOf(text = NOTES_HTTP) {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the fixture is no OpenAPI document');
  return document.reading;
}

const lacked = (...at: string[]) => openApiLackedFields(readingOf(), at).map((field) => field.keyword);
const lackedBy = (outlineKey: string) => specPartFields(sourceOf(NOTES_HTTP), outlineKey).map((field) => field.keyword);

function written(text: string, path: string[], keyword: string): string | null {
  const plan = planSpecField(text, 'openapi-3.1', 'yaml', { path, keyword });
  return plan === null ? null : text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
}

describe('what a part of an OpenAPI text can also say', () => {
  it('is what its kind says that it does not, in its object’s order: an operation, a parameter, a server, a tag', () => {
    expect(lacked('paths', '/notes', 'get')).toEqual(['requestBody', 'deprecated', 'externalDocs']);
    expect(lacked('paths', '/notes/{noteId}', 'delete')).toEqual([
      'summary',
      'description',
      'requestBody',
      'deprecated',
      'externalDocs',
    ]);
    expect(lacked('components', 'parameters', 'limit')).toEqual(['required', 'deprecated', 'example']);
    expect(lacked('servers', '1')).toEqual(['variables']);
    expect(lacked('tags', '1')).toEqual(['externalDocs']);
    expect(lacked('components', 'responses', 'NotFound')).toEqual([]);
    expect(lacked('components', 'headers', 'RateLimitRemaining')).toEqual(['required', 'deprecated']);
  });

  it('is by the type a security scheme says: a bearer’s format, and a flow only where the scheme says none', () => {
    expect(lacked('components', 'securitySchemes', 'bearerAuth')).toEqual(['bearerFormat']);
    expect(lacked('components', 'securitySchemes', 'oauth2')).toEqual(['description']);
  });

  it('is the same for an operation a webhook or a reusable path item writes', () => {
    expect(lacked('webhooks', 'noteChanged', 'post')).toContain('operationId');
    expect(lacked('components', 'pathItems', 'me', 'get')).toEqual([
      'description',
      'requestBody',
      'deprecated',
      'externalDocs',
    ]);
  });

  it('is asked by the part’s row: an operation of a path written as a reference is the reusable item’s', () => {
    expect(lackedBy('operation:/me:get')).toEqual(['description', 'requestBody', 'deprecated', 'externalDocs']);
    expect(lackedBy('server:0')).toEqual([]);
    expect(lackedBy('operation:/gone:get')).toEqual([]);
  });

  it('is nothing for a part written as a reference, a schema, a callback, a requirement, or a place that is no part', () => {
    const text = NOTES_HTTP.replace(
      '    Unused:\n      type: object\n',
      "    Unused:\n      $ref: '#/components/schemas/Note'\n",
    );
    expect(openApiLackedFields(readingOf(text), ['components', 'schemas', 'Unused'])).toEqual([]);
    expect(lacked('components', 'schemas', 'Note')).toEqual([]);
    expect(lacked('components', 'callbacks', 'noteCreated')).toEqual([]);
    expect(lacked('security', '0')).toEqual([]);
    expect(lacked('paths', '/notes')).toEqual([]);
    expect(lacked('info')).toEqual([]);
    expect(lacked('paths', '/notes', 'get', 'responses')).toEqual([]);
  });
});

describe('the values a field of an OpenAPI part takes', () => {
  const valuesAt = (...at: string[]) => openApiFieldValues(readingOf(), at);

  it('are one of a set for a parameter’s place and a security scheme’s type', () => {
    expect(valuesAt('components', 'parameters', 'limit', 'in')).toEqual(['path', 'query', 'header', 'cookie']);
    expect(valuesAt('components', 'securitySchemes', 'bearerAuth', 'type')).toEqual([
      'apiKey',
      'http',
      'mutualTLS',
      'oauth2',
      'openIdConnect',
    ]);
  });

  it('are where a key is carried, for a scheme that asks for a key, and no set for a scheme of another type', () => {
    const text = NOTES_HTTP.replace(
      '      type: http\n      scheme: bearer\n',
      '      type: apiKey\n      name: X-Key\n      in: header\n',
    );
    const at = ['components', 'securitySchemes', 'bearerAuth', 'in'];
    expect(openApiFieldValues(readingOf(text), at)).toEqual(['query', 'header', 'cookie']);
    expect(valuesAt(...at)).toBeNull();
  });

  it('are no set for any other field, or for a place that is no field of a part', () => {
    expect(valuesAt('paths', '/notes', 'get', 'summary')).toBeNull();
    expect(valuesAt('components', 'parameters', 'limit', 'schema', 'type')).toBeNull();
    expect(valuesAt('info', 'title')).toBeNull();
  });
});

describe('a field written into a part of an OpenAPI text', () => {
  it('is the part’s last lines, with its first value selected', () => {
    const plan = planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', {
      path: ['paths', '/notes/{noteId}', 'delete'],
      keyword: 'deprecated',
    });
    if (plan === null) throw new Error('no plan for the field');
    expect(plan.text).toBe('      deprecated: true\n');
    expect(NOTES_HTTP.slice(plan.offset - 40, plan.offset)).toContain('description: The note is deleted');
    const next = NOTES_HTTP.slice(0, plan.offset) + plan.text + NOTES_HTTP.slice(plan.offset);
    expect(next.slice(plan.selectionStart, plan.selectionEnd)).toBe('true');
    expect(openApiLackedFields(readingOf(next), ['paths', '/notes/{noteId}', 'delete'])).not.toContainEqual({
      path: ['paths', '/notes/{noteId}', 'delete'],
      keyword: 'deprecated',
    });
  });

  it('is written under an item of a list, beside the keys the item says', () => {
    expect(written(NOTES_HTTP, ['servers', '1'], 'variables')).toBe(
      NOTES_HTTP.replace(
        '    description: Local playground\n',
        '    description: Local playground\n    variables:\n      newVariable:\n        default: value\n',
      ),
    );
    // An item whose only key stands on its mark: the field is written under that key, as no item of its own.
    const one = 'openapi: 3.1.0\ntags:\n  - name: notes\npaths: {}\n';
    expect(written(one, ['tags', '0'], 'description')).toBe(
      'openapi: 3.1.0\ntags:\n  - name: notes\n    description: Tag description\npaths: {}\n',
    );
  });

  it('is written by the type a security scheme says', () => {
    expect(written(NOTES_HTTP, ['components', 'securitySchemes', 'bearerAuth'], 'bearerFormat')).toContain(
      '      description: A token from the sign-in\n      bearerFormat: JWT\n',
    );
    expect(
      planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', {
        path: ['components', 'securitySchemes', 'bearerAuth'],
        keyword: 'openIdConnectUrl',
      }),
    ).toBeNull();
  });

  it('has no plan for a field the part says, a keyword its kind does not say, a place that is no part, or a text in JSON', () => {
    const operation = ['paths', '/notes', 'get'];
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: operation, keyword: 'summary' })).toBeNull();
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: operation, keyword: 'address' })).toBeNull();
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: ['info'], keyword: 'description' })).toBeNull();
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'json', { path: operation, keyword: 'deprecated' })).toBeNull();
  });
});
