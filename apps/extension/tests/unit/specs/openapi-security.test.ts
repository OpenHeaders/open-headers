/**
 * The security of an OpenAPI text — what a list of security
 * requirements says.
 *
 * Pins the contract: each requirement of a list is one accepted way to
 * sign in, in the list's order; a way holds every scheme its
 * requirement names, in the order it names them, each with the scopes
 * asked of it there — so a scheme two ways name is said by both, each
 * with its own scopes. A name leads to its scheme where the document
 * lists one by it, and to nothing otherwise. A requirement that names
 * no scheme is a way with none. What is no requirement says nothing: a
 * list that is none, an entry that is no mapping, a scope that is no
 * text.
 *
 * A list asks for a scheme where any of its ways names it, by a name of
 * the requirement's own.
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import {
  openApiSecurityAsksFor,
  openApiSecurityWays,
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

  it('lead nowhere from a name the document lists no scheme by', () => {
    const reading = notesAsking(`security:
  - legacyToken: []
`);
    expect(documentWays(reading)).toEqual([{ schemes: [{ name: 'legacyToken', scopes: [] }] }]);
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
