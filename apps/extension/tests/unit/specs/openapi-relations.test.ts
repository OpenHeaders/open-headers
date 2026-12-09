/**
 * What else in an OpenAPI text names a part — asked before the part is
 * taken out.
 *
 * Pins the contract: a reference to the part, or to anything written
 * under it, is said by the part it is written in, an operation by its
 * method and the path or webhook it is listed under; a tag is named by
 * the operations that list it and a security scheme by the requirements
 * that ask for it, the document's own said as its `security` section;
 * each is said once; a part nothing names says none, and so does a key
 * the text does not hold.
 */

import { openApiPartUsers } from '@openheaders/ui/workbench/components/specs/openapi-relations';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { specPartUsers } from '@openheaders/ui/workbench/components/specs/spec-part-users';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  return readSpecCardSource(text, 'openapi-3.1', groups);
}

function usersOf(outlineKey: string, text = NOTES_HTTP): string[] {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the fixture is no OpenAPI document');
  return openApiPartUsers(document.reading, outlineKey);
}

describe('what names a part of an OpenAPI text', () => {
  it('says what refers to a reusable part by the part the reference is written in, an operation by its method and path', () => {
    expect(usersOf('component:parameters:limit')).toEqual(['GET /notes']);
    expect(usersOf('component:requestBodies:NoteInput')).toEqual(['POST /notes']);
    // A path's own parameters are the path's; a webhook's operation is said under its webhook.
    expect(usersOf('component:parameters:noteId')).toEqual(['/notes/{noteId}']);
    expect(usersOf('schema:Note')).toEqual(['POST /notes', 'GET /notes/{noteId}', 'POST noteChanged', 'NotePage']);
  });

  it('says each part once, however often it refers, and what refers to anything written under the part', () => {
    expect(usersOf('component:responses:Unauthorized')).toEqual(['GET /notes', 'GET /me']);
    const text = NOTES_HTTP.replace(
      "$ref: '#/components/schemas/Note'\n          links:",
      "$ref: '#/components/schemas/Note/properties/title'\n          links:",
    );
    expect(usersOf('schema:Note', text)).toContain('POST /notes');
  });

  it('names a tag by the operations that list it', () => {
    expect(usersOf('tag:notes')).toEqual([
      'GET /notes',
      'POST /notes',
      'GET /notes/{noteId}',
      'DELETE /notes/{noteId}',
      'POST noteChanged',
    ]);
    expect(usersOf('tag:account')).toEqual(['GET /me']);
  });

  it('names a security scheme by the requirements that ask for it: the document’s own, and an operation’s', () => {
    expect(usersOf('securityScheme:bearerAuth')).toEqual(['security']);
    expect(usersOf('securityScheme:oauth2')).toEqual(['security', 'POST /notes']);
  });

  it('says none for a part nothing names, and for a key the text does not hold', () => {
    expect(usersOf('schema:Unused')).toEqual([]);
    expect(usersOf('server:0')).toEqual([]);
    expect(usersOf('operation:/notes:get')).toEqual([]);
    expect(usersOf('schema:Gone')).toEqual([]);
  });

  it('is what the page’s door asks for an OpenAPI text', () => {
    expect(specPartUsers(sourceOf(NOTES_HTTP), 'tag:account')).toEqual(['GET /me']);
  });
});
