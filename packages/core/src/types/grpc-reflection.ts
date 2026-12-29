/**
 * gRPC server reflection answer — what a server said about its own
 * services when a GrpcRequest asked it, and what the ask went through
 * to get there. Own shape beside `ExecutedGrpcSnapshot`: an ask is no
 * call — it has no method, no message of the request's and no timeline.
 *
 * Capture law, the snapshot's: the files are handed on as the bytes the
 * server sent (`readFileDescriptor` in `@openheaders/core/proto` reads
 * one); a refusal carries its kind and the server's own words, never a
 * sentence composed here.
 */

import type { ExecutedGrpcSnapshot } from './grpc-execution';
import type { ExecutedProxyRoute, TrustCertificateErrorHint } from './request-execution';

/** One file of the server's definition — a serialized file descriptor,
 *  base64, under the name its importers write. */
export interface GrpcReflectedFile {
  name: string;
  descriptorBase64: string;
}

/** A name the server refused a file for — a listed service, or a file
 *  another file imports — with the status code and sentence it gave. */
export interface GrpcReflectionRefusedName {
  name: string;
  code: number;
  message: string;
}

export interface GrpcReflectedDefinition {
  /** The version of the reflection protocol that answered. */
  version: 'v1' | 'v1alpha';
  /** The services as the server lists them, in its order. */
  services: string[];
  /** Every file the server sent, once by name. */
  files: GrpcReflectedFile[];
  /** The names the server refused beside what it answered; absent when none. */
  refused?: GrpcReflectionRefusedName[];
}

export type GrpcReflectionFailure =
  /** The server holds no reflection service — both versions answered unimplemented. */
  | { kind: 'unavailable' }
  /** The server refused the ask — the status of the exchange, or its
   *  refusal of the list or of every listed name. `code: null` = it
   *  ended with no status. */
  | { kind: 'refused'; code: number | null; message?: string }
  /** The ask never reached an answer — the sentence a call gives for
   *  the same cause (an unreachable target, a refused credential, an
   *  elapsed deadline), with the call's own advice, canonical status
   *  and trust remedy. */
  | { kind: 'failed'; message: string; advice?: string; localStatus?: number; hint?: TrustCertificateErrorHint }
  /** An answer that does not read — `file` names the file when one could be told. */
  | { kind: 'unreadable'; message: string; file?: string }
  /** The server ended the exchange before it answered every request. */
  | { kind: 'incomplete' }
  /** The answer overran the cap and the read was aborted. */
  | { kind: 'too-large'; capBytes: number }
  /** The user stopped the ask. */
  | { kind: 'stopped' };

/** The stamps an ask shares with a call's snapshot — see {@link ExecutedGrpcSnapshot}. */
interface ExecutedGrpcReflectionStamps
  extends Pick<ExecutedGrpcSnapshot, 'auth' | 'inheritedSettings' | 'sentAsWritten' | 'heldBack' | 'executedOn'> {
  durationMs: number;
  /** The route of the exchange that answered — the snapshot's twin. */
  proxyRoute?: ExecutedProxyRoute;
}

/** One ask, settled: the server's definition, or why there is none. */
export type ExecutedGrpcReflection = ExecutedGrpcReflectionStamps &
  ({ definition: GrpcReflectedDefinition; failure: null } | { definition: null; failure: GrpcReflectionFailure });
