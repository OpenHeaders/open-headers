/**
 * The gRPC server reflection protocol's messages — what a client asks
 * a server about its own services and what the server answers. The
 * current version and the one before it differ in their package name
 * alone, so one writer and one reader serve both. Written and read by
 * field number; a file's descriptor is handed on as the bytes it
 * arrived in, for `readFileDescriptor`.
 */

import { ProtoWriter, readWireFields } from './wire';

/**
 * The method a client calls, the current version first — a server that
 * holds the older one alone answers the first as unimplemented.
 */
export const GRPC_REFLECTION_PATHS: readonly string[] = [
  '/grpc.reflection.v1.ServerReflection/ServerReflectionInfo',
  '/grpc.reflection.v1alpha.ServerReflection/ServerReflectionInfo',
];

export type GrpcReflectionRequest =
  | { readonly kind: 'list-services' }
  /** The file that declares a service, a message or an enum, by its full name. */
  | { readonly kind: 'file-containing-symbol'; readonly symbol: string }
  /** A file by the name its importers write. */
  | { readonly kind: 'file-by-filename'; readonly filename: string };

export type GrpcReflectionResponse =
  | { readonly kind: 'services'; readonly names: readonly string[] }
  /** Serialized file descriptors — the file asked for and, where the server sends them, the files it imports. */
  | { readonly kind: 'files'; readonly descriptors: readonly Uint8Array[] }
  /** The server's refusal of one request: a gRPC status code and its sentence. */
  | { readonly kind: 'error'; readonly code: number; readonly message: string }
  /** An answer to a request this client never sends. */
  | { readonly kind: 'other' };

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

/** `ServerReflectionRequest.message_request` — each member a string. */
const REQUEST_FIELD: Readonly<Record<GrpcReflectionRequest['kind'], number>> = {
  'file-by-filename': 3,
  'file-containing-symbol': 4,
  'list-services': 7,
};

/** What a list request carries — the protocol reads no meaning into it. */
const LIST_SERVICES_CONTENT = '*';

export function encodeGrpcReflectionRequest(request: GrpcReflectionRequest): Uint8Array {
  const content =
    request.kind === 'list-services'
      ? LIST_SERVICES_CONTENT
      : request.kind === 'file-containing-symbol'
        ? request.symbol
        : request.filename;
  const bytes = utf8Encoder.encode(content);
  const writer = new ProtoWriter();
  writer.tag(REQUEST_FIELD[request.kind], 2);
  writer.varintNumber(bytes.length);
  writer.raw(bytes);
  return writer.finish();
}

function readFiles(response: Uint8Array): Uint8Array[] {
  const descriptors: Uint8Array[] = [];
  for (const field of readWireFields(response)) {
    if (field.number === 1 && field.kind === 'bytes') descriptors.push(field.value);
  }
  return descriptors;
}

function readServices(response: Uint8Array): string[] {
  const names: string[] = [];
  for (const service of readWireFields(response)) {
    if (service.number !== 1 || service.kind !== 'bytes') continue;
    for (const field of readWireFields(service.value)) {
      if (field.number === 1 && field.kind === 'bytes') names.push(utf8Decoder.decode(field.value));
    }
  }
  return names;
}

function readError(response: Uint8Array): GrpcReflectionResponse {
  let code = 0;
  let message = '';
  for (const field of readWireFields(response)) {
    if (field.number === 1 && field.kind === 'varint') code = Number(BigInt.asIntN(32, field.value));
    else if (field.number === 2 && field.kind === 'bytes') message = utf8Decoder.decode(field.value);
  }
  return { kind: 'error', code, message };
}

/**
 * Read one `ServerReflectionResponse`. Throws `ProtoCodecError` where
 * the bytes are not a message.
 */
export function decodeGrpcReflectionResponse(bytes: Uint8Array): GrpcReflectionResponse {
  for (const field of readWireFields(bytes)) {
    if (field.kind !== 'bytes') continue;
    if (field.number === 4) return { kind: 'files', descriptors: readFiles(field.value) };
    if (field.number === 6) return { kind: 'services', names: readServices(field.value) };
    if (field.number === 7) return readError(field.value);
  }
  return { kind: 'other' };
}
