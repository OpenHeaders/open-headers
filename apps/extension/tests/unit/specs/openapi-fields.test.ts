/**
 * What a part of an OpenAPI text can say and does not yet, the sets its
 * fields take one of, and the text a field is first written with.
 *
 * Pins the contract: a part lists the keywords its kind says that it
 * does not, in its object's order — an operation, a parameter, a
 * server, a tag, a security scheme by the type it says; a part written
 * as a reference, a callback, a security requirement and a place that
 * is no part list none. A schema lists what a JSON Schema of its type
 * takes that it does not say, wherever it is written — a reusable one,
 * a property, a parameter's, a body's — less what the dialect of a 3.0
 * text has not; one whose type is a list of types lists nothing of a
 * type. A parameter and a header written in place, with no row of
 * their own, list their description and their one example — never that
 * a call must carry them, which their row ticks — and neither they nor
 * a reusable one list the example once they give examples by name. No
 * part and no schema lists that it is deprecated: a tick says that. A parameter lists how its value is
 * written out too: its style where the place it is carried in takes
 * more than one, the format's own for the place first. A parameter's
 * place, its style, a security scheme's type and where a key
 * is carried are each one of a set. A field is written as its part's
 * or its schema's last lines with its first value selected — under an
 * item of a list too, and under one whose only key stands on its mark —
 * and never where it is said already, in a text written in JSON, or for
 * a keyword its kind or its type does not say.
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
    expect(lacked('paths', '/notes', 'get')).toEqual(['requestBody', 'externalDocs']);
    expect(lacked('paths', '/notes/{noteId}', 'delete')).toEqual([
      'summary',
      'description',
      'requestBody',
      'externalDocs',
    ]);
    expect(lacked('components', 'parameters', 'limit')).toEqual(['required', 'style', 'explode', 'example']);
    expect(lacked('servers', '1')).toEqual(['variables']);
    expect(lacked('tags', '1')).toEqual(['externalDocs']);
    expect(lacked('components', 'responses', 'NotFound')).toEqual([]);
    expect(lacked('components', 'headers', 'RateLimitRemaining')).toEqual(['required', 'example']);
    // That a part is no longer to be used is no field: a tick says it.
    const operation = ['paths', '/notes', 'get'];
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: operation, keyword: 'deprecated' })).toBeNull();
  });

  it('is what a parameter and a header written in place say beside their name, less that a call must carry them, and no example once it gives examples either way', () => {
    const tag = ['paths', '/notes', 'get', 'parameters', '1'];
    const link = ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link'];
    const rest = ['style', 'explode'];
    expect(lacked(...tag)).toEqual([...rest, 'example']);
    expect(lacked(...link)).toEqual(['example']);
    // One written as a reference says what another says.
    expect(lacked('paths', '/notes', 'get', 'parameters', '0')).toEqual([]);
    expect(lacked('paths', '/notes', 'get', 'responses', '200', 'headers', 'X-RateLimit-Remaining')).toEqual([]);
    // Written as the item's last line, its value selected.
    const TAG =
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
    const one = written(NOTES_HTTP, tag, 'example') ?? '';
    expect(one).toBe(NOTES_HTTP.replace(TAG, `${TAG}          example: value\n`));
    expect(openApiLackedFields(readingOf(one), tag).map((field) => field.keyword)).toEqual(rest);
    // Examples by name are the other way to give them: one that names any takes the one with no name no more.
    const named = NOTES_HTTP.replace(TAG, `${TAG}          examples:\n            one:\n              value: a\n`);
    expect(openApiLackedFields(readingOf(named), tag).map((field) => field.keyword)).toEqual(rest);
    expect(planSpecField(named, 'openapi-3.1', 'yaml', { path: tag, keyword: 'example' })).toBeNull();
    const LIMIT = '        type: integer\n        default: 20\n';
    const reusable = NOTES_HTTP.replace(LIMIT, `${LIMIT}      examples:\n        few:\n          value: 5\n`);
    if (reusable === NOTES_HTTP) throw new Error('the fixture writes its parameter otherwise');
    const limit = ['components', 'parameters', 'limit'];
    expect(openApiLackedFields(readingOf(reusable), limit).map((field) => field.keyword)).toEqual([
      'required',
      'style',
      'explode',
    ]);
  });

  it('lists a parameter’s style by the place it is carried in, the format’s own first, and none where the place takes one', () => {
    const tag = ['paths', '/notes', 'get', 'parameters', '1'];
    const session = ['paths', '/notes', 'get', 'parameters', '2'];
    const noteId = ['components', 'parameters', 'noteId'];
    // A cookie takes one style: nothing to pick.
    expect(lacked(...session)).toEqual(['description', 'explode', 'example']);
    expect(openApiFieldValues(readingOf(), [...session, 'style'])).toBeNull();
    // In the query, and in the path: the set of each, as the format lists them.
    expect(openApiFieldValues(readingOf(), [...tag, 'style'])).toEqual([
      'form',
      'spaceDelimited',
      'pipeDelimited',
      'deepObject',
    ]);
    expect(openApiFieldValues(readingOf(), [...noteId, 'style'])).toEqual(['simple', 'label', 'matrix']);
    // True or false is the syntax's to say.
    expect(openApiFieldValues(readingOf(), [...tag, 'explode'])).toBeNull();
    // Each is first written with the style the format reads where none is said.
    const TAG =
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
    expect(written(NOTES_HTTP, tag, 'style')).toBe(NOTES_HTTP.replace(TAG, `${TAG}          style: form\n`));
    expect(written(NOTES_HTTP, tag, 'explode')).toBe(NOTES_HTTP.replace(TAG, `${TAG}          explode: true\n`));
    expect(written(NOTES_HTTP, noteId, 'style')).toContain('      style: simple\n');
    // That a call must carry one written in place is no field: its row ticks it, as it does that it is deprecated.
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: tag, keyword: 'required' })).toBeNull();
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: tag, keyword: 'deprecated' })).toBeNull();
  });

  it('is by the type a security scheme says: a bearer’s format, and a flow only where the scheme says none', () => {
    expect(lacked('components', 'securitySchemes', 'bearerAuth')).toEqual(['bearerFormat']);
    expect(lacked('components', 'securitySchemes', 'oauth2')).toEqual(['description']);
  });

  it('is the same for an operation a webhook or a reusable path item writes', () => {
    expect(lacked('webhooks', 'noteChanged', 'post')).toContain('operationId');
    expect(lacked('components', 'pathItems', 'me', 'get')).toEqual(['description', 'requestBody', 'externalDocs']);
  });

  it('is asked by the part’s row: an operation of a path written as a reference is the reusable item’s', () => {
    expect(lackedBy('operation:/me:get')).toEqual(['description', 'requestBody', 'externalDocs']);
    expect(lackedBy('server:0')).toEqual([]);
    expect(lackedBy('operation:/gone:get')).toEqual([]);
  });

  it('is its summary for an example a content type writes in place, and nothing for one it names by a reference', () => {
    const text = ['components', 'requestBodies', 'NoteInput', 'content', 'application/json', 'examples', 'text'];
    expect(lacked(...text)).toEqual([]);
    const bare = NOTES_HTTP.replace('              summary: A text note\n', '');
    if (bare === NOTES_HTTP) throw new Error('the fixture writes its example otherwise');
    expect(openApiLackedFields(readingOf(bare), text).map((field) => field.keyword)).toEqual(['summary']);
    // Written as the example's last line, its words selected.
    expect(written(bare, text, 'summary')).toBe(
      bare.replace(
        '              value:\n                title: Release checklist\n',
        '              value:\n                title: Release checklist\n              summary: Example summary\n',
      ),
    );
    const named = [
      'paths',
      '/notes',
      'get',
      'responses',
      '200',
      'content',
      'application/json',
      'examples',
      'firstPage',
    ];
    expect(lacked(...named)).toEqual([]);
    // A reusable example is a part: it says what its kind does.
    expect(lacked('components', 'examples', 'notePage')).toEqual(['description']);
  });

  it('is nothing for a part written as a reference, a callback, a requirement, or a place that is no part', () => {
    const text = NOTES_HTTP.replace(
      '    Unused:\n      type: object\n',
      "    Unused:\n      $ref: '#/components/schemas/Note'\n",
    );
    expect(openApiLackedFields(readingOf(text), ['components', 'schemas', 'Unused'])).toEqual([]);
    expect(lacked('components', 'callbacks', 'noteCreated')).toEqual([]);
    expect(lacked('security', '0')).toEqual([]);
    expect(lacked('paths', '/notes')).toEqual([]);
    expect(lacked('info')).toEqual([]);
    expect(lacked('paths', '/notes', 'get', 'responses')).toEqual([]);
  });
});

describe('what a schema of an OpenAPI text can also say', () => {
  const NOTE = ['components', 'schemas', 'Note'];
  const TITLE = [...NOTE, 'properties', 'title'];
  const OF_3_0 = NOTES_HTTP.replace('openapi: 3.1.0', 'openapi: 3.0.3');

  it('is what its type takes that it does not say, in the order its row reads them: a string, an array, an object', () => {
    expect(lacked(...TITLE)).toEqual([
      'description',
      'format',
      'const',
      'default',
      'enum',
      'minLength',
      'pattern',
      'examples',
    ]);
    // An array that says what its items are, and an object: a description, where it says none.
    expect(lacked(...NOTE, 'properties', 'tags')).toEqual(['description']);
    expect(lacked(...NOTE)).toEqual([]);
    expect(lacked('components', 'schemas', 'Unused')).toEqual(['description']);
    // That a schema is no longer to be used is no keyword offered: a tick says it.
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: TITLE, keyword: 'deprecated' })).toBeNull();
  });

  it('is asked wherever a schema is written: a parameter’s, a body’s under an operation, and by a schema’s row', () => {
    expect(lacked('components', 'parameters', 'limit', 'schema')).toEqual([
      'description',
      'format',
      'const',
      'enum',
      'minimum',
      'maximum',
      'examples',
    ]);
    expect(lacked('paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv', 'schema')).toContain('pattern');
    expect(lackedBy('schema:NoteId')).toEqual([
      'format',
      'const',
      'default',
      'enum',
      'minLength',
      'maxLength',
      'examples',
    ]);
  });

  it('offers a schema of a 3.0 text neither one value nor examples, which its dialect has not', () => {
    const keywords = openApiLackedFields(readingOf(OF_3_0), TITLE).map((field) => field.keyword);
    expect(keywords).toEqual(['description', 'format', 'default', 'enum', 'minLength', 'pattern']);
  });

  it('is nothing of a type for a schema whose type is a list, and nothing for one written as a reference or for data', () => {
    expect(lacked('components', 'schemas', 'NotePage', 'properties', 'nextCursor')).toEqual(['description']);
    expect(lacked(...NOTE, 'properties', 'id')).toEqual([]);
    // An example's value is data, whatever its keys say.
    expect(lacked('components', 'examples', 'notePage', 'value')).toEqual([]);
  });

  it('is written as the schema’s last lines, a value of its type selected, under an item of a list too', () => {
    expect(written(NOTES_HTTP, TITLE, 'format')).toBe(
      NOTES_HTTP.replace('          maxLength: 120\n', '          maxLength: 120\n          format: date-time\n'),
    );
    expect(written(NOTES_HTTP, TITLE, 'enum')).toContain(
      '          maxLength: 120\n          enum:\n            - value\n',
    );
    expect(written(NOTES_HTTP, ['components', 'parameters', 'limit', 'schema'], 'minimum')).toContain(
      '        default: 20\n        minimum: 0\n',
    );
    // A parameter an operation writes in place stands in a list: its schema takes the line under its own keys.
    expect(written(NOTES_HTTP, ['paths', '/notes', 'get', 'parameters', '1', 'schema'], 'format')).toContain(
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n            format: date-time\n        - name: session\n',
    );
    const plan = planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: TITLE, keyword: 'default' });
    if (plan === null) throw new Error('no plan for the keyword');
    const next = NOTES_HTTP.slice(0, plan.offset) + plan.text + NOTES_HTTP.slice(plan.offset);
    expect(next.slice(plan.selectionStart, plan.selectionEnd)).toBe('value');
    expect(openApiLackedFields(readingOf(next), TITLE).map((field) => field.keyword)).not.toContain('default');
  });

  it('has no plan for a keyword the schema says, one its type does not take, or one its text’s dialect has not', () => {
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: TITLE, keyword: 'maxLength' })).toBeNull();
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: TITLE, keyword: 'minimum' })).toBeNull();
    expect(planSpecField(OF_3_0, 'openapi-3.0', 'yaml', { path: TITLE, keyword: 'const' })).toBeNull();
    expect(planSpecField(OF_3_0, 'openapi-3.0', 'yaml', { path: TITLE, keyword: 'pattern' })).not.toBeNull();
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
      keyword: 'summary',
    });
    if (plan === null) throw new Error('no plan for the field');
    expect(plan.text).toBe('      summary: Operation summary\n');
    expect(NOTES_HTTP.slice(plan.offset - 40, plan.offset)).toContain('description: The note is deleted');
    const next = NOTES_HTTP.slice(0, plan.offset) + plan.text + NOTES_HTTP.slice(plan.offset);
    expect(next.slice(plan.selectionStart, plan.selectionEnd)).toBe('Operation summary');
    expect(openApiLackedFields(readingOf(next), ['paths', '/notes/{noteId}', 'delete'])).not.toContainEqual({
      path: ['paths', '/notes/{noteId}', 'delete'],
      keyword: 'summary',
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
    expect(
      planSpecField(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: operation, keyword: 'externalDocs' }),
    ).not.toBeNull();
    expect(planSpecField(NOTES_HTTP, 'openapi-3.1', 'json', { path: operation, keyword: 'externalDocs' })).toBeNull();
  });
});
