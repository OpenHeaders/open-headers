/**
 * GraphqlSpecTab — the GraphQL request's spec binding surface, the
 * family's Spec tab (last, behind the divider), in the one column every
 * Spec tab has (`DefinitionColumn`): the spec box for the request's own
 * `graphql` spec link (a request inside a spec-generated collection
 * inherits the collection's link until it picks its own), the
 * collection it reads through or was generated from, and the drift
 * since that generation. A linked spec that is gone, or whose text
 * leaves some of the schema unread, is the card on top.
 * No Apply: the linked spec IS the request's schema source, and the
 * Query tab's builder already is the per-field comparison against it.
 */

import type { RequestSpecLink } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography } from 'antd';
import type React from 'react';
import DefinitionColumn from '../shared/DefinitionColumn';
import SpecBox from '../shared/SpecBox';
import { specFormatLabel } from '../specs/spec-format-labels';
import type { GraphqlSchemaFaultSaid } from './graphql-schema-fault';
import type { GraphqlSpecBindingState } from './useGraphqlSpecBinding';

const { Text } = Typography;

interface GraphqlSpecTabProps {
  specs: GraphqlSpecBindingState;
  /** The request's OWN link — the box's value (an inherited link leaves it empty). */
  specLink: RequestSpecLink | undefined;
  onSpecLinkChange: (specUid: string | undefined) => void;
  /** What stands in the way of the linked spec's schema (`graphql-schema-fault`); null for none, and for no link. */
  fault: GraphqlSchemaFaultSaid | null;
  /** Reads the linked spec's text again. */
  onRefresh: () => void;
}

const GraphqlSpecTab: React.FC<GraphqlSpecTabProps> = ({ specs, specLink, onSpecLinkChange, fault, onRefresh }) => {
  const t = useT();
  const { binding, graphqlSpecs } = specs;
  const inheritedSpecName = binding.kind === 'linked' && binding.source === 'collection' ? binding.spec.name : null;

  return (
    <DefinitionColumn
      testid="graphql-spec-tab"
      fault={fault === null ? null : { ...fault, ...(binding.kind === 'linked' ? { onRetry: onRefresh } : {}) }}
      box={
        <SpecBox
          testid="graphql-spec-select"
          specs={graphqlSpecs}
          value={specLink?.specUid ?? null}
          placeholder={
            inheritedSpecName !== null
              ? t('workbench.editors.request.spec.inheritedPlaceholder', { name: inheritedSpecName })
              : t('workbench.editors.graphql.spec.selectPlaceholder')
          }
          format={specFormatLabel('graphql', null)}
          onChange={onSpecLinkChange}
          onRefresh={onRefresh}
        />
      }
    >
      {binding.kind === 'unlinked' && graphqlSpecs.length > 0 && (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('workbench.editors.graphql.spec.none')}
        </Text>
      )}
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
      <Text type="secondary" style={{ fontSize: 11 }}>
        {t('workbench.editors.graphql.spec.hint')}
      </Text>
    </DefinitionColumn>
  );
};

export default GraphqlSpecTab;
