/**
 * Protobuf plane — the hand-rolled `.proto` toolchain behind the gRPC
 * client: census parsing, the schema registry resolved from a spec's
 * file set, the JSON ⇄ wire codec, and example-message synthesis.
 * Import via `@openheaders/core/proto`.
 */

export {
  decodeMessage,
  encodeMessage,
  PROTO_UNKNOWN_FIELDS_KEY,
  PROTO_WELL_KNOWN_JSON,
  type ProtoDecodeOptions,
  type ProtoJsonValue,
} from './codec';
export {
  type ProtoDefinition,
  type ProtoDefinitionFailure,
  type ProtoDefinitionSource,
  readProtoDefinition,
} from './definition';
export { readFileDescriptor } from './descriptor';
export { synthesizeExampleMessage } from './example';
export {
  createGrpcFrameReader,
  decodeGrpcMessage,
  encodeGrpcTimeout,
  extractGrpcStatus,
  GRPC_STATUS_NAMES,
  type GrpcCallStatus,
  type GrpcFrameReader,
  type GrpcMetadataField,
  type GrpcWireFrame,
  grpcStatusLabel,
  readGrpcFrames,
  writeGrpcFrame,
} from './grpc-wire';
export { parseProto } from './parse';
export {
  decodeGrpcReflectionResponse,
  encodeGrpcReflectionRequest,
  GRPC_REFLECTION_PATHS,
  type GrpcReflectionRequest,
  type GrpcReflectionResponse,
} from './reflection';
export {
  buildRegistry,
  isProtoMapKeyType,
  isProtoScalarType,
  jsonNameOf,
  type ProtoMapKeyType,
  type ProtoRegistry,
  type ProtoRegistryIssue,
  type ProtoRegistryIssueKind,
  type ProtoScalarType,
  type ProtoSourceFile,
  type RegistryEnum,
  type RegistryField,
  type RegistryFieldType,
  type RegistryMessage,
  type RegistryRpc,
  type RegistryService,
} from './registry';
export {
  type ProtoCensus,
  type ProtoEnum,
  type ProtoEnumValue,
  type ProtoField,
  type ProtoFieldLabel,
  type ProtoImport,
  type ProtoMessage,
  type ProtoOneof,
  ProtoParseError,
  type ProtoRpc,
  type ProtoService,
  type ProtoStreamingShape,
} from './types';
export { ProtoCodecError } from './wire';
