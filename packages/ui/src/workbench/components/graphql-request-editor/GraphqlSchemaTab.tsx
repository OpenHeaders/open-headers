/**
 * GraphqlSchemaTab — the Schema tab: where the request's schema comes
 * from (`GraphqlSchemaColumn`) — a linked `graphql` spec, an SDL or
 * introspection file imported as one, or what the endpoint answers
 * under introspection, with what stands in its way as the card on top.
 */

import type React from 'react';
import GraphqlSchemaColumn, { type GraphqlSchemaColumnProps } from './GraphqlSchemaColumn';

const IDS = { column: 'graphql-schema-tab', box: 'graphql-schema-spec', line: 'graphql-schema' };

const GraphqlSchemaTab: React.FC<GraphqlSchemaColumnProps> = (props) => <GraphqlSchemaColumn {...props} ids={IDS} />;

export default GraphqlSchemaTab;
