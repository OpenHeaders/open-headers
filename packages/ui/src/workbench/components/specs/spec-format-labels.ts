/**
 * Presentation labels for the spec format picklist — product
 * vocabulary ("OpenAPI 3.1", "Protobuf 3"), deliberately not
 * localized. Shared by the editor's header badge and the sidebar's
 * create-new-spec menu so the two surfaces never drift.
 */

import type { SpecFormat } from '@openheaders/core/types';

export const SPEC_FORMAT_LABELS: Record<SpecFormat, string> = {
  'openapi-3.0': 'OpenAPI 3.0',
  'openapi-3.1': 'OpenAPI 3.1',
  protobuf: 'Protobuf 3',
  asyncapi: 'AsyncAPI 3.0',
  graphql: 'GraphQL',
};

/**
 * A format's short word and its version, as a spec's sidebar row leads
 * with them — the label above, cut to a tree tag. GraphQL has no version.
 */
export const SPEC_FORMAT_MARKS: Record<SpecFormat, { word: string; version: string | null }> = {
  'openapi-3.0': { word: 'OAS', version: '3.0' },
  'openapi-3.1': { word: 'OAS', version: '3.1' },
  protobuf: { word: 'PROTO', version: '3' },
  asyncapi: { word: 'ASYNC', version: '3.0' },
  graphql: { word: 'GQL', version: null },
};
