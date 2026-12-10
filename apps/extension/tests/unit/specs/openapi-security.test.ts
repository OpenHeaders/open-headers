/**
 * The security of an OpenAPI text — what a list of security
 * requirements says.
 *
 * Pins the contract: each requirement of a list is one accepted way to
 * sign in, in the list's order; a way holds every scheme its
 * requirement names, in the order it names them, each with the scopes
 * asked of it there — so a scheme two ways name is said by both, each
 * with its own scopes. A name leads to its scheme where the document
 * lists one by it; a name the document defines no scheme by leads
 * nowhere and is said to be one. A requirement that names no scheme is
 * a way with none. What is no requirement says nothing: a list that is
 * none, an entry that is no mapping, a scope that is no text.
 *
 * A list asks for a scheme where any of its ways names it, by a name of
 * the requirement's own.
 *
 * An operation's sign-in says whose its ways are: the document's where
 * it writes no list, its own where the list it writes holds an entry,
 * none where that list is empty — wherever the operation is written,
 * and whatever the document itself asks.
 *
 * What a list's requirements name is said apart from any document: the
 * names and the scopes alone. The place of an operation's own list is
 * the keyword under an operation, wherever one is written, and under
 * nothing else.
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import {
  openApiSecurityAsksFor,
  openApiSecurityNamed,
  openApiSecurityWays,
  openApiSignIn,
  openApiSignInAt,
} from '@openheaders/ui/workbench/components/specs/openapi-security';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const DOCUMENT_LIST = `security:
  - bearerAuth: []
  - oauth2: ['notes:read']
`;

function readingOf(text: string): OpenApiReading {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  const { document } = readSpecCardSource(text, 'openapi-3.1', groups);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return document.reading;
}

/** The Notes text with another list of requirements written for the document. */
function notesAsking(list: string): OpenApiReading {
  const text = NOTES_HTTP.replace(DOCUMENT_LIST, list);
  if (text === NOTES_HTTP) throw new Error('the text has no such list');
  return readingOf(text);
}

function documentWays(reading: OpenApiReading) {
  return openApiSecurityWays(reading, reading.root.security);
}

describe('the ways a list of security requirements of an OpenAPI text accepts', () => {
  it('are its requirements in order, each scheme leading to its own part with the scopes asked of it', () => {
    expect(documentWays(readingOf(NOTES_HTTP))).toEqual([
      { schemes: [{ name: 'bearerAuth', scopes: [], outlineKey: 'securityScheme:bearerAuth' }] },
      { schemes: [{ name: 'oauth2', scopes: ['notes:read'], outlineKey: 'securityScheme:oauth2' }] },
    ]);
  });

  it('hold every scheme a requirement names, in the order it names them', () => {
    const reading = notesAsking(`security:
  - oauth2: ['notes:read', 'notes:write']
    bearerAuth: []
`);
    expect(documentWays(reading)).toEqual([
      {
        schemes: [
          { name: 'oauth2', scopes: ['notes:read', 'notes:write'], outlineKey: 'securityScheme:oauth2' },
          { name: 'bearerAuth', scopes: [], outlineKey: 'securityScheme:bearerAuth' },
        ],
      },
    ]);
  });

  it('say a scheme two requirements name in both, each with its own scopes', () => {
    const reading = notesAsking(`security:
  - oauth2: ['notes:read']
  - oauth2: ['notes:write']
    bearerAuth: []
`);
    expect(documentWays(reading).map((way) => way.schemes.map(({ name, scopes }) => ({ name, scopes })))).toEqual([
      [{ name: 'oauth2', scopes: ['notes:read'] }],
      [
        { name: 'oauth2', scopes: ['notes:write'] },
        { name: 'bearerAuth', scopes: [] },
      ],
    ]);
  });

  it('lead nowhere from a name the document defines no scheme by, and say it is one', () => {
    const reading = notesAsking(`security:
  - legacyToken: []
    bearerAuth: []
  - constructor: ['notes:read']
`);
    expect(documentWays(reading)).toEqual([
      {
        schemes: [
          { name: 'legacyToken', unknown: true, scopes: [] },
          { name: 'bearerAuth', outlineKey: 'securityScheme:bearerAuth', scopes: [] },
        ],
      },
      { schemes: [{ name: 'constructor', unknown: true, scopes: ['notes:read'] }] },
    ]);
  });

  it('say every name is of no scheme in a document that defines none', () => {
    const reading = readingOf(`openapi: 3.1.0
info:
  title: Bare
  version: 1.0.0
security:
  - bearerAuth: []
paths: {}
`);
    expect(documentWays(reading)).toEqual([{ schemes: [{ name: 'bearerAuth', unknown: true, scopes: [] }] }]);
  });

  it('hold a way with no scheme for a requirement that names none', () => {
    const reading = notesAsking(`security:
  - bearerAuth: []
  - {}
`);
    expect(documentWays(reading).map((way) => way.schemes.map((scheme) => scheme.name))).toEqual([['bearerAuth'], []]);
  });

  it('are none for what is no list of requirements, and say nothing of an entry that is no mapping', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiSecurityWays(reading, undefined)).toEqual([]);
    expect(openApiSecurityWays(reading, [])).toEqual([]);
    expect(openApiSecurityWays(reading, { bearerAuth: [] })).toEqual([]);
    expect(openApiSecurityWays(reading, ['bearerAuth', null, 3, ['oauth2']])).toEqual([]);
  });

  it('leave out a scope that is no text, and read no scope where a scheme has no list', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(
      openApiSecurityWays(reading, [{ oauth2: ['notes:read', 4, null, ['notes:write']], bearerAuth: null }]),
    ).toEqual([
      {
        schemes: [
          { name: 'oauth2', scopes: ['notes:read'], outlineKey: 'securityScheme:oauth2' },
          { name: 'bearerAuth', scopes: [], outlineKey: 'securityScheme:bearerAuth' },
        ],
      },
    ]);
  });
});

describe('whether a list of security requirements of an OpenAPI text asks for a scheme', () => {
  const list = [{ bearerAuth: [] }, { oauth2: ['notes:read'], apiKey: [] }];

  it('is so where any of its ways names the scheme', () => {
    expect(openApiSecurityAsksFor(list, 'bearerAuth')).toBe(true);
    expect(openApiSecurityAsksFor(list, 'oauth2')).toBe(true);
    expect(openApiSecurityAsksFor(list, 'apiKey')).toBe(true);
  });

  it('is not so for a name no way names, nor for one that is no name of a requirement’s own', () => {
    expect(openApiSecurityAsksFor(list, 'BearerAuth')).toBe(false);
    expect(openApiSecurityAsksFor(list, 'notes:read')).toBe(false);
    expect(openApiSecurityAsksFor(list, 'toString')).toBe(false);
  });

  it('is not so for what is no list of requirements', () => {
    expect(openApiSecurityAsksFor(undefined, 'bearerAuth')).toBe(false);
    expect(openApiSecurityAsksFor([], 'bearerAuth')).toBe(false);
    expect(openApiSecurityAsksFor({ bearerAuth: [] }, 'bearerAuth')).toBe(false);
    expect(openApiSecurityAsksFor(['bearerAuth'], 'bearerAuth')).toBe(false);
  });
});

describe('the sign-in of an operation of an OpenAPI text', () => {
  const DOCUMENT_WAYS = [
    { schemes: [{ name: 'bearerAuth', outlineKey: 'securityScheme:bearerAuth', scopes: [] }] },
    { schemes: [{ name: 'oauth2', outlineKey: 'securityScheme:oauth2', scopes: ['notes:read'] }] },
  ];

  /** The sign-in of the operation an outline key is the row of. */
  function signInOf(reading: OpenApiReading, outlineKey: string) {
    const operation = reading.partOf(outlineKey);
    if (operation === undefined) throw new Error(`the text has no operation ${outlineKey}`);
    return openApiSignIn(reading, reading.read(operation).value);
  }

  it('is the document’s where the operation writes no list', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(signInOf(reading, 'operation:/notes:get')).toEqual({ whose: 'document', ways: DOCUMENT_WAYS });
    // Wherever the operation is written: under a webhook, and under a reusable path item a path names.
    expect(signInOf(reading, 'webhook:noteChanged:operation:post')).toEqual({ whose: 'document', ways: DOCUMENT_WAYS });
    expect(signInOf(reading, 'operation:/me:get')).toEqual({ whose: 'document', ways: DOCUMENT_WAYS });
  });

  it('is its own where the list it writes holds an entry, whatever the document asks', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(signInOf(reading, 'operation:/notes:post')).toEqual({
      whose: 'own',
      ways: [{ schemes: [{ name: 'oauth2', outlineKey: 'securityScheme:oauth2', scopes: ['notes:write'] }] }],
    });
  });

  it('is none where the list it writes is empty', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(signInOf(reading, 'operation:/notes/{noteId}:delete')).toEqual({ whose: 'none', ways: [] });
  });

  it('is the document’s with no way where neither writes a list, and none all the same where the operation’s is empty', () => {
    const reading = notesAsking('');
    expect(signInOf(reading, 'operation:/notes:get')).toEqual({ whose: 'document', ways: [] });
    expect(signInOf(reading, 'operation:/notes/{noteId}:delete')).toEqual({ whose: 'none', ways: [] });
    expect(signInOf(reading, 'operation:/notes:post').whose).toBe('own');
  });

  it('is the document’s where what the operation writes under the keyword is no list', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiSignIn(reading, { security: null })).toEqual({ whose: 'document', ways: DOCUMENT_WAYS });
    expect(openApiSignIn(reading, { security: { bearerAuth: [] } })).toEqual({
      whose: 'document',
      ways: DOCUMENT_WAYS,
    });
    expect(openApiSignIn(reading, {})).toEqual({ whose: 'document', ways: DOCUMENT_WAYS });
    expect(openApiSignIn(reading, undefined)).toEqual({ whose: 'document', ways: DOCUMENT_WAYS });
  });

  it('is its own with no way where its list holds nothing that is a requirement', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiSignIn(reading, { security: ['bearerAuth'] })).toEqual({ whose: 'own', ways: [] });
  });
});

describe('what the requirements of a list of an OpenAPI text name', () => {
  it('is each requirement’s schemes in the order it names them, with the scopes asked, whatever the document defines', () => {
    expect(openApiSecurityNamed([{ oauth2: ['notes:read', 4], legacyToken: null }, {}, 'bearerAuth'])).toEqual([
      [
        { name: 'oauth2', scopes: ['notes:read'] },
        { name: 'legacyToken', scopes: [] },
      ],
      [],
    ]);
  });

  it('is nothing for what is no list of requirements', () => {
    expect(openApiSecurityNamed(undefined)).toEqual([]);
    expect(openApiSecurityNamed({ bearerAuth: [] })).toEqual([]);
  });
});

describe('the place of an operation’s own sign-in in an OpenAPI text', () => {
  it('is the keyword under an operation, wherever the operation is written', () => {
    expect(openApiSignInAt(['paths', '/notes', 'get', 'security'])).toBe(true);
    expect(openApiSignInAt(['webhooks', 'noteChanged', 'post', 'security'])).toBe(true);
    expect(openApiSignInAt(['components', 'pathItems', 'me', 'get', 'security'])).toBe(true);
    expect(
      openApiSignInAt(['paths', '/notes', 'post', 'callbacks', 'created', '{$request.body#/url}', 'post', 'security']),
    ).toBe(true);
  });

  it('is no other place: the document’s own list, another keyword of an operation, the keyword under what is none', () => {
    expect(openApiSignInAt(['security'])).toBe(false);
    expect(openApiSignInAt(['paths', '/notes', 'get', 'tags'])).toBe(false);
    expect(openApiSignInAt(['paths', '/notes', 'security'])).toBe(false);
    expect(openApiSignInAt(['components', 'schemas', 'Note', 'properties', 'security'])).toBe(false);
    expect(openApiSignInAt([])).toBe(false);
  });
});
