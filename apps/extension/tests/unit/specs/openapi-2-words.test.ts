/**
 * The words of an OpenAPI 2.0 text — what a part of it is offered to
 * say, the sets its fields take one of, and what the hover says of its
 * keywords.
 *
 * Pins the contract: a 2.0 text is read by its own rules, asked by the
 * version it declares under `swagger`. A part is offered what a 2.0
 * part says and nothing a newer text's alone does: an operation no
 * body of its own, a tag neither a summary nor a parent, a response its
 * schema and no content. A parameter and a header are offered what
 * their own type takes — in the text's dialect, which has no one value
 * and no list of examples — and neither a style nor an example; one
 * that is the whole body says a schema. A reusable part is known where
 * the text keeps it. A security scheme is one of three types, carries
 * a key in the query or a header, and names its one flow of itself,
 * with what that flow asks. The hover says a 2.0 keyword by the 2.0
 * text's own sentence, and nothing of a keyword only a newer text has.
 * A line a card draws under one of the text's keywords reads in a word:
 * the base path, the schemes, the content types of a request and of a
 * response, where a parameter or a key is carried, that a body is
 * required, and a flow's addresses in the request editor's own words;
 * the press at a form's foot says it writes a field.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { factWord } from '@openheaders/ui/workbench/components/panels/spec-preview/spec-card-words';
import {
  annotatedFormatOf,
  lookupSpecAnnotation,
} from '@openheaders/ui/workbench/components/specs/openapi-annotations';
import { openApiFieldValues, openApiLackedFields } from '@openheaders/ui/workbench/components/specs/openapi-fields';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecDocSegment } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { planSpecField } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specPartFields } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { anotherItemText } from '@openheaders/ui/workbench/components/specs/visual/spec-entry-words';
import { describe, expect, it } from 'vitest';
import { NOTES_20 } from '../../__fixtures__/openapi-notes-20';

const LIST_NOTES = ['paths', '/notes', 'get'];
const WRITE_NOTE = ['paths', '/notes', 'post'];
const ATTACH = ['paths', '/notes/{id}/file', 'post'];

/** A 2.0 text whose parts say the least a part can. */
const BARE = `swagger: '2.0'
info:
  title: Words
  version: 1.0.0
paths:
  /notes:
    get:
      responses:
        '200':
          description: OK
responses:
  Gone:
    description: Gone
securityDefinitions:
  sign:
    type: oauth2
`;

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, 'openapi-3.1', groups);
}

function readingOf(text: string) {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the text is no OpenAPI document');
  return document.reading;
}

const lackedIn = (text: string, ...at: string[]) =>
  openApiLackedFields(readingOf(text), at).map((field) => field.keyword);
const lacked = (...at: string[]) => lackedIn(NOTES_20, ...at);
const values = (...at: string[]) => openApiFieldValues(readingOf(NOTES_20), at);

function written(text: string, path: string[], keyword: string): string | null {
  const plan = planSpecField(text, 'openapi-3.1', 'yaml', { path, keyword });
  return plan === null ? null : text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
}

const STRING_TAKES = ['format', 'default', 'enum', 'minLength', 'maxLength', 'pattern'];
const OWN_TYPES = ['string', 'number', 'integer', 'boolean', 'array'];

describe('what a part of a 2.0 text can also say', () => {
  it('is no body of its own for an operation, and neither a summary nor a parent for a tag', () => {
    expect(lacked(...LIST_NOTES)).toEqual(['description', 'externalDocs']);
    expect(lackedIn(BARE, 'paths', '/notes', 'get')).toEqual(['summary', 'description', 'operationId', 'externalDocs']);
    expect(lacked('tags', '0')).toEqual(['externalDocs']);
  });

  it('is what its own type takes for a parameter written in place, and neither a style nor an example', () => {
    expect(lacked(...LIST_NOTES, 'parameters', '0')).toEqual([]);
    expect(lacked(...LIST_NOTES, 'parameters', '1')).toEqual(['description', 'enum', 'minimum']);
    expect(lacked(...ATTACH, 'parameters', '1')).toEqual(['description', ...STRING_TAKES]);
  });

  it('is nothing of a type for a field of a form that is a file, and nothing more for the whole body, which says a schema', () => {
    expect(lacked(...ATTACH, 'parameters', '2')).toEqual(['description']);
    expect(lacked(...WRITE_NOTE, 'parameters', '0')).toEqual([]);
  });

  it('is, for the items of a parameter that is a list, what their own type takes, and no description', () => {
    expect(lacked(...LIST_NOTES, 'parameters', '0', 'items')).toEqual(STRING_TAKES);
    const newer = NOTES_20.replace("swagger: '2.0'", 'openapi: 3.1.0');
    expect(lackedIn(newer, ...LIST_NOTES, 'parameters', '0', 'items')).toContain('description');
  });

  it('is what its own type takes for a header of a response', () => {
    expect(lacked(...LIST_NOTES, 'responses', '200', 'headers', 'X-Total')).toEqual([
      'format',
      'default',
      'enum',
      'minimum',
      'maximum',
    ]);
  });

  it('is asked of a reusable part where the text keeps its kind: a parameter, a response, a scheme', () => {
    expect(lacked('parameters', 'traceId')).toEqual(['description', 'required', ...STRING_TAKES]);
    expect(lacked('responses', 'Failure')).toEqual([]);
    expect(lackedIn(BARE, 'responses', 'Gone')).toEqual(['schema']);
    expect(lacked('securityDefinitions', 'key')).toEqual(['description']);
    expect(specPartFields(sourceOf(NOTES_20), 'component:parameters:traceId').map((field) => field.keyword)).toEqual([
      'description',
      'required',
      ...STRING_TAKES,
    ]);
  });

  it('is, for a scheme of OAuth 2.0, the one flow it names and then what that flow asks', () => {
    expect(lackedIn(BARE, 'securityDefinitions', 'sign')).toEqual(['description', 'flow']);
    expect(lacked('securityDefinitions', 'oauth')).toEqual(['description']);
    expect(lacked('securityDefinitions', 'oauthImplicit')).toEqual(['description']);
    expect(lacked('securityDefinitions', 'basic')).toEqual(['description']);
    const named = written(BARE, ['securityDefinitions', 'sign'], 'flow');
    expect(named).toBe(`${BARE}    flow: application\n`);
    expect(lackedIn(named ?? '', 'securityDefinitions', 'sign')).toEqual(['description', 'tokenUrl', 'scopes']);
  });

  it('is neither one value nor examples for a schema: its dialect has not either', () => {
    expect(lacked('definitions', 'Note')).toEqual(['description']);
    expect(lacked('definitions', 'Note', 'properties', 'text')).toEqual(['description', ...STRING_TAKES]);
  });

  it('is nothing where a newer text writes such a section: it keeps no part there', () => {
    const newer = NOTES_20.replace("swagger: '2.0'", 'openapi: 3.1.0');
    expect(lackedIn(newer, 'securityDefinitions', 'key')).toEqual([]);
    expect(lackedIn(newer, 'responses', 'Failure')).toEqual([]);
  });
});

describe('the values a field of a 2.0 part takes', () => {
  it('are, for where a parameter is carried, no cookie, and the two places of a body', () => {
    expect(values('parameters', 'traceId', 'in')).toEqual(['path', 'query', 'header', 'formData', 'body']);
  });

  it('are, for the type a parameter or a header says of itself, one of five, and a file too for a field of a form', () => {
    expect(values('parameters', 'traceId', 'type')).toEqual(OWN_TYPES);
    expect(values(...LIST_NOTES, 'parameters', '1', 'type')).toEqual(OWN_TYPES);
    expect(values(...LIST_NOTES, 'responses', '200', 'headers', 'X-Total', 'type')).toEqual(OWN_TYPES);
    expect(values(...ATTACH, 'parameters', '2', 'type')).toEqual([...OWN_TYPES, 'file']);
    expect(values(...LIST_NOTES, 'parameters', '0', 'items', 'type')).toEqual(OWN_TYPES);
  });

  it('are three types for a scheme, the query or a header for its key, and four names for its flow', () => {
    expect(values('securityDefinitions', 'key', 'type')).toEqual(['basic', 'apiKey', 'oauth2']);
    expect(values('securityDefinitions', 'key', 'in')).toEqual(['query', 'header']);
    expect(values('securityDefinitions', 'oauth', 'flow')).toEqual([
      'implicit',
      'password',
      'application',
      'accessCode',
    ]);
  });
});

describe('a field written into a part of a 2.0 text', () => {
  it('is a response’s schema of itself, and a scheme’s description', () => {
    expect(written(BARE, ['responses', 'Gone'], 'schema')).toBe(
      BARE.replace('    description: Gone\n', '    description: Gone\n    schema:\n      type: object\n'),
    );
    expect(written(BARE, ['securityDefinitions', 'sign'], 'description')).toBe(
      `${BARE}    description: Security scheme description\n`,
    );
  });

  it('is what a parameter’s own type takes, written at the parameter’s own place', () => {
    expect(written(NOTES_20, [...LIST_NOTES, 'parameters', '1'], 'minimum')).toBe(
      NOTES_20.replace('          maximum: 100\n', '          maximum: 100\n          minimum: 0\n'),
    );
  });

  it('has no plan for a keyword only a newer text has', () => {
    expect(written(NOTES_20, LIST_NOTES, 'requestBody')).toBeNull();
    expect(written(NOTES_20, [...LIST_NOTES, 'parameters', '1'], 'style')).toBeNull();
    expect(written(NOTES_20, [...LIST_NOTES, 'parameters', '1'], 'example')).toBeNull();
    expect(written(NOTES_20, ['tags', '0'], 'summary')).toBeNull();
    expect(written(NOTES_20, ['responses', 'Failure'], 'content')).toBeNull();
    expect(written(NOTES_20, ['definitions', 'Note', 'properties', 'text'], 'const')).toBeNull();
    expect(written(NOTES_20, ['securityDefinitions', 'oauth'], 'flows')).toBeNull();
  });
});

describe('the words a line of a 2.0 text’s card reads in', () => {
  /** A word, said as the catalog's key for it. */
  const key: Translate = (message) => message;

  it('are a word of its own for where it is served and for the content types it lists', () => {
    expect(factWord('basePath', key)).toBe('workbench.editors.spec.preview.fact.basePath');
    expect(factWord('schemes', key)).toBe('workbench.editors.spec.preview.fact.schemes');
    expect(factWord('consumes', key)).toBe('workbench.editors.spec.preview.fact.consumes');
    expect(factWord('produces', key)).toBe('workbench.editors.spec.preview.fact.produces');
  });

  it('are the words the page has already: a location, required, and the request editor’s for a flow’s addresses', () => {
    expect(factWord('in', key)).toBe('workbench.editors.spec.preview.fact.location');
    expect(factWord('required', key)).toBe('workbench.editors.spec.preview.required');
    expect(factWord('authorizationUrl', key)).toBe('workbench.editors.request.oauth.authUrl');
    expect(factWord('tokenUrl', key)).toBe('workbench.editors.request.oauth.accessTokenUrl');
    expect(factWord('refreshUrl', key)).toBe('workbench.editors.request.oauth.refreshTokenUrl');
    expect(factWord('deviceAuthorizationUrl', key)).toBe('workbench.editors.request.oauth.deviceAuthUrl');
  });

  it('leave a keyword with no word as the text writes it', () => {
    expect(factWord('collectionFormat', key)).toBeNull();
    expect(factWord('x-internal', key)).toBeNull();
  });

  it('say a field for the press at a form’s foot, a header under the headers, a parameter anywhere else', () => {
    expect(anotherItemText('formData', key)).toBe('workbench.editors.spec.visual.another.field');
    expect(anotherItemText('header', key)).toBe('workbench.editors.spec.visual.another.header');
    expect(anotherItemText('query', key)).toBe('workbench.editors.spec.visual.another.parameter');
    expect(anotherItemText(undefined, key)).toBe('workbench.editors.spec.visual.another.parameter');
  });
});

describe('what the hover says of a 2.0 text', () => {
  const v = (major: number, minor: number) => ({ major, minor, edition: false });
  const older = annotatedFormatOf(v(2, 0), 'openapi-3.1');
  const hover = (...path: SpecDocSegment[]) => lookupSpecAnnotation(path, older);
  const newer = (...path: SpecDocSegment[]) => lookupSpecAnnotation(path, annotatedFormatOf(v(3, 1), 'openapi-3.1'));

  it('is read from the entries of a 2.0 text, whatever the spec was made as', () => {
    expect(older).toBe('openapi-2.0');
    expect(annotatedFormatOf(v(2, 0), 'openapi-3.0')).toBe('openapi-2.0');
    expect(annotatedFormatOf(v(3, 1), 'openapi-3.0')).toBe('openapi-3.1');
  });

  it('is the keyword’s own sentence for what the document says of itself', () => {
    expect(hover('swagger')).toContain('"2.0"');
    expect(hover('host')).toContain('The host');
    expect(hover('basePath')).toContain('The base path');
    expect(hover('schemes')).toContain('The transfer protocol of the API');
    expect(hover('consumes')).toContain('the APIs can consume');
    expect(hover('produces')).toContain('the APIs can produce');
    expect(hover('definitions')).toBe('An object to hold data types produced and consumed by operations.');
    expect(hover('parameters')).toContain('can be used across operations');
    expect(hover('responses')).toContain('can be used across operations');
    expect(hover('securityDefinitions')).toBe('Security scheme definitions that can be used across the specification.');
  });

  it('is the operation’s own sentence for the lists an operation writes', () => {
    expect(hover(...LIST_NOTES, 'produces')).toContain('the operation can produce');
    expect(hover(...WRITE_NOTE, 'consumes')).toContain('the operation can consume');
    expect(hover(...ATTACH, 'schemes')).toContain('The transfer protocol for the operation');
  });

  it('is a 2.0 parameter’s sentence for its place, its type and how its list is written out', () => {
    expect(hover(...LIST_NOTES, 'parameters', 0, 'in')).toContain('"formData" or "body"');
    expect(hover(...LIST_NOTES, 'parameters', 0, 'type')).toContain('The type of the parameter');
    expect(hover(...LIST_NOTES, 'parameters', 0, 'collectionFormat')).toContain('"multi"');
    expect(hover(...WRITE_NOTE, 'parameters', 0, 'schema')).toBe(
      'The schema defining the type used for the body parameter.',
    );
    expect(hover(...LIST_NOTES, 'responses', '200', 'headers', 'X-Total', 'type')).toContain('The type of the object');
  });

  it('is a response’s sentence for the schema and the examples it says of itself', () => {
    expect(hover(...LIST_NOTES, 'responses', '200', 'schema')).toContain('A definition of the response structure');
    expect(hover(...LIST_NOTES, 'responses', '200', 'examples')).toBe('An example of the response message.');
    expect(hover('responses', 'Failure', 'schema')).toContain('A definition of the response structure');
  });

  it('is a scheme’s sentence for its type, its key and its one flow', () => {
    expect(hover('securityDefinitions', 'oauth', 'type')).toContain('"basic", "apiKey" or "oauth2"');
    expect(hover('securityDefinitions', 'key', 'in')).toContain('"query" or "header"');
    expect(hover('securityDefinitions', 'oauth', 'flow')).toContain('"application" or "accessCode"');
    expect(hover('securityDefinitions', 'oauth', 'authorizationUrl')).toContain('The authorization URL');
    expect(hover('securityDefinitions', 'oauth', 'tokenUrl')).toContain('The token URL');
    expect(hover('securityDefinitions', 'oauth', 'scopes')).toContain('The available scopes');
  });

  it('is a schema’s sentence for the property it is told apart by', () => {
    expect(hover('definitions', 'Note', 'discriminator')).toContain('polymorphism');
  });

  it('is nothing for a keyword only a newer text has', () => {
    for (const path of [
      ['openapi'],
      ['servers'],
      ['servers', 0, 'url'],
      ['components'],
      ['components', 'schemas'],
      [...WRITE_NOTE, 'requestBody'],
      [...LIST_NOTES, 'responses', '200', 'content'],
    ]) {
      expect(hover(...path)).toBeNull();
    }
  });

  it('leaves a newer text its own: none of a 2.0 text’s keywords, and its own sentence for a parameter’s place', () => {
    for (const keyword of ['swagger', 'host', 'basePath', 'schemes', 'consumes', 'produces', 'definitions']) {
      expect(newer(keyword)).toBeNull();
    }
    expect(newer('securityDefinitions', 'oauth', 'flow')).toBeNull();
    expect(newer('openapi')).toContain('OpenAPI Specification');
    expect(newer(...LIST_NOTES, 'parameters', 0, 'in')).toContain('or "cookie"');
    expect(newer('components', 'schemas')).toBe('An object to hold reusable Schema Objects.');
  });
});
