/**
 * What stands in the way of a GraphQL request's schema, as the Schema
 * tab's card says it and the dot on the tab's name follows — one
 * reading for both.
 *
 * A linked spec that is gone from the workspace is its own sentence.
 * Then why the last introspection gave nothing (said only while
 * introspection is the source), and last what the standing source —
 * the linked spec's text, or the endpoint's kept answer — leaves
 * unread.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { introspectionFailureText } from './graphql-introspection-copy';
import type { GraphqlSchemaState } from './use-graphql-schema';
import type { GraphqlSpecBinding } from './useGraphqlSpecBinding';

export interface GraphqlSchemaFaultSaid {
  sentence: string;
  details: string[];
}

/** The most of a schema's build problems the card lists. */
const PROBLEMS_SHOWN = 8;

export function graphqlSchemaFault(
  state: GraphqlSchemaState,
  binding: GraphqlSpecBinding,
  t: Translate,
): GraphqlSchemaFaultSaid | null {
  if (binding.kind === 'missing') {
    return { sentence: t('workbench.editors.request.definition.specMissing'), details: [] };
  }
  if (state.failure !== null) {
    return {
      sentence: t('workbench.editors.graphql.explorer.loadFailed'),
      details: [introspectionFailureText(state.failure, t)],
    };
  }
  if (state.problems.length > 0) {
    return {
      sentence: t('workbench.editors.graphql.schema.fault.problems'),
      details: state.problems.slice(0, PROBLEMS_SHOWN),
    };
  }
  return null;
}
