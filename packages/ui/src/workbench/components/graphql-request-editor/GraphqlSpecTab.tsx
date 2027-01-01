/**
 * GraphqlSpecTab — the GraphQL request's spec binding surface, the
 * family's Spec tab (last, behind the divider), in the format every
 * Spec tab has: the column the Schema tab stands on
 * (`GraphqlSchemaColumn` — the spec box, the import of a schema file,
 * introspection beside it, the card on top) and, from the linked
 * spec, the collection the request reads it through or was generated
 * from, and the drift since that generation.
 * No Apply: the linked spec IS the request's schema source, and the
 * Query tab's builder already is the per-field comparison against it.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography } from 'antd';
import type React from 'react';
import GraphqlSchemaColumn, { type GraphqlSchemaColumnProps } from './GraphqlSchemaColumn';

const { Text } = Typography;

const IDS = { column: 'graphql-spec-tab', box: 'graphql-spec-select', line: 'graphql-spec' };

const GraphqlSpecTab: React.FC<GraphqlSchemaColumnProps> = (props) => {
  const t = useT();
  const { binding } = props.specs;
  return (
    <GraphqlSchemaColumn {...props} ids={IDS}>
      {binding.kind === 'linked' && binding.collection !== null && (
        <Text type="secondary" style={{ fontSize: 11 }} data-testid="graphql-spec-from-collection">
          {t('workbench.editors.request.spec.fromCollection', { name: binding.collection.name })}
        </Text>
      )}
      {binding.kind === 'linked' && binding.drifted === true && (
        <Text type="warning" style={{ fontSize: 11 }} data-testid="graphql-spec-drifted">
          {t('workbench.editors.request.spec.drifted')}
        </Text>
      )}
    </GraphqlSchemaColumn>
  );
};

export default GraphqlSpecTab;
