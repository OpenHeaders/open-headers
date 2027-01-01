/**
 * GrpcSpecTab — the Spec tab, the spec binding surface: the spec box
 * every Spec tab has (link a workspace Protobuf spec, open it, read it
 * again), the import of a .proto file as a spec, the linked spec's
 * counts, and what its text leaves unresolved as the card on top
 * (`grpc-definition-fault`). Where the request's definition comes from
 * at all — a linked spec or its server's own answer — is the Service
 * definition tab's (`GrpcServiceDefinitionTab`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography } from 'antd';
import type React from 'react';
import DefinitionColumn from '../shared/DefinitionColumn';
import SpecBox from '../shared/SpecBox';
import { specFormatLabel } from '../specs/spec-format-labels';
import { grpcSpecFault } from './grpc-definition-fault';
import type { GrpcSpecBinding } from './useGrpcSpecBinding';

const { Text } = Typography;

interface GrpcSpecTabProps {
  spec: GrpcSpecBinding;
  onLinkSpec: (specUid: string) => void;
  onUnlinkSpec: () => void;
  /** Open the hidden .proto file picker (owned by the editor — the
   *  method selector shares it). Handed in only where the person may
   *  make a spec: the tab has no import without it. */
  onImportProto?: () => void;
}

const GrpcSpecTab: React.FC<GrpcSpecTabProps> = ({ spec, onLinkSpec, onUnlinkSpec, onImportProto }) => {
  const t = useT();
  const { protobufSpecs, linkedSpec, derivation, refreshDerivation } = spec;
  const said = grpcSpecFault(derivation, t);
  return (
    <DefinitionColumn
      testid="grpc-spec-tab"
      fault={said === null ? null : { ...said, onRetry: refreshDerivation }}
      box={
        <SpecBox
          testid="grpc-spec-select"
          specs={protobufSpecs}
          value={linkedSpec?.uid ?? null}
          placeholder={t('workbench.editors.grpc.spec.selectPlaceholder')}
          format={specFormatLabel('protobuf', null)}
          onChange={(specUid) => (specUid === undefined ? onUnlinkSpec() : onLinkSpec(specUid))}
          onRefresh={refreshDerivation}
        />
      }
      importLabel={t('workbench.editors.grpc.method.importProto')}
      {...(onImportProto !== undefined ? { onImport: onImportProto } : {})}
    >
      {derivation && (
        <Text type="secondary" style={{ fontSize: 11 }} data-testid="grpc-spec-summary">
          {t('workbench.editors.grpc.spec.summary', {
            services: derivation.groups.length,
            methods: derivation.groups.reduce((n, g) => n + g.options.length, 0),
          })}
        </Text>
      )}
    </DefinitionColumn>
  );
};

export default GrpcSpecTab;
