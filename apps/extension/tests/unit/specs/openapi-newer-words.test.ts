/**
 * The words an OpenAPI 3.2 text says more — what the hover says of each
 * keyword, and what a part of the text is offered to say.
 *
 * Pins the contract: every keyword a 3.2 text has more is said by the
 * hover in a 3.2 text, and in a 3.1 text as that text reads it — not at
 * all, or as the keyword every part says. A part of a 3.2 text is
 * offered what its kind says more, in its object's order: a server its
 * name, a tag its summary, its parent and its kind, a response its
 * summary, an example the two ways more it says its value, a scheme of
 * OAuth 2.0 where its server's metadata is read; a parameter's place
 * can be the whole query string, which is offered the content type it
 * says its value under, and a cookie's value can be written out the
 * cookie's own way. A server's first name is one no server goes by; a
 * tag's first parent is the first tag it can stand under, and a tag no
 * other can hold is offered none. The same text declared as 3.1 is
 * offered none of it.
 */

import {
  type AnnotatedSpecFormat,
  lookupSpecAnnotation,
} from '@openheaders/ui/workbench/components/specs/openapi-annotations';
import { openApiFieldValues, openApiLackedFields } from '@openheaders/ui/workbench/components/specs/openapi-fields';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { planSpecField } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { ORDER_SIGN_IN_31, ORDER_SIGN_IN_32 } from '../../__fixtures__/openapi-order-sign-in';

function readingOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  const { document } = readSpecCardSource(text, 'openapi-3.1', groups);
  if (document?.format !== 'openapi') throw new Error('the fixture is no OpenAPI document');
  return document.reading;
}

const lackedIn = (text: string, ...at: string[]) =>
  openApiLackedFields(readingOf(text), at).map((field) => field.keyword);
const lacked = (...at: string[]) => lackedIn(ORDER_SIGN_IN_32, ...at);
const lackedBefore = (...at: string[]) => lackedIn(ORDER_SIGN_IN_31, ...at);

function written(text: string, path: string[], keyword: string): string | null {
  const plan = planSpecField(text, 'openapi-3.1', 'yaml', { path, keyword });
  return plan === null ? null : text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
}

const hover = (format: AnnotatedSpecFormat, ...path: (string | number)[]) => lookupSpecAnnotation(path, format);

const SCHEME = ['components', 'securitySchemes', 'device'];
const BODY = ['paths', '/orders', 'get', 'responses', '200', 'content', 'application/jsonl'];
const GENERIC_SUMMARY = 'A short summary of this element.';
const FOUR_PLACES = 'The location of the parameter. Possible values are "query", "header", "path" or "cookie".';

describe('what the hover says of a keyword a 3.2 text has more', () => {
  it('is its own description, for every one of them', () => {
    const said = (...path: (string | number)[]) => hover('openapi-3.2', ...path);
    expect(said('$self')).toContain('self-assigned URI of this document');
    expect(said('servers', 0, 'name')).toBe('An optional unique string to refer to the host designated by the URL.');
    expect(said('tags', 1, 'summary')).toBe('A short summary of the tag, used for display purposes.');
    expect(said('tags', 1, 'parent')).toContain('The name of a tag that this tag is nested under.');
    expect(said('tags', 1, 'kind')).toContain('A machine-readable string to categorize what sort of tag it is.');
    expect(said('paths', '/orders', 'get', 'parameters', 0, 'in')).toContain('"querystring"');
    expect(said('components', 'parameters', 'Filter', 'in')).toContain('"querystring"');
    expect(said('paths', '/orders', 'get', 'responses', '200', 'summary')).toBe(
      'A short summary of the meaning of the response.',
    );
    expect(said(...BODY, 'itemSchema')).toBe('A schema describing each item within a sequential media type.');
    expect(said(...BODY, 'prefixEncoding')).toContain('An array of positional encoding information.');
    expect(said(...BODY, 'itemEncoding')).toContain('encoding information for multiple array items');
    expect(said('components', 'mediaTypes')).toBe('An object to hold reusable Media Type Objects.');
    expect(said('components', 'mediaTypes', 'OneOrder', 'itemSchema')).toBe(
      'A schema describing each item within a sequential media type.',
    );
    expect(said('components', 'mediaTypes', 'OneOrder', 'schema')).toContain('The schema defining the content');
    expect(said('components', 'examples', 'OneOrder', 'dataValue')).toContain('An example of the data structure');
    expect(said('components', 'examples', 'OneOrder', 'serializedValue')).toContain('serialized form of the value');
    expect(said('components', 'schemas', 'Pet', 'discriminator', 'defaultMapping')).toContain(
      'when the discriminating property is not present',
    );
    expect(said('components', 'schemas', 'Pet', 'properties', 'body', 'xml', 'nodeType')).toContain(
      'One of element, attribute, text, cdata, or none',
    );
    expect(said(...SCHEME, 'oauth2MetadataUrl')).toContain('OAuth2 authorization server metadata');
    expect(said(...SCHEME, 'deprecated')).toContain('Declares this security scheme to be deprecated.');
    expect(said(...SCHEME, 'flows', 'deviceAuthorization')).toBe(
      'Configuration for the OAuth Device Authorization flow.',
    );
    expect(said(...SCHEME, 'flows', 'deviceAuthorization', 'deviceAuthorizationUrl')).toContain(
      'The device authorization URL to be used for this flow.',
    );
  });

  it('is nothing in a text of an older version, or what the keyword says of every part', () => {
    for (const format of ['openapi-3.0', 'openapi-3.1'] as const) {
      const said = (...path: (string | number)[]) => hover(format, ...path);
      expect(said('$self')).toBeNull();
      expect(said('servers', 0, 'name')).toBeNull();
      expect(said('tags', 1, 'parent')).toBeNull();
      expect(said('tags', 1, 'kind')).toBeNull();
      expect(said('tags', 1, 'summary')).toBe(GENERIC_SUMMARY);
      expect(said('paths', '/orders', 'get', 'responses', '200', 'summary')).toBe(GENERIC_SUMMARY);
      expect(said('paths', '/orders', 'get', 'parameters', 0, 'in')).toBe(FOUR_PLACES);
      expect(said(...BODY, 'itemSchema')).toBeNull();
      expect(said(...BODY, 'prefixEncoding')).toBeNull();
      expect(said(...BODY, 'itemEncoding')).toBeNull();
      expect(said('components', 'mediaTypes')).toBeNull();
      expect(said('components', 'mediaTypes', 'OneOrder', 'itemSchema')).toBeNull();
      expect(said('components', 'examples', 'OneOrder', 'dataValue')).toBeNull();
      expect(said('components', 'examples', 'OneOrder', 'serializedValue')).toBeNull();
      expect(said('components', 'schemas', 'Pet', 'discriminator', 'defaultMapping')).toBeNull();
      expect(said('components', 'schemas', 'Pet', 'properties', 'body', 'xml', 'nodeType')).toBeNull();
      expect(said(...SCHEME, 'oauth2MetadataUrl')).toBeNull();
      expect(said(...SCHEME, 'deprecated')).toBeNull();
      expect(said(...SCHEME, 'flows', 'deviceAuthorization')).toBeNull();
      expect(said(...SCHEME, 'flows', 'deviceAuthorization', 'deviceAuthorizationUrl')).toBeNull();
    }
  });
});

describe('what a part of a 3.2 text is offered to say more', () => {
  it('is its kind’s, in its object’s order: a server, a tag, a response, an example, a scheme', () => {
    expect(lacked('servers', '1')).toEqual(['description', 'name', 'variables']);
    expect(lacked('servers', '0')).toEqual(['description', 'variables']);
    expect(lacked('tags', '2')).toEqual(['summary', 'description', 'externalDocs', 'parent', 'kind']);
    expect(lacked('tags', '1')).toEqual(['summary', 'description', 'externalDocs', 'kind']);
    expect(lacked('components', 'responses', 'Orders')).toEqual(['summary', 'content']);
    expect(lacked('components', 'examples', 'OneOrder')).toEqual([
      'description',
      'dataValue',
      'serializedValue',
      'value',
    ]);
    // What a call carries stands beside the data, and apart from `value`.
    expect(lacked('components', 'examples', 'SentOrder')).toEqual(['summary', 'description', 'dataValue']);
    expect(lacked('components', 'securitySchemes', 'client')).toEqual(['description', 'oauth2MetadataUrl']);
    expect(lacked('components', 'securitySchemes', 'device')).toEqual(['description']);
    // That a scheme is no longer to be used is no field: a tick says it.
    expect(lacked('components', 'securitySchemes', 'legacy')).toEqual(['description', 'bearerFormat']);
  });

  it('is, for a parameter, the whole query string as its place, the content type that place says its value under, and a cookie’s own style', () => {
    const reading = readingOf(ORDER_SIGN_IN_32);
    expect(openApiFieldValues(reading, ['components', 'parameters', 'Limit', 'in'])).toEqual([
      'path',
      'query',
      'querystring',
      'header',
      'cookie',
    ]);
    expect(lacked('components', 'parameters', 'Filter')).toEqual(['description', 'required', 'content', 'example']);
    expect(lacked('components', 'parameters', 'Limit')).toEqual([
      'description',
      'required',
      'style',
      'explode',
      'example',
    ]);
    const cookie = ['paths', '/orders', 'get', 'parameters', '0'];
    expect(lacked(...cookie)).toEqual(['description', 'style', 'explode', 'example']);
    expect(openApiFieldValues(reading, [...cookie, 'style'])).toEqual(['form', 'cookie']);
  });

  it('is first written with a name no server goes by, the first tag a tag can stand under, and the words of its kind', () => {
    expect(written(ORDER_SIGN_IN_32, ['servers', '1'], 'name')).toBe(
      ORDER_SIGN_IN_32.replace(
        '  - url: https://staging.openheaders.io\n',
        '  - url: https://staging.openheaders.io\n    name: new-server\n',
      ),
    );
    const taken = ORDER_SIGN_IN_32.replace('    name: production\n', '    name: new-server\n');
    expect(written(taken, ['servers', '1'], 'name')).toContain(
      '  - url: https://staging.openheaders.io\n    name: new-server-2\n',
    );
    expect(written(ORDER_SIGN_IN_32, ['tags', '2'], 'parent')).toContain('  - name: beta\n    parent: orders\n');
    // A tag stands under none it holds: `orders` holds `returns`.
    expect(written(ORDER_SIGN_IN_32, ['tags', '0'], 'parent')).toContain('  - name: orders\n    parent: beta\n');
    expect(written(ORDER_SIGN_IN_32, ['tags', '2'], 'kind')).toContain('  - name: beta\n    kind: nav\n');
    expect(written(ORDER_SIGN_IN_32, ['tags', '2'], 'summary')).toContain('  - name: beta\n    summary: Tag summary\n');
    expect(written(ORDER_SIGN_IN_32, ['components', 'responses', 'Orders'], 'summary')).toContain(
      '      description: The orders\n      summary: Response summary\n',
    );
    expect(written(ORDER_SIGN_IN_32, ['components', 'examples', 'OneOrder'], 'dataValue')).toContain(
      '      summary: One order\n      dataValue: value\n',
    );
    expect(written(ORDER_SIGN_IN_32, ['components', 'parameters', 'Filter'], 'content')).toContain(
      '      in: querystring\n      content:\n        application/x-www-form-urlencoded:\n          schema:\n            type: object\n',
    );
    expect(written(ORDER_SIGN_IN_32, ['components', 'securitySchemes', 'client'], 'oauth2MetadataUrl')).toContain(
      '      oauth2MetadataUrl: https://openheaders.com/.well-known/oauth-authorization-server\n',
    );
  });

  it('is no parent for a tag no other tag of the text can hold', () => {
    const alone = ORDER_SIGN_IN_32.replace('  - name: returns\n    parent: orders\n  - name: beta\n', '');
    expect(alone).not.toBe(ORDER_SIGN_IN_32);
    expect(lackedIn(alone, 'tags', '0')).toEqual(['summary', 'description', 'externalDocs', 'kind']);
    expect(written(alone, ['tags', '0'], 'parent')).toBeNull();
  });
});

describe('what a part of the same text declared as 3.1 is offered', () => {
  it('is none of it', () => {
    expect(lackedBefore('servers', '1')).toEqual(['description', 'variables']);
    expect(lackedBefore('tags', '2')).toEqual(['description', 'externalDocs']);
    expect(lackedBefore('components', 'responses', 'Orders')).toEqual(['content']);
    expect(lackedBefore('components', 'examples', 'OneOrder')).toEqual(['description', 'value']);
    expect(lackedBefore('components', 'securitySchemes', 'client')).toEqual(['description']);
    expect(lackedBefore('paths', '/orders', 'get', 'parameters', '0')).toEqual(['description', 'explode', 'example']);
    const reading = readingOf(ORDER_SIGN_IN_31);
    expect(openApiFieldValues(reading, ['components', 'parameters', 'Limit', 'in'])).toEqual([
      'path',
      'query',
      'header',
      'cookie',
    ]);
    expect(openApiFieldValues(reading, ['paths', '/orders', 'get', 'parameters', '0', 'style'])).toBeNull();
    expect(written(ORDER_SIGN_IN_31, ['servers', '1'], 'name')).toBeNull();
    expect(written(ORDER_SIGN_IN_31, ['tags', '2'], 'parent')).toBeNull();
    expect(written(ORDER_SIGN_IN_31, ['components', 'securitySchemes', 'client'], 'oauth2MetadataUrl')).toBeNull();
  });
});
