/**
 * The entries a server and a channel of an AsyncAPI text write under a
 * name — a variable, a parameter — as a page writes them: where each
 * says its own values, the values it allows as a list, what it can say
 * and does not yet, and, for a parameter that says a schema, what that
 * schema can say beside it.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { asyncApiEntryKindAt } from '@openheaders/ui/workbench/components/specs/asyncapi-entries';
import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardField,
  type SpecCardSource,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecInsertion, SpecReplacement } from '@openheaders/ui/workbench/components/specs/spec-insertion';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { planSpecField, planSpecMember } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specFieldsAt } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueMembers } from '@openheaders/ui/workbench/components/specs/spec-value-members';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTE_TOPICS_26 } from '../../__fixtures__/asyncapi-note-topics-26';

const REGION = ['servers', 'production', 'variables', 'region'];
const NOTE_ID = ['channels', 'noteEvents', 'parameters', 'noteId'];
const NOTE_ID_26 = ['channels', 'notes/{noteId}/events', 'parameters', 'noteId'];
const EVENTS_26 = 'channel:notes/{noteId}/events';

/** A text with one stretch written another way; it throws where the text holds no such stretch. */
function rewritten(text: string, from: string, to: string): string {
  const next = text.replace(from, to);
  if (next === text) throw new Error(`the text writes no ${from}`);
  return next;
}

/** The 3.x fixture with its server's variable and its channel's parameter written in place. */
const OWN = rewritten(
  rewritten(
    NOTE_TOPICS,
    "        $ref: '#/components/serverVariables/region'\n",
    '        enum: [eu, us]\n        default: eu\n',
  ),
  "      noteId:\n        $ref: '#/components/parameters/noteId'\n",
  "      noteId:\n        description: The note's number\n        enum: [first, second]\n" +
    '        location: $message.payload#/id\n',
);

function sourceOf(text: string, format: SpecFormat = 'asyncapi'): SpecCardSource {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the text does not parse');
  return readSpecCardSource(text, format, groups);
}

/** The fields a card lists under a heading, whatever kind of heading it is. */
function fieldsOf(source: SpecCardSource, outlineKey: string, heading: string): SpecCardField[] {
  const sections = buildSpecCardOf(source, outlineKey)?.sections ?? [];
  return sections.flatMap((section) => {
    if (section.kind !== 'fields' || section.heading === null) return [];
    const said = section.heading;
    const word = said.kind === 'label' ? said.label : said.kind === 'names' ? null : said.text;
    return word === heading ? section.fields : [];
  });
}

const variables = (text: string) => fieldsOf(sourceOf(text), 'server:production', 'variables');
const parameters = (text: string, outlineKey = 'channel:noteEvents') =>
  fieldsOf(sourceOf(text), outlineKey, 'parameters');
const lacked = (text: string, at: readonly string[]) => specFieldsAt(sourceOf(text), at);
const keywords = (text: string, at: readonly string[]) => lacked(text, at).map((field) => field.keyword);

/** A text with a plan's stretch written: lines it did not hold, or a stretch written over. */
function written(text: string, plan: SpecInsertion | SpecReplacement | null | undefined): string {
  if (plan === undefined || plan === null) throw new Error('nothing is written');
  const end = 'end' in plan ? plan.end : plan.offset;
  return text.slice(0, plan.offset) + plan.text + text.slice(end);
}

const withField = (text: string, path: readonly string[], keyword: string) =>
  written(text, planSpecField(text, 'asyncapi', 'yaml', { path, keyword }));

describe('an entry a part of an AsyncAPI text writes under a name, by where it is written', () => {
  it('is a server’s variable and a channel’s parameter, in the document’s own holder and in a reusable one', () => {
    expect(asyncApiEntryKindAt(REGION)).toBe('serverVariables');
    expect(asyncApiEntryKindAt(['components', 'servers', 'local', 'variables', 'region'])).toBe('serverVariables');
    expect(asyncApiEntryKindAt(NOTE_ID)).toBe('parameters');
    expect(asyncApiEntryKindAt(['components', 'channels', 'kept', 'parameters', 'noteId'])).toBe('parameters');
  });

  it('is none for the map that holds it, a place inside it, another holder’s key and a reusable part', () => {
    const others = [
      ['servers', 'production', 'variables'],
      [...REGION, 'enum'],
      ['servers', 'production', 'parameters', 'region'],
      ['channels', 'noteEvents', 'variables', 'noteId'],
      ['operations', 'sendCreateNote', 'parameters', 'noteId'],
      ['components', 'parameters', 'noteId'],
      [],
    ];
    for (const at of others) expect(asyncApiEntryKindAt(at), at.join('/')).toBeNull();
  });
});

describe('a variable and a parameter a 3.x text writes in place', () => {
  it('say where each of their values is written, and where they are written themselves', () => {
    const [noteId] = parameters(OWN);
    expect(noteId).toMatchObject({
      name: 'noteId',
      at: NOTE_ID,
      description: "The note's number",
      descriptionAt: [...NOTE_ID, 'description'],
      facts: [
        { keyword: 'enum', text: 'first, second', listAt: [...NOTE_ID, 'enum'] },
        { keyword: 'location', text: '$message.payload#/id', at: [...NOTE_ID, 'location'] },
      ],
    });
    const [region] = variables(OWN);
    expect(region).toMatchObject({
      name: 'region',
      at: REGION,
      facts: [
        { keyword: 'default', text: 'eu', at: [...REGION, 'default'] },
        { keyword: 'enum', text: 'eu, us', listAt: [...REGION, 'enum'] },
      ],
    });
    // A description is a place only where the entry says one.
    expect(region.descriptionAt).toBeUndefined();
  });

  it('hold the values they allow as members, which take one more', () => {
    const allowed = [...NOTE_ID, 'enum'];
    expect(specValueMembers(sourceOf(OWN), allowed)).toEqual({ kind: 'string', members: ['first', 'second'] });
    expect(specValueMembers(sourceOf(OWN), [...REGION, 'enum'])).toEqual({ kind: 'string', members: ['eu', 'us'] });
    const more = planSpecMember(OWN, 'asyncapi', 'yaml', { path: allowed, text: 'third', held: true });
    expect(written(OWN, more?.plan)).toContain('        enum: [first, second, third]\n');
    // No other list of the entry is one a page adds to.
    expect(specValueMembers(sourceOf(OWN), [...REGION, 'default'])).toBeNull();
  });

  it('are listed with what a reusable part of their kind says and they do not', () => {
    expect(lacked(OWN, NOTE_ID)).toEqual([
      { path: NOTE_ID, keyword: 'default' },
      { path: NOTE_ID, keyword: 'examples' },
    ]);
    expect(keywords(OWN, REGION)).toEqual(['description', 'examples']);
  });

  it('take a field as their own last lines, which their line then reads where it is written', () => {
    const more = withField(OWN, NOTE_ID, 'default');
    expect(more).toContain('        location: $message.payload#/id\n        default: value\n');
    expect(parameters(more)[0].facts).toMatchObject([
      { keyword: 'default', text: 'value', at: [...NOTE_ID, 'default'] },
      { keyword: 'enum' },
      { keyword: 'location' },
    ]);
    expect(keywords(more, NOTE_ID)).toEqual(['examples']);
    const described = withField(OWN, REGION, 'description');
    expect(variables(described)[0]).toMatchObject({
      description: 'Server variable description',
      descriptionAt: [...REGION, 'description'],
    });
  });

  it('say no place where a reference names them, and none of their own where the text takes no line under them', () => {
    for (const [field] of [variables(NOTE_TOPICS), parameters(NOTE_TOPICS)]) {
      expect([field.at, field.descriptionAt]).toEqual([undefined, undefined]);
      expect(field.facts.every((fact) => fact.at === undefined && fact.listAt === undefined)).toBe(true);
    }
    const flow = rewritten(
      OWN,
      '      region:\n        enum: [eu, us]\n        default: eu\n',
      '      region: { enum: [eu, us], default: eu }\n',
    );
    expect(variables(flow)[0].at).toBeUndefined();
    expect(keywords(flow, REGION)).toEqual([]);
  });
});

describe('a variable and a parameter a 2.x text writes in place', () => {
  const SCHEMA = [...NOTE_ID_26, 'schema'];
  const REGION_26 = ['servers', 'production', 'variables', 'region'];

  it('say their own places: a variable as one of any version, a parameter beside its schema’s', () => {
    const [region] = variables(NOTE_TOPICS_26);
    expect(region).toMatchObject({
      at: REGION_26,
      facts: [
        { keyword: 'default', text: 'eu', at: [...REGION_26, 'default'] },
        { keyword: 'enum', text: 'eu, us', listAt: [...REGION_26, 'enum'] },
      ],
    });
    const [noteId] = parameters(NOTE_TOPICS_26, EVENTS_26);
    expect(noteId).toMatchObject({
      at: NOTE_ID_26,
      type: [{ text: 'string', at: [...SCHEMA, 'type'] }],
      description: "The note's number",
      descriptionAt: [...NOTE_ID_26, 'description'],
      deprecated: false,
    });
  });

  it('list a parameter with what it lacks, then with what its schema does: all but a description', () => {
    expect(lacked(NOTE_TOPICS_26, NOTE_ID_26)).toEqual([
      { path: NOTE_ID_26, keyword: 'location' },
      ...['format', 'const', 'default', 'enum', 'minLength', 'maxLength', 'pattern', 'deprecated'].map((keyword) => ({
        path: SCHEMA,
        keyword,
      })),
    ]);
    // The schema itself, asked where it is written, still says its own description.
    expect(keywords(NOTE_TOPICS_26, SCHEMA)).toContain('description');
    // A parameter of a text whose parameters say no schema is listed with nothing of one.
    expect(lacked(OWN, NOTE_ID).every((field) => field.path === NOTE_ID)).toBe(true);
  });

  it('write a keyword of the schema under the schema, and one of the parameter under the parameter', () => {
    const allowing = withField(NOTE_TOPICS_26, SCHEMA, 'enum');
    expect(allowing).toContain("          examples: ['42']\n          enum:\n            - value\n    subscribe:");
    expect(parameters(allowing, EVENTS_26)[0].facts).toMatchObject([
      { keyword: 'enum', text: 'value', listAt: [...SCHEMA, 'enum'] },
      { keyword: 'examples' },
    ]);
    const located = withField(NOTE_TOPICS_26, NOTE_ID_26, 'location');
    expect(located).toContain("          examples: ['42']\n        location: $message.payload#/id\n    subscribe:");
    expect(parameters(located, EVENTS_26)[0].facts.at(-1)).toEqual({
      keyword: 'location',
      text: '$message.payload#/id',
      at: [...NOTE_ID_26, 'location'],
    });
  });

  it('strike a parameter whose schema says it is no longer to be used', () => {
    const gone = withField(NOTE_TOPICS_26, SCHEMA, 'deprecated');
    expect(gone).toContain("          examples: ['42']\n          deprecated: true\n");
    expect(parameters(gone, EVENTS_26)[0].deprecated).toBe(true);
    expect(keywords(gone, NOTE_ID_26)).not.toContain('deprecated');
  });

  it('list a parameter that says no schema with the schema itself, and with nothing of one', () => {
    const bare = rewritten(NOTE_TOPICS_26, "        schema:\n          type: string\n          examples: ['42']\n", '');
    expect(keywords(bare, NOTE_ID_26)).toEqual(['schema', 'location']);
    const typed = withField(bare, NOTE_ID_26, 'schema');
    expect(typed).toContain("        description: The note's number\n        schema:\n          type: string\n");
    expect(keywords(typed, NOTE_ID_26)).toContain('enum');
  });

  it('list a reusable parameter the same, at its row’s foot', () => {
    const kept = `${NOTE_TOPICS_26}  parameters:\n    noteId:\n      schema:\n        type: integer\n`;
    const at = ['components', 'parameters', 'noteId'];
    expect(lacked(kept, at)).toEqual([
      { path: at, keyword: 'description' },
      { path: at, keyword: 'location' },
      ...['format', 'const', 'default', 'enum', 'minimum', 'maximum', 'examples', 'deprecated'].map((keyword) => ({
        path: [...at, 'schema'],
        keyword,
      })),
    ]);
  });
});

describe('a server’s variable of an OpenAPI text', () => {
  const NOTES = `openapi: 3.1.0
info:
  title: Notes
  version: 1.0.0
servers:
  - url: https://{region}.openheaders.io
    variables:
      region:
        default: eu
        enum: [eu, us]
paths: {}
`;

  /** Every outline key of a text, its groups' among them. */
  function keysOf(nodes: readonly SpecOutlineNode[]): string[] {
    return nodes.flatMap((node) => [node.key, ...keysOf(node.children)]);
  }

  it('says no place: no page writes one there', () => {
    const source = sourceOf(NOTES, 'openapi-3.1');
    const keys = keysOf(buildSpecOutlineGroups(NOTES, 'openapi-3.1') ?? []);
    const [region] = keys.flatMap((key) => fieldsOf(source, key, 'variables'));
    expect(region).toMatchObject({ name: 'region', facts: [{ keyword: 'default' }, { keyword: 'enum' }] });
    expect(region.at).toBeUndefined();
    expect(region.facts.every((fact) => fact.at === undefined && fact.listAt === undefined)).toBe(true);
  });
});
