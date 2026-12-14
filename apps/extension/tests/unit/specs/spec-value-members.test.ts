/**
 * What a list of plain values of a spec's text holds, asked by where
 * the list is written.
 *
 * Pins the contract: the format says whether the place is the list of
 * the values a schema allows, and the text then says what its members
 * say and of what one kind they are, in either style. No list at any
 * other place, where the members are of more than one kind or one is
 * nothing, in a text written in JSON and in a text no reader reads. A
 * text typed for a new member is refused where it is no value of the
 * members' kind, and where the list holds that value already, however
 * the text writes it.
 *
 * The tags an operation of an OpenAPI text names are such a list of
 * words, in either style, each word that is a tag of the document's
 * saying that tag's part; a list that holds none and one the text
 * writes none of yet hold no word and are a list all the same. The
 * list says the tags known for a new word — the ones the text says that
 * it holds none of — and says none where it holds them all; the values
 * a schema allows say none. No list where an item is no word, at the
 * document's own list of its tags, at the keyword under anything but an
 * operation, and in a text written in JSON.
 *
 * The scopes a way to sign in of an OpenAPI text asks of a scheme are
 * such a list of words too, though its key shares the line of its way's
 * `- `; it says the scopes the scheme declares that it asks none of. A
 * scheme that takes scopes and is asked none is a list all the same; one
 * that takes none is a list only where the text asks one of it. No list
 * for a way in braces, a scope that is no word, a value that is no list,
 * and in a text written in JSON.
 */

import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specMemberRefuses, specValueMembers } from '@openheaders/ui/workbench/components/specs/spec-value-members';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function membersAt(text: string, ...at: string[]) {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text has no outline');
  return specValueMembers(readSpecCardSource(text, 'asyncapi', groups), at);
}

const STATE = ['components', 'schemas', 'Note', 'properties', 'state', 'enum'];

/** The fixture with the values its `state` allows written another way. */
function allowing(members: string): string {
  const text = NOTE_SCHEMAS.replace('enum: [open, done]', `enum: ${members}`);
  if (text === NOTE_SCHEMAS) throw new Error('the list is written no other way');
  return text;
}

describe('what a list of plain values holds', () => {
  it('is the values a schema allows, each as it says it, and the one kind they are of', () => {
    expect(membersAt(NOTE_SCHEMAS, ...STATE)).toEqual({ kind: 'string', members: ['open', 'done'] });
    expect(membersAt(allowing('\n            - open\n            - done'), ...STATE)).toEqual({
      kind: 'string',
      members: ['open', 'done'],
    });
    expect(membersAt(allowing("['1883', '']"), ...STATE)).toEqual({ kind: 'string', members: ['1883', ''] });
    expect(membersAt(allowing('[1, 5.0]'), ...STATE)).toEqual({ kind: 'number', members: ['1', '5.0'] });
    expect(membersAt(allowing('[true, false]'), ...STATE)).toEqual({ kind: 'boolean', members: ['true', 'false'] });
  });

  it('is every member, however many the list holds', () => {
    expect(membersAt(allowing('[a, b, c, d, e, f, g, h, i, j]'), ...STATE)?.members).toHaveLength(10);
  });

  it('is none where the members are of more than one kind, one is nothing, or the list holds none', () => {
    expect(membersAt(allowing('[open, 1]'), ...STATE)).toBeNull();
    expect(membersAt(allowing('[open, null]'), ...STATE)).toBeNull();
    expect(membersAt(allowing('[]'), ...STATE)).toBeNull();
    expect(membersAt(NOTE_SCHEMAS, 'components', 'schemas', 'Note', 'properties', 'id', 'enum')).toBeNull();
  });

  it('is none at a place that is no list of the values a schema allows, though the text writes a list of plain values there', () => {
    expect(membersAt(NOTE_SCHEMAS, 'components', 'schemas', 'Note', 'required')).toBeNull();
    expect(membersAt(NOTE_TOPICS, 'components', 'serverVariables', 'region', 'enum')).toBeNull();
  });

  it('is none in a text written in JSON, and in a text no reader reads', () => {
    const json = convertSpecText(NOTE_SCHEMAS, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture is not written as JSON');
    expect(json.text).toContain('"enum": [');
    expect(membersAt(json.text, ...STATE)).toBeNull();
    const groups = buildSpecOutlineGroups(NOTE_SCHEMAS, 'asyncapi') ?? [];
    expect(specValueMembers({ format: 'asyncapi', label: 'AsyncAPI 3.0', groups, document: null }, STATE)).toBeNull();
  });
});

describe('what the list of the tags an operation of an OpenAPI text names holds', () => {
  const LIST_NOTES = ['paths', '/notes', 'get', 'tags'];
  const NOTES = { outlineKey: 'tag:notes', detail: 'Notes and their content' };

  function tagsAt(text: string, ...at: string[]) {
    const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
    if (groups === null) throw new Error('the text has no outline');
    return specValueMembers(readSpecCardSource(text, 'openapi-3.1', groups), at);
  }

  /** The fixture with the tags its first operation names written another way. */
  function naming(tags: string): string {
    const text = NOTES_HTTP.replace('    get:\n      tags: [notes]\n', `    get:\n      tags:${tags}\n`);
    if (text === NOTES_HTTP) throw new Error('the list is written no other way');
    return text;
  }

  it('is its words, on one line or in lines, each that is a tag of the document’s saying its part', () => {
    expect(tagsAt(NOTES_HTTP, ...LIST_NOTES)).toEqual({
      kind: 'string',
      members: ['notes'],
      parts: new Map([['notes', NOTES]]),
      known: ['account'],
    });
    expect(tagsAt(naming('\n        - notes\n        - drafts\n        - account'), ...LIST_NOTES)).toEqual({
      kind: 'string',
      members: ['notes', 'drafts', 'account'],
      parts: new Map([
        ['notes', NOTES],
        ['account', { outlineKey: 'tag:account', detail: 'The signed-in person' }],
      ]),
    });
  });

  it('says no part where no word is a tag the document lists', () => {
    const held = tagsAt(naming(" [drafts, '2024']"), ...LIST_NOTES);
    expect(held).toEqual({ kind: 'string', members: ['drafts', '2024'], known: ['account', 'notes'] });
    expect(held).not.toHaveProperty('parts');
  });

  it('says the tags known for a new word: the ones the text says that it holds none of', () => {
    // The document's tags, and a word another operation names that the document lists no tag by.
    const drafted = NOTES_HTTP.replace('    post:\n      tags: [notes]\n', '    post:\n      tags: [notes, drafts]\n');
    expect(drafted).not.toBe(NOTES_HTTP);
    expect(tagsAt(drafted, ...LIST_NOTES)?.known).toEqual(['account', 'drafts']);
    expect(tagsAt(drafted, 'paths', '/notes', 'post', 'tags')?.known).toEqual(['account']);
  });

  it('says none known where it holds every tag the text says, and the values a schema allows say none', () => {
    const every = tagsAt(naming(' [notes, account]'), ...LIST_NOTES);
    expect(every?.members).toEqual(['notes', 'account']);
    expect(every).not.toHaveProperty('known');
    expect(membersAt(NOTE_SCHEMAS, ...STATE)).not.toHaveProperty('known');
  });

  it('holds no word, and is a list all the same, where the operation names none yet and where its list holds none', () => {
    const none = { kind: 'string', members: [], known: ['account', 'notes'] };
    const unnamed = NOTES_HTTP.replace('    get:\n      tags: [notes]\n', '    get:\n');
    expect(unnamed).not.toBe(NOTES_HTTP);
    expect(tagsAt(unnamed, ...LIST_NOTES)).toEqual(none);
    expect(tagsAt(naming(''), ...LIST_NOTES)).toEqual(none);
    expect(tagsAt(naming(' []'), ...LIST_NOTES)).toEqual(none);
    // An operation written under an address a callback calls is one too.
    const called = ['components', 'callbacks', 'noteCreated', '{$request.body#/callbackUrl}', 'post', 'tags'];
    expect(tagsAt(NOTES_HTTP, ...called)).toEqual(none);
  });

  it('is none where an item is no word, and where the text writes no list there', () => {
    expect(tagsAt(naming(' [notes, 1]'), ...LIST_NOTES)).toBeNull();
    expect(tagsAt(naming(' [1, 2]'), ...LIST_NOTES)).toBeNull();
    expect(tagsAt(naming(' [notes, null]'), ...LIST_NOTES)).toBeNull();
    expect(tagsAt(naming(' notes'), ...LIST_NOTES)).toBeNull();
  });

  it('is none at the document’s own list of its tags, and at the keyword under anything but an operation', () => {
    expect(tagsAt(NOTES_HTTP, 'tags')).toBeNull();
    expect(tagsAt(NOTES_HTTP, 'paths', '/notes', 'tags')).toBeNull();
    expect(tagsAt(NOTES_HTTP, 'components', 'schemas', 'Note', 'properties', 'tags')).toBeNull();
  });

  it('is none in a text written in JSON', () => {
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture is not written as JSON');
    expect(json.text).toContain('"tags": [');
    expect(tagsAt(json.text, ...LIST_NOTES)).toBeNull();
  });
});

describe('what the list of the scopes a way of an OpenAPI text asks of a scheme holds', () => {
  const WAY = ['paths', '/notes', 'post', 'security', '0'];
  const ASKED = [...WAY, 'oauth2'];
  const WRITTEN = "        - oauth2: ['notes:write']\n";

  function scopesAt(text: string, ...at: string[]) {
    const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
    if (groups === null) throw new Error('the text has no outline');
    return specValueMembers(readSpecCardSource(text, 'openapi-3.1', groups), at);
  }

  /** The fixture with the way its create operation writes written another way. */
  function asking(way: string): string {
    const text = NOTES_HTTP.replace(WRITTEN, way);
    if (text === NOTES_HTTP) throw new Error('the way is written no other way');
    return text;
  }

  it('is its words, though its key shares the line of its way’s `- `, with the scopes the scheme declares that it asks none of', () => {
    expect(scopesAt(NOTES_HTTP, ...ASKED)).toEqual({ kind: 'string', members: ['notes:write'], known: ['notes:read'] });
    expect(scopesAt(NOTES_HTTP, 'security', '1', 'oauth2')).toEqual({
      kind: 'string',
      members: ['notes:read'],
      known: ['notes:write'],
    });
    const lines = asking('        - oauth2:\n            - notes:write\n            - notes:purge\n');
    expect(scopesAt(lines, ...ASKED)).toEqual({
      kind: 'string',
      members: ['notes:write', 'notes:purge'],
      known: ['notes:read'],
    });
    // A scheme a way needs after another has a line of its own.
    const second = asking("        - bearerAuth: []\n          oauth2: ['notes:write']\n");
    expect(scopesAt(second, ...ASKED)?.members).toEqual(['notes:write']);
  });

  it('says none known where it asks every scope the scheme declares, and names no part', () => {
    const every = scopesAt(asking("        - oauth2: ['notes:write', 'notes:read']\n"), ...ASKED);
    expect(every).toEqual({ kind: 'string', members: ['notes:write', 'notes:read'] });
  });

  it('holds no word, and is a list all the same, under a scheme that takes scopes and is asked none', () => {
    const none = { kind: 'string', members: [], known: ['notes:read', 'notes:write'] };
    expect(scopesAt(asking('        - oauth2: []\n'), ...ASKED)).toEqual(none);
    expect(scopesAt(asking('        - oauth2:\n'), ...ASKED)).toEqual(none);
  });

  it('is none under a scheme that takes no scope and is asked none, and its words where the text asks one of it', () => {
    expect(scopesAt(NOTES_HTTP, 'security', '0', 'bearerAuth')).toBeNull();
    expect(scopesAt(asking('        - bearerAuth: []\n'), ...WAY, 'bearerAuth')).toBeNull();
    expect(scopesAt(asking('        - bearerAuth: [admin]\n'), ...WAY, 'bearerAuth')).toEqual({
      kind: 'string',
      members: ['admin'],
    });
    // A name the document defines no scheme by takes none either.
    expect(scopesAt(asking('        - legacy: []\n'), ...WAY, 'legacy')).toBeNull();
    expect(scopesAt(asking('        - legacy: [old]\n'), ...WAY, 'legacy')).toEqual({
      kind: 'string',
      members: ['old'],
    });
  });

  it('is none where a page changes no list there: a way in braces, a scope that is no word, a value that is no list', () => {
    expect(scopesAt(asking("        - {oauth2: ['notes:write']}\n"), ...ASKED)).toBeNull();
    expect(scopesAt(asking('        - oauth2: [1]\n'), ...ASKED)).toBeNull();
    expect(scopesAt(asking("        - oauth2: ['notes:write', null]\n"), ...ASKED)).toBeNull();
    expect(scopesAt(asking('        - oauth2: notes\n'), ...ASKED)).toBeNull();
    // A scheme the way does not name has no list there, and a way is none itself.
    expect(scopesAt(NOTES_HTTP, 'security', '0', 'oauth2')).toBeNull();
    expect(scopesAt(NOTES_HTTP, ...WAY)).toBeNull();
  });

  it('is none in a text written in JSON', () => {
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture is not written as JSON');
    expect(json.text).toContain('"oauth2": [');
    expect(scopesAt(json.text, ...ASKED)).toBeNull();
  });
});

describe('a text typed for a new member of a list of plain values', () => {
  it('is refused where the list holds that word already, and taken where it holds none such', () => {
    const words = { kind: 'string', members: ['open', 'done', '5'] } as const;
    expect(specMemberRefuses(words, 'open')).toBe(true);
    expect(specMemberRefuses(words, '5')).toBe(true);
    expect(specMemberRefuses(words, 'Open')).toBe(false);
    // A word takes any text: one the syntax would read as a number, too.
    expect(specMemberRefuses(words, '7')).toBe(false);
    expect(specMemberRefuses(words, 'true')).toBe(false);
  });

  it('is refused in a list of numbers where it is no number, or a number the list holds however it is written', () => {
    const numbers = { kind: 'number', members: ['1', '5.0', '0x1F'] } as const;
    expect(specMemberRefuses(numbers, 'seven')).toBe(true);
    expect(specMemberRefuses(numbers, 'true')).toBe(true);
    expect(specMemberRefuses(numbers, '5')).toBe(true);
    expect(specMemberRefuses(numbers, '31')).toBe(true);
    expect(specMemberRefuses(numbers, '7')).toBe(false);
    expect(specMemberRefuses(numbers, '5.5')).toBe(false);
  });

  it('is refused in a list of true and false where it is neither, or the one the list holds', () => {
    const flags = { kind: 'boolean', members: ['true'] } as const;
    expect(specMemberRefuses(flags, 'yes')).toBe(true);
    expect(specMemberRefuses(flags, 'True')).toBe(true);
    expect(specMemberRefuses(flags, 'false')).toBe(false);
  });
});
