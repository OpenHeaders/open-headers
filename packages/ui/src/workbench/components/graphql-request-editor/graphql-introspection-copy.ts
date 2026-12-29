/**
 * Why an introspection gave no schema, as the window says it. The
 * reader hands a failure by KIND (`GraphqlIntrospectionFailure`); the
 * sentence is written here, in the reader's language. What the endpoint
 * or the send said in its own words — a transport error, a status line,
 * the server's `errors[]`, the schema build's problems — prints as it
 * came.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { GraphqlIntrospectionFailure } from './use-graphql-schema';

export function introspectionFailureText(failure: GraphqlIntrospectionFailure, t: Translate): string {
  switch (failure.kind) {
    case 'no-answer':
      return t('workbench.editors.request.definition.noAnswer');
    case 'transport':
      return failure.message;
    case 'http':
      return `HTTP ${failure.status}${failure.statusText ? ` ${failure.statusText}` : ''}`;
    case 'graphql-errors':
      return failure.messages.join(' · ');
    case 'no-schema':
      return t('workbench.editors.graphql.schema.failure.noSchema');
    case 'malformed':
      return failure.messages.join(' · ');
  }
}
