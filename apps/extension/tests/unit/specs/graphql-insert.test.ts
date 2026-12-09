/**
 * GraphQL's scaffolded parts — what an outline row's Add writes into a
 * schema written in SDL.
 *
 * Pins the contract: a field lands on its own line before its type's
 * closing brace, indented as the type's last field is and written with
 * the text's own line ends; a type with an empty block, with a block on
 * one line or with none takes it all the same, an extension where the
 * text holds no definition, and a type the text does not hold is
 * written whole at its end; a definition lands at the text's end one
 * blank line after what is there; names mint a number on repeat, types
 * in one namespace; every applied plan leaves the schema with no
 * problem; an introspection result takes nothing.
 */

import { schemaFromSdl, schemaToIntrospection } from '@openheaders/core/graphql';
import { readSpecProblems } from '@openheaders/core/spec-problems';
import { buildGraphqlOutline } from '@openheaders/ui/workbench/components/specs/graphql-outline';
import {
  planSpecInsertion,
  type SpecInsertTarget,
} from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { GRAPHQL_SDL_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

const field = (typeName: string): SpecInsertTarget => ({ kind: 'graphqlField', typeName });

const DEFINITIONS: SpecInsertTarget[] = [
  { kind: 'graphqlType' },
  { kind: 'graphqlInterface' },
  { kind: 'graphqlUnion' },
  { kind: 'graphqlEnum' },
  { kind: 'graphqlInput' },
  { kind: 'graphqlScalar' },
  { kind: 'graphqlDirective' },
];

function apply(content: string, target: SpecInsertTarget): string {
  const plan = planSpecInsertion(content, target);
  expect(plan).not.toBeNull();
  if (plan === null) return content;
  return content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
}

const selected = (content: string, target: SpecInsertTarget): string | null => {
  const plan = planSpecInsertion(content, target);
  if (plan === null) return null;
  const next = content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
  return next.slice(plan.selectionStart, plan.selectionEnd);
};

const labels = (content: string, group: number): string[] =>
  (buildGraphqlOutline(content)?.[group].children ?? []).map((node) => node.label);

describe('an Add of a field on an SDL text', () => {
  it('lands on its own line before the type’s closing brace, indented as its last field, the name selected', () => {
    const next = apply(GRAPHQL_SDL_SCAFFOLD, field('Query'));
    expect(next).toContain(
      '  search(term: String!, limit: Int = 5): [SearchResult!]!\n  newField: String\n}\n\ntype Mutation {',
    );
    expect(labels(next, 0)).toEqual(['viewer', 'user', 'search', 'newField']);
    expect(selected(GRAPHQL_SDL_SCAFFOLD, field('Query'))).toBe('newField');
    expect(labels(apply(next, field('Query')), 0).slice(-2)).toEqual(['newField', 'newField2']);
    expect(readSpecProblems(apply(next, field('Mutation')), 'graphql')).toEqual([]);
  });

  it('takes the indentation of the last field, and a comment after that field stays with it', () => {
    const wide = 'type Query {\n    """The viewer."""\n    viewer: ID # who asks\n}\n';
    expect(apply(wide, field('Query'))).toBe(
      'type Query {\n    """The viewer."""\n    viewer: ID # who asks\n    newField: String\n}\n',
    );
    const tabbed = 'type Query {\n\tviewer: ID\n}\n';
    expect(apply(tabbed, field('Query'))).toBe('type Query {\n\tviewer: ID\n\tnewField: String\n}\n');
  });

  it('writes the text’s own line ends', () => {
    const crlf = 'type Query {\r\n  viewer: ID\r\n}\r\n';
    expect(apply(crlf, field('Query'))).toBe('type Query {\r\n  viewer: ID\r\n  newField: String\r\n}\r\n');
    expect(apply(crlf, { kind: 'graphqlScalar' })).toBe(`${crlf}\r\nscalar NewScalar\r\n`);
  });

  it('a block on one line, an empty block and a type with no block take the field all the same', () => {
    expect(apply('type Query { viewer: ID }\n', field('Query'))).toBe(
      'type Query { viewer: ID \n  newField: String\n}\n',
    );
    expect(apply('type Query {}\n', field('Query'))).toBe('type Query {\n  newField: String\n}\n');
    expect(apply('type Query\nscalar Date\n', field('Query'))).toBe(
      'type Query {\n  newField: String\n}\nscalar Date\n',
    );
    expect(apply('type Query @live\n', field('Query'))).toBe('type Query @live {\n  newField: String\n}\n');
  });

  it('goes into the type’s definition where the text holds one, into its extension where it holds no other', () => {
    const both = 'extend type Query {\n  later: ID\n}\n\ntype Query {\n  viewer: ID\n}\n';
    expect(apply(both, field('Query'))).toBe(
      'extend type Query {\n  later: ID\n}\n\ntype Query {\n  viewer: ID\n  newField: String\n}\n',
    );
    const extension = 'extend type Query {\n  newField: ID\n}\n';
    expect(apply(extension, field('Query'))).toBe('extend type Query {\n  newField: ID\n  newField2: String\n}\n');
  });

  it('a type the text does not hold is written whole at its end, with the field', () => {
    const next = apply('type Query {\n  viewer: ID\n}\n', field('Mutation'));
    expect(next).toBe('type Query {\n  viewer: ID\n}\n\ntype Mutation {\n  newField: String\n}\n');
    expect(labels(next, 1)).toEqual(['newField']);
    expect(selected('type Query {\n  viewer: ID\n}\n', field('Mutation'))).toBe('newField');
    expect(readSpecProblems(next, 'graphql')).toEqual([]);
  });

  it('a name another kind of type holds takes no field', () => {
    expect(planSpecInsertion('type Query {\n  viewer: ID\n}\nscalar Mutation\n', field('Mutation'))).toBeNull();
  });
});

describe('an Add of a definition on an SDL text', () => {
  it('lands at the text’s end, one blank line after what is there', () => {
    const body = 'type Query {\n  viewer: ID\n}';
    const added = '\nscalar NewScalar\n';
    expect(apply(`${body}\n`, { kind: 'graphqlScalar' })).toBe(`${body}\n${added}`);
    expect(apply(body, { kind: 'graphqlScalar' })).toBe(`${body}\n${added}`);
    expect(apply(`${body}\n\n`, { kind: 'graphqlScalar' })).toBe(`${body}\n${added}`);
  });

  it('each kind is written as its starter writes it, a union over the first object type the text defines', () => {
    const texts = DEFINITIONS.map((target) => planSpecInsertion(GRAPHQL_SDL_SCAFFOLD, target)?.text);
    expect(texts).toEqual([
      '\ntype NewType {\n  id: ID!\n}\n',
      '\ninterface NewInterface {\n  id: ID!\n}\n',
      '\nunion NewUnion = User\n',
      '\nenum NewEnum {\n  VALUE\n}\n',
      '\ninput NewInput {\n  value: String\n}\n',
      '\nscalar NewScalar\n',
      '\ndirective @newDirective on FIELD_DEFINITION\n',
    ]);
    expect(DEFINITIONS.map((target) => selected(GRAPHQL_SDL_SCAFFOLD, target))).toEqual([
      'NewType',
      'NewInterface',
      'NewUnion',
      'NewEnum',
      'NewInput',
      'NewScalar',
      'newDirective',
    ]);
  });

  it('every kind added to the starter, twice, joins its group under a new name and leaves no problem', () => {
    let doc = GRAPHQL_SDL_SCAFFOLD;
    for (const target of [...DEFINITIONS, ...DEFINITIONS]) {
      doc = apply(doc, target);
      expect(readSpecProblems(doc, 'graphql')).toEqual([]);
    }
    expect(labels(doc, 3).slice(-2)).toEqual(['NewType', 'NewType2']);
    expect(labels(doc, 4).slice(-2)).toEqual(['NewInterface', 'NewInterface2']);
    expect(labels(doc, 5).slice(-2)).toEqual(['NewUnion', 'NewUnion2']);
    expect(labels(doc, 6).slice(-2)).toEqual(['NewEnum', 'NewEnum2']);
    expect(labels(doc, 7).slice(-2)).toEqual(['NewInput', 'NewInput2']);
    expect(labels(doc, 8).slice(-2)).toEqual(['NewScalar', 'NewScalar2']);
    expect(labels(doc, 9).slice(-2)).toEqual(['@newDirective', '@newDirective2']);
  });

  it('types share one namespace: a name an input holds is not given to a new type', () => {
    expect(apply('input NewType {\n  value: String\n}\n', { kind: 'graphqlType' })).toContain('type NewType2 {');
  });

  it('a union with no object type to hold names the one an Add would write, and that Add then writes it', () => {
    const next = apply('scalar Date\n', { kind: 'graphqlUnion' });
    expect(next).toBe('scalar Date\n\nunion NewUnion = NewType\n');
    expect(apply(next, { kind: 'graphqlType' })).toContain('union NewUnion = NewType\n\ntype NewType {\n');
  });
});

describe('a GraphQL text that takes nothing', () => {
  it('an introspection result, and a text that does not parse', () => {
    const built = schemaFromSdl(GRAPHQL_SDL_SCAFFOLD).schema;
    if (built === null) throw new Error('the scaffold builds');
    const introspection = JSON.stringify({ data: schemaToIntrospection(built) });
    for (const target of [field('Query'), ...DEFINITIONS]) {
      expect(planSpecInsertion(introspection, target)).toBeNull();
      expect(planSpecInsertion('type Query {', target)).toBeNull();
      // A text that opens with a brace is read as a result, never as SDL — though this one parses as a query.
      expect(planSpecInsertion('{ viewer }', target)).toBeNull();
    }
  });
});
