/**
 * GrpcSpecTab — the Spec tab, the spec binding surface in the format
 * every Spec tab has: the column the Service definition tab stands on
 * (`GrpcDefinitionColumn` — the spec box, the import of a .proto file,
 * server reflection beside it, the card on top) and, from the
 * linked spec, its counts.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography } from 'antd';
import type React from 'react';
import GrpcDefinitionColumn, { type GrpcDefinitionColumnProps } from './GrpcDefinitionColumn';

const { Text } = Typography;

const IDS = { column: 'grpc-spec-tab', box: 'grpc-spec-select', line: 'grpc-spec' };

const GrpcSpecTab: React.FC<GrpcDefinitionColumnProps> = (props) => {
  const t = useT();
  const { derivation } = props.spec;
  return (
    <GrpcDefinitionColumn {...props} ids={IDS}>
      {derivation && (
        <Text type="secondary" style={{ fontSize: 11 }} data-testid="grpc-spec-summary">
          {t('workbench.editors.grpc.spec.summary', {
            services: derivation.groups.length,
            methods: derivation.groups.reduce((n, g) => n + g.options.length, 0),
          })}
        </Text>
      )}
    </GrpcDefinitionColumn>
  );
};

export default GrpcSpecTab;
