/**
 * GrpcServiceDefinitionTab — the Service definition tab: where the
 * request's definition comes from (`GrpcDefinitionColumn`) — a linked
 * Protobuf spec, a .proto file imported as one, or the server's own
 * answer under reflection, with what stands in its way as the card on
 * top.
 */

import type React from 'react';
import GrpcDefinitionColumn, { type GrpcDefinitionColumnProps } from './GrpcDefinitionColumn';

const IDS = { column: 'grpc-definition-tab', box: 'grpc-definition-spec', line: 'grpc-definition' };

const GrpcServiceDefinitionTab: React.FC<GrpcDefinitionColumnProps> = (props) => (
  <GrpcDefinitionColumn {...props} ids={IDS} />
);

export default GrpcServiceDefinitionTab;
