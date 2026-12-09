/**
 * GraphQL's scaffolded parts — what an outline row's Add writes into a
 * schema written in SDL, and where its parser says the part goes. How
 * the text goes in is `block-insert`'s.
 *
 * A field goes into the object type named: before the closing brace of
 * its definition (an extension's where the text holds no definition),
 * in a block of its own where the type has none yet, and as a new type
 * at the text's end where the text has no type of that name — so a
 * root operation the schema does not define yet gets its type with the
 * first field. A definition — a type, an interface, a union, an enum,
 * an input, a scalar, a directive — goes at the text's end. Names mint
 * a number where one is taken: types share one namespace, directives
 * have their own.
 *
 * No plan for an introspection result (JSON has no place for a new
 * part), a text that does not parse, or a field for a name another
 * kind of type holds.
 */

import {
  type DefinitionNode,
  graphqlSchemaSourceKind,
  type ObjectTypeDefinitionNode,
  type ObjectTypeExtensionNode,
  parseDocument,
} from '@openheaders/core/graphql';
import { appendAtEnd, insertBeforeClose, openBlockAt } from './block-insert';
import { type SpecInsertion, type SpecSnippet, uniqueName } from './spec-insertion';

export type GraphqlInsertTarget =
  | { kind: 'graphqlField'; typeName: string }
  | { kind: 'graphqlType' }
  | { kind: 'graphqlInterface' }
  | { kind: 'graphqlUnion' }
  | { kind: 'graphqlEnum' }
  | { kind: 'graphqlInput' }
  | { kind: 'graphqlScalar' }
  | { kind: 'graphqlDirective' };

type DefinitionTarget = Exclude<GraphqlInsertTarget['kind'], 'graphqlField'>;

type ObjectTypeNode = ObjectTypeDefinitionNode | ObjectTypeExtensionNode;

const PLACEHOLDER_TYPE = 'NewType';

function isObjectType(definition: DefinitionNode): definition is ObjectTypeNode {
  return definition.kind === 'ObjectTypeDefinition' || definition.kind === 'ObjectTypeExtension';
}

/** The names the text's types hold, definitions and extensions alike — one namespace. */
function typeNames(definitions: readonly DefinitionNode[]): Set<string> {
  const names = new Set<string>();
  for (const definition of definitions) {
    switch (definition.kind) {
      case 'OperationDefinition':
      case 'FragmentDefinition':
      case 'SchemaDefinition':
      case 'SchemaExtension':
      case 'DirectiveDefinition':
        break;
      default:
        names.add(definition.name.value);
    }
  }
  return names;
}

function directiveNames(definitions: readonly DefinitionNode[]): Set<string> {
  const names = new Set<string>();
  for (const definition of definitions) {
    if (definition.kind === 'DirectiveDefinition') names.add(definition.name.value);
  }
  return names;
}

function fieldSnippet(taken: ReadonlySet<string>): SpecSnippet {
  const token = uniqueName('newField', taken, '');
  return { lines: [`${token}: String`], token };
}

function block(keyword: string, base: string, member: string, definitions: readonly DefinitionNode[]): SpecSnippet {
  const token = uniqueName(base, typeNames(definitions), '');
  return { lines: [`${keyword} ${token} {`, `  ${member}`, '}'], token };
}

const DEFINITIONS: Record<DefinitionTarget, (definitions: readonly DefinitionNode[]) => SpecSnippet> = {
  graphqlType: (definitions) => block('type', PLACEHOLDER_TYPE, 'id: ID!', definitions),
  graphqlInterface: (definitions) => block('interface', 'NewInterface', 'id: ID!', definitions),
  graphqlEnum: (definitions) => block('enum', 'NewEnum', 'VALUE', definitions),
  graphqlInput: (definitions) => block('input', 'NewInput', 'value: String', definitions),
  graphqlUnion: (definitions) => {
    const token = uniqueName('NewUnion', typeNames(definitions), '');
    // A union needs a member: the first object type the text defines, the one an Add would write where it has none.
    const member = definitions.find(
      (definition): definition is ObjectTypeDefinitionNode => definition.kind === 'ObjectTypeDefinition',
    );
    return { lines: [`union ${token} = ${member?.name.value ?? PLACEHOLDER_TYPE}`], token };
  },
  graphqlScalar: (definitions) => {
    const token = uniqueName('NewScalar', typeNames(definitions), '');
    return { lines: [`scalar ${token}`], token };
  },
  graphqlDirective: (definitions) => {
    const token = uniqueName('newDirective', directiveNames(definitions), '');
    return { lines: [`directive @${token} on FIELD_DEFINITION`], token };
  },
};

function planField(content: string, definitions: readonly DefinitionNode[], typeName: string): SpecInsertion | null {
  const homes = definitions.filter(isObjectType).filter((definition) => definition.name.value === typeName);
  if (homes.length === 0) {
    if (typeNames(definitions).has(typeName)) return null;
    const field = fieldSnippet(new Set());
    return appendAtEnd(content, { lines: [`type ${typeName} {`, `  ${field.lines[0]}`, '}'], token: field.token });
  }
  const snippet = fieldSnippet(new Set(homes.flatMap((home) => home.fields.map((field) => field.name.value))));
  const home = homes.find((definition) => definition.kind === 'ObjectTypeDefinition') ?? homes[0];
  // The parser keeps no place for a type's braces: a type that has a block ends with the brace that closes it.
  return content[home.end - 1] === '}'
    ? insertBeforeClose(content, home.end - 1, home.fields.at(-1)?.start ?? null, snippet)
    : openBlockAt(content, home.end, snippet);
}

export function planGraphqlInsertion(content: string, target: GraphqlInsertTarget): SpecInsertion | null {
  if (graphqlSchemaSourceKind(content) !== 'sdl') return null;
  const definitions = parseDocument(content).document?.definitions;
  if (definitions === undefined) return null;
  return target.kind === 'graphqlField'
    ? planField(content, definitions, target.typeName)
    : appendAtEnd(content, DEFINITIONS[target.kind](definitions));
}
