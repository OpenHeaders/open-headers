/**
 * The gRPC server reflection protocol's messages.
 *
 * Pins both directions against peers: a request is the bytes grpcurl
 * 1.9.3 sends for the same ask, and each answer here is the bytes a
 * grpc-go 1.83.2 reflection service sent — its list of services, a
 * file, and its refusal of a name it does not hold. The request for a
 * file by name is not one grpcurl sent in the recording; that server
 * answered it with the file.
 */

import {
  decodeGrpcReflectionResponse,
  encodeGrpcReflectionRequest,
  GRPC_REFLECTION_PATHS,
  ProtoCodecError,
  readFileDescriptor,
} from '@openheaders/core/proto';
import { describe, expect, it } from 'vitest';
import { COMMON } from './descriptor-fixtures';

const bytesOf = (hex: string): Uint8Array =>
  Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
const hexOf = (bytes: Uint8Array): string => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

describe('reflection requests', () => {
  it('asks by the current version first, then the one before it', () => {
    expect(GRPC_REFLECTION_PATHS).toEqual([
      '/grpc.reflection.v1.ServerReflection/ServerReflectionInfo',
      '/grpc.reflection.v1alpha.ServerReflection/ServerReflectionInfo',
    ]);
  });

  it('writes the list request as the peer does', () => {
    expect(hexOf(encodeGrpcReflectionRequest({ kind: 'list-services' }))).toBe('3a012a');
  });

  it('writes the request for a name’s file as the peer does', () => {
    const request = encodeGrpcReflectionRequest({
      kind: 'file-containing-symbol',
      symbol: 'openheaders.library.v1.BookService',
    });
    expect(hexOf(request)).toBe('22226f70656e686561646572732e6c6962726172792e76312e426f6f6b53657276696365');
  });

  it('writes the request for a file by its name', () => {
    expect(hexOf(encodeGrpcReflectionRequest({ kind: 'file-by-filename', filename: 'common.proto' }))).toBe(
      '1a0c636f6d6d6f6e2e70726f746f',
    );
  });
});

describe('reflection answers', () => {
  it('reads a server’s list of services', () => {
    const answer =
      '12033a012a325e0a120a106c65676163792e76312e4c65676163790a120a106d6f6465726e2e76312e4d6f6465726e0a240a226f70656e' +
      '686561646572732e6c6962726172792e76312e426f6f6b536572766963650a0e0a0c776964652e76312e57696465';
    expect(decodeGrpcReflectionResponse(bytesOf(answer))).toEqual({
      kind: 'services',
      names: ['legacy.v1.Legacy', 'modern.v1.Modern', 'openheaders.library.v1.BookService', 'wide.v1.Wide'],
    });
  });

  it('hands a file on as the bytes it arrived in', () => {
    const answer = `120e1a0c636f6d6d6f6e2e70726f746f226a0a68${COMMON.descriptorHex}`;
    const response = decodeGrpcReflectionResponse(bytesOf(answer));
    if (response.kind !== 'files') throw new Error(`read as ${response.kind}`);
    expect(response.descriptors.map(hexOf)).toEqual([COMMON.descriptorHex]);
    expect(readFileDescriptor(response.descriptors[0]).path).toBe('common.proto');
  });

  it('reads a server’s refusal of a name it does not hold', () => {
    const answer =
      '1220221e6f70656e686561646572732e6c6962726172792e76312e4d697373696e673a140805121070726f746f3a206e6f7420666f756e64';
    expect(decodeGrpcReflectionResponse(bytesOf(answer))).toEqual({
      kind: 'error',
      code: 5,
      message: 'proto: not found',
    });
  });

  it('reads an answer to a request it never sends, and no answer at all, as other', () => {
    // `all_extension_numbers_response` (5), after a fixed32 and a group no version declares.
    expect(decodeGrpcReflectionResponse(bytesOf('7d010000007b7c2a020a00'))).toEqual({ kind: 'other' });
    expect(decodeGrpcReflectionResponse(new Uint8Array())).toEqual({ kind: 'other' });
  });

  it('throws on bytes that are not a message', () => {
    expect(() => decodeGrpcReflectionResponse(bytesOf('32ff01'))).toThrow(ProtoCodecError);
    expect(() => decodeGrpcReflectionResponse(bytesOf('0e00'))).toThrow(ProtoCodecError);
  });
});
