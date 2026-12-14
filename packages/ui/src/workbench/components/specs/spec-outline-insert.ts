/**
 * Spec outline Add affordances — the door to insertion planning.
 *
 * `planSpecInsertion` answers WHERE a scaffolded part lands and WHAT
 * text to insert. Each format owns its parts and their text
 * (`openapi-insert`, `asyncapi-insert`, `graphql-insert`,
 * `proto-insert`); where text
 * lands is `yaml-insert`'s in a YAML document and `block-insert`'s in a
 * text of brace-delimited blocks; this module hands a target to the
 * format it belongs to. Which part of a text takes an Add is the
 * outline's to say (`SpecOutlineNode.insert`), read by each format off
 * its own text. The caller applies the plan to the MONACO BUFFER
 * (undoable edit; dirty derives) — never to the mirror; the verbatim
 * save law is untouched.
 *
 * No JSON by design (S6 ratification): an OpenAPI or AsyncAPI text
 * written in JSON, and a GraphQL introspection result, hide the
 * affordances — JSON emission lands with the import legs if demand
 * shows. Returns null when the buffer does not currently parse (the
 * validation strip is already telling the user why), and wherever the
 * target's format has nothing to write there.
 */

import type { SpecFormat } from '@openheaders/core/types';
import type { YAMLMap } from 'yaml';
import { type AsyncApiInsertTarget, asyncApiInsertPlan } from './asyncapi-insert';
import { type GraphqlInsertTarget, planGraphqlInsertion } from './graphql-insert';
import { type OpenApiInsertTarget, openApiInsertPlan } from './openapi-insert';
import { openApiOperationRuleOf } from './openapi-operations';
import { type ProtoInsertTarget, planProtoInsertion } from './proto-insert';
import type { SpecInsertion } from './spec-insertion';
import { type SpecTextSyntax, specFormatHasTextSyntax } from './spec-text-syntax';
import { parseYamlRoot, placeYamlSnippet, type YamlInsertPlan } from './yaml-insert';

export type { SpecInsertion } from './spec-insertion';

type YamlInsertTarget = OpenApiInsertTarget | AsyncApiInsertTarget;

export type SpecInsertTarget = YamlInsertTarget | GraphqlInsertTarget | ProtoInsertTarget;

/**
 * Whether a spec's text is written in a syntax its parts come in. A
 * format written in YAML or JSON has its parts in YAML, so its text in
 * JSON offers no Add; `syntax` is what the text is written in, whatever
 * its file is named. A format with a syntax of its own is asked nothing
 * here: its outline says what its text takes.
 */
export function specAcceptsInserts(format: SpecFormat, syntax: SpecTextSyntax): boolean {
  return !specFormatHasTextSyntax(format) || syntax === 'yaml';
}

function yamlInsertPlan(content: string, root: YAMLMap, target: YamlInsertTarget): YamlInsertPlan | null {
  switch (target.kind) {
    case 'asyncServer':
    case 'asyncChannel':
    case 'asyncOperation':
    case 'asyncSchema':
    case 'asyncMessage':
    case 'asyncComponent':
      return asyncApiInsertPlan(root, target);
    default:
      return openApiInsertPlan(root, target, openApiOperationRuleOf(content));
  }
}

function planYamlInsertion(content: string, target: YamlInsertTarget): SpecInsertion | null {
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const plan = yamlInsertPlan(content, root, target);
  return plan === null ? null : placeYamlSnippet(content, root, plan);
}

export function planSpecInsertion(content: string, target: SpecInsertTarget): SpecInsertion | null {
  switch (target.kind) {
    case 'graphqlField':
    case 'graphqlType':
    case 'graphqlInterface':
    case 'graphqlUnion':
    case 'graphqlEnum':
    case 'graphqlInput':
    case 'graphqlScalar':
    case 'graphqlDirective':
      return planGraphqlInsertion(content, target);
    case 'protoService':
    case 'protoMessage':
    case 'protoEnum':
    case 'protoRpc':
      return planProtoInsertion(content, target);
    default:
      return planYamlInsertion(content, target);
  }
}
