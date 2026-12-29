/**
 * The definition a gRPC call is written and read by — which of a
 * request's two sources stands, read into its registry, and the
 * sentence for each way there is none. A linked Protobuf spec stands
 * wherever the host loaded one; a request that links none is defined
 * by the files its server answered under reflection, which the caller
 * kept and hands along with the call (the request's saved shape holds
 * neither — no link means reflection).
 *
 * The read itself is the core's one reader (`readProtoDefinition`),
 * the same the method list asks; a call refuses on the first file
 * that does not read, where a list shows the rest.
 */

import { type ProtoRegistry, readProtoDefinition } from '@openheaders/core/proto';
import type { GrpcReflectedFile, GrpcRequest, Spec } from '@openheaders/core/types';

export interface GrpcCallDefinitionSources {
  /** The linked Protobuf spec's LIVE entity, loaded by the host;
   *  `null` when the request has no link or the spec is gone. */
  spec: Spec | null;
  /** The files the request's server answered under reflection, as the
   *  caller kept them; read only where no spec stands. */
  reflectedFiles?: readonly GrpcReflectedFile[];
}

export type GrpcCallDefinition =
  | {
      ok: true;
      registry: ProtoRegistry;
      /** The source as a sentence's subject — what a gap in it is said of. */
      subject: string;
    }
  | { ok: false; error: string };

export function readGrpcCallDefinition(request: GrpcRequest, sources: GrpcCallDefinitionSources): GrpcCallDefinition {
  if (sources.spec !== null) {
    const { registry, failures } = readProtoDefinition({ kind: 'texts', files: sources.spec.files });
    const failed = failures[0];
    if (failed !== undefined) {
      return { ok: false, error: `The spec file ${failed.path} does not parse: ${failed.message}` };
    }
    return { ok: true, registry, subject: `The spec "${sources.spec.name}"` };
  }
  if (request.specLink !== undefined) {
    return { ok: false, error: 'The linked Protobuf spec no longer exists. Re-link one on the Spec tab.' };
  }
  if (sources.reflectedFiles === undefined || sources.reflectedFiles.length === 0) {
    return {
      ok: false,
      error:
        'No service definition yet. Use server reflection on the Service definition tab, or link a Protobuf spec on the Spec tab.',
    };
  }
  const { registry, failures } = readProtoDefinition({ kind: 'descriptors', files: sources.reflectedFiles });
  const failed = failures[0];
  if (failed !== undefined) {
    return {
      ok: false,
      error: `The server's file ${failed.path} does not read: ${failed.message} Refresh it on the Service definition tab.`,
    };
  }
  return { ok: true, registry, subject: "The server's definition" };
}

function isReflectedFile(value: unknown): value is GrpcReflectedFile {
  if (typeof value !== 'object' || value === null) return false;
  const file = value as { name?: unknown; descriptorBase64?: unknown };
  return typeof file.name === 'string' && typeof file.descriptorBase64 === 'string';
}

/** The kept files a call's frame carries, or none where the frame holds no such list. */
export function grpcReflectedFilesOf(value: unknown): GrpcReflectedFile[] | undefined {
  return Array.isArray(value) && value.every(isReflectedFile) ? value : undefined;
}
