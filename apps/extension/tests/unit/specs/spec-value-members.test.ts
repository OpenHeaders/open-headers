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
 */

import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specMemberRefuses, specValueMembers } from '@openheaders/ui/workbench/components/specs/spec-value-members';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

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
    expect(specValueMembers({ format: 'asyncapi', groups, document: null }, STATE)).toBeNull();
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
