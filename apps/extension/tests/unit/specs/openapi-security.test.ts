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
 *
 * A way says where it is written — its index in its list — only where
 * its list is given its place, the text takes an item there, and the
 * way is in lines or names one scheme at most; the document's ways
 * never say it under an operation. A place is a list of ways, a way,
 * or neither. A way can be given the schemes the document defines that
 * it does not name; a list that holds a way, those that are no way of
 * it by themselves with no scope asked; each says its type.
 *
 * The scopes a way asks of a scheme are written at the scheme's name
 * under the way, and nowhere else. The scheme declares the scopes of
 * its flows, in one order; a scheme that takes scopes and declares none
 * says none, and one that takes none — any other type, a name of no
 * scheme — says nothing.
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import {
  openApiSchemesFor,
  openApiScopesAt,
  openApiScopesDeclared,
  openApiSecurityAsksFor,
  openApiSecurityAt,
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

describe('where a way of an OpenAPI text is written, for a page that changes its schemes', () => {
  const places = (reading: OpenApiReading, security: unknown, at?: readonly string[]) =>
    openApiSecurityWays(reading, security, at).map((way) => way.at);

  it('is its index in its list, where the list is given its place and the text takes an item there', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(places(reading, reading.root.security, ['security'])).toEqual([
      ['security', '0'],
      ['security', '1'],
    ]);
  });

  it('is said by no way of a list that is given no place', () => {
    const reading = readingOf(NOTES_HTTP);
    for (const way of openApiSecurityWays(reading, reading.root.security)) expect('at' in way).toBe(false);
  });

  it('counts an entry that is no requirement, which is no way itself', () => {
    const reading = notesAsking('security:\n  - bearerAuth\n  - oauth2: []\n');
    expect(places(reading, reading.root.security, ['security'])).toEqual([['security', '1']]);
  });

  it('is said by a way written in braces only where it names one scheme at most, which goes whole', () => {
    const reading = notesAsking('security:\n  - {bearerAuth: []}\n  - {bearerAuth: [], oauth2: []}\n  - {}\n');
    expect(places(reading, reading.root.security, ['security'])).toEqual([
      ['security', '0'],
      undefined,
      ['security', '2'],
    ]);
  });

  it('is said by no way of a list written on one line', () => {
    const reading = notesAsking('security: [{bearerAuth: []}, {}]\n');
    expect(places(reading, reading.root.security, ['security'])).toEqual([undefined, undefined]);
  });

  it('is said by an operation’s own ways where its list is given its place, and never by the document’s under it', () => {
    const reading = readingOf(NOTES_HTTP);
    const signIn = (outlineKey: string) => {
      const operation = reading.partOf(outlineKey);
      if (operation === undefined) throw new Error(`the text has no operation ${outlineKey}`);
      return openApiSignIn(reading, reading.read(operation).value, [...operation.path, 'security']);
    };
    expect(signIn('operation:/notes:post').ways.map((way) => way.at)).toEqual([
      ['paths', '/notes', 'post', 'security', '0'],
    ]);
    expect(signIn('operation:/notes:get').ways.map((way) => way.at)).toEqual([undefined, undefined]);
  });
});

describe('what a place is of what an OpenAPI text says of signing in', () => {
  it('is a list of ways: the document’s own, and an operation’s wherever it is written', () => {
    expect(openApiSecurityAt(['security'])).toBe('list');
    expect(openApiSecurityAt(['paths', '/notes', 'get', 'security'])).toBe('list');
    expect(openApiSecurityAt(['components', 'pathItems', 'me', 'get', 'security'])).toBe('list');
  });

  it('is a way: an index in such a list', () => {
    expect(openApiSecurityAt(['security', '0'])).toBe('way');
    expect(openApiSecurityAt(['paths', '/notes', 'post', 'security', '12'])).toBe('way');
  });

  it('is neither anywhere else: a scheme of a way, a name that is no index, another list, the keyword under what is no operation', () => {
    expect(openApiSecurityAt(['security', '0', 'bearerAuth'])).toBeNull();
    expect(openApiSecurityAt(['security', 'first'])).toBeNull();
    expect(openApiSecurityAt(['security', '-1'])).toBeNull();
    expect(openApiSecurityAt(['paths', '/notes', 'get', 'tags', '0'])).toBeNull();
    expect(openApiSecurityAt(['paths', '/notes', 'security', '0'])).toBeNull();
    expect(openApiSecurityAt(['0'])).toBeNull();
    expect(openApiSecurityAt([])).toBeNull();
  });
});

describe('the schemes a place of an OpenAPI text can be given', () => {
  const CREATE_LIST = ['paths', '/notes', 'post', 'security'];

  it('are, for a way, those the document defines that it does not name, each with its type', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiSchemesFor(reading, ['security', '0'])).toEqual([{ name: 'oauth2', type: 'oauth2' }]);
    expect(openApiSchemesFor(reading, ['security', '1'])).toEqual([{ name: 'bearerAuth', type: 'http' }]);
    expect(openApiSchemesFor(reading, [...CREATE_LIST, '0'])).toEqual([{ name: 'bearerAuth', type: 'http' }]);
  });

  it('are, for a list, those that are no way of it by themselves with no scope asked, in the order the document defines them', () => {
    const reading = readingOf(NOTES_HTTP);
    // The document accepts the token by itself already; its other way asks a scope of the second scheme.
    expect(openApiSchemesFor(reading, ['security'])).toEqual([{ name: 'oauth2', type: 'oauth2' }]);
    expect(openApiSchemesFor(reading, CREATE_LIST)).toEqual([
      { name: 'bearerAuth', type: 'http' },
      { name: 'oauth2', type: 'oauth2' },
    ]);
    // A scheme a way needs with another is no way by itself.
    const together = notesAsking('security:\n  - bearerAuth: []\n    oauth2: []\n');
    expect(openApiSchemesFor(together, ['security'])?.map((scheme) => scheme.name)).toEqual(['bearerAuth', 'oauth2']);
  });

  it('are none where no scheme is left to give', () => {
    const both = notesAsking('security:\n  - bearerAuth: []\n    oauth2: []\n  - bearerAuth: []\n  - oauth2: []\n');
    expect(openApiSchemesFor(both, ['security', '0'])).toBeNull();
    expect(openApiSchemesFor(both, ['security'])).toBeNull();
    const bare = readingOf(
      'openapi: 3.1.0\ninfo:\n  title: Bare\n  version: 1.0.0\nsecurity:\n  - bearerAuth: []\npaths: {}\n',
    );
    expect(openApiSchemesFor(bare, ['security', '0'])).toBeNull();
    expect(openApiSchemesFor(bare, ['security'])).toBeNull();
  });

  it('are none for a list that holds no way: whose the ways are is said first', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiSchemesFor(reading, ['paths', '/notes', 'get', 'security'])).toBeNull();
    expect(openApiSchemesFor(reading, ['paths', '/notes/{noteId}', 'delete', 'security'])).toBeNull();
    expect(openApiSchemesFor(notesAsking(''), ['security'])).toBeNull();
  });

  it('are none where a page writes no scheme by itself: a way in braces, a list on one line, a way that is not there', () => {
    const braced = notesAsking('security:\n  - {bearerAuth: []}\n  - {}\n');
    expect(openApiSchemesFor(braced, ['security', '0'])).toBeNull();
    expect(openApiSchemesFor(braced, ['security', '1'])).toBeNull();
    // The list itself is in lines, and takes a way more.
    expect(openApiSchemesFor(braced, ['security'])).toEqual([{ name: 'oauth2', type: 'oauth2' }]);
    const flowed = notesAsking('security: [{bearerAuth: []}]\n');
    expect(openApiSchemesFor(flowed, ['security'])).toBeNull();
    expect(openApiSchemesFor(flowed, ['security', '0'])).toBeNull();
    expect(openApiSchemesFor(readingOf(NOTES_HTTP), ['security', '7'])).toBeNull();
  });

  it('are none for a place that is neither a way nor a list of ways', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiSchemesFor(reading, ['paths', '/notes', 'post', 'tags'])).toBeNull();
    expect(openApiSchemesFor(reading, ['components', 'securitySchemes'])).toBeNull();
    expect(openApiSchemesFor(reading, [])).toBeNull();
  });

  it('say no type for a scheme that writes none', () => {
    const reading = readingOf(
      'openapi: 3.1.0\ninfo:\n  title: Bare\n  version: 1.0.0\nsecurity:\n  - first: []\npaths: {}\ncomponents:\n  securitySchemes:\n    first:\n      type: http\n    second:\n      description: Not said yet\n',
    );
    expect(openApiSchemesFor(reading, ['security', '0'])).toEqual([{ name: 'second' }]);
  });
});

describe('the place of the scopes a way of an OpenAPI text asks of a scheme', () => {
  it('is the scheme’s name under a way, wherever the way’s list is written', () => {
    expect(openApiScopesAt(['security', '0', 'oauth2'])).toBe(true);
    expect(openApiScopesAt(['paths', '/notes', 'post', 'security', '3', 'oauth2'])).toBe(true);
    // A scheme that goes by a number is one all the same.
    expect(openApiScopesAt(['security', '0', '1'])).toBe(true);
  });

  it('is no other place: a way, a list of ways, a name under what is no way', () => {
    expect(openApiScopesAt(['security', '0'])).toBe(false);
    expect(openApiScopesAt(['security'])).toBe(false);
    expect(openApiScopesAt(['security', 'first', 'oauth2'])).toBe(false);
    expect(openApiScopesAt(['paths', '/notes', 'security', '0', 'oauth2'])).toBe(false);
    expect(openApiScopesAt(['components', 'securitySchemes', 'oauth2'])).toBe(false);
    expect(openApiScopesAt([])).toBe(false);
  });
});

describe('the scopes a scheme of an OpenAPI text declares, for a way that asks scopes of it', () => {
  const ASKED = ['security', '1', 'oauth2'];
  const ONE_FLOW = '            notes:write: Create and change notes\n';

  it('are those of its flows, a word before every longer one that starts with it', () => {
    expect(openApiScopesDeclared(readingOf(NOTES_HTTP), ASKED)).toEqual(['notes:read', 'notes:write']);
    expect(
      openApiScopesDeclared(readingOf(NOTES_HTTP), ['paths', '/notes', 'post', 'security', '0', 'oauth2']),
    ).toEqual(['notes:read', 'notes:write']);
    // A scope two flows declare is said once.
    const flows = NOTES_HTTP.replace(
      ONE_FLOW,
      `${ONE_FLOW}        clientCredentials:\n          tokenUrl: https://auth.openheaders.io/token\n          scopes:\n            notes:read: Read notes\n            admin: Everything\n`,
    );
    expect(flows).not.toBe(NOTES_HTTP);
    expect(openApiScopesDeclared(readingOf(flows), ASKED)).toEqual(['admin', 'notes:read', 'notes:write']);
  });

  it('are none for a scheme that takes scopes and declares none', () => {
    const bare = (scheme: string) =>
      readingOf(
        `openapi: 3.1.0\ninfo:\n  title: Bare\n  version: 1.0.0\nsecurity:\n  - first: []\npaths: {}\ncomponents:\n  securitySchemes:\n    first:\n${scheme}`,
      );
    const connect = '      type: openIdConnect\n      openIdConnectUrl: https://auth.openheaders.io/.well-known\n';
    expect(openApiScopesDeclared(bare(connect), ['security', '0', 'first'])).toEqual([]);
    expect(openApiScopesDeclared(bare('      type: oauth2\n'), ['security', '0', 'first'])).toEqual([]);
    expect(
      openApiScopesDeclared(bare('      type: oauth2\n      flows:\n        implicit: {}\n'), [
        'security',
        '0',
        'first',
      ]),
    ).toEqual([]);
  });

  it('are not said for a scheme that takes none, a name of no scheme, and a place that is no scheme’s scopes', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiScopesDeclared(reading, ['security', '0', 'bearerAuth'])).toBeNull();
    expect(openApiScopesDeclared(reading, ['security', '0', 'legacy'])).toBeNull();
    expect(openApiScopesDeclared(reading, ['security', '1'])).toBeNull();
    expect(openApiScopesDeclared(reading, ['components', 'securitySchemes', 'oauth2'])).toBeNull();
    expect(openApiScopesDeclared(reading, [])).toBeNull();
  });
});
