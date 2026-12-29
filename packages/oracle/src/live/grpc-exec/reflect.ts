/**
 * gRPC server reflection — host-neutral orchestration of one ASK: a
 * request asks its server which services it holds and how each is
 * defined. The request's other exchange beside a call (`execute.ts`),
 * prepared from the same setup (`call-setup.ts`): its address, its
 * settings, its metadata rows, its credential, its TLS and dial
 * policies, the device's hold. What an ask leaves out is what a call
 * alone has — a method, a spec, a message, and the hooks: an ask runs
 * no script.
 *
 * The exchange is one stream of the protocol's one method, over the
 * transport's `openStream`: the list first, then the file of each
 * listed service, every request written as soon as its name is known
 * and answered in order. A server may send a file's imports with it or
 * not, so an import no answer carried is asked by its name; a file is
 * kept once by name. A name the server refuses is an answer of its
 * own — the stream goes on and the definition says which.
 *
 * The current version is asked first. A server that does not hold it
 * answers unimplemented in the response head with no message; the
 * same exchange is then made by the older version, the credential
 * minted again for that path. Both unimplemented = a server with
 * reflection off. Once a server has said its last word — the status in
 * its head, or its trailers — the ask ends its own side of the stream.
 *
 * Wire policy stays here, the stream executor's law: frames unwrap
 * through the core reader, the answer's byte cap is counted off
 * `onData`, and the deadline is the request's own timeout, or this
 * module's where it sets none — an ask is a press that waits.
 *
 * Failure discipline: nothing throws. The answer carries the server's
 * definition, or a failure by kind with the server's own words (or a
 * call's sentence where the ask shares the call's cause); the setup's
 * attributions stamp it either way. The `sendId` registers a Stop hook
 * on the shared active-send registry, like a call's.
 */

import {
  createGrpcFrameReader,
  decodeGrpcReflectionResponse,
  encodeGrpcReflectionRequest,
  extractGrpcStatus,
  GRPC_REFLECTION_PATHS,
  type GrpcReflectionRequest,
  type GrpcReflectionResponse,
  readFileDescriptor,
} from '@openheaders/core/proto';
import type {
  ExecutedGrpcReflection,
  ExecutedProxyRoute,
  GrpcReflectedDefinition,
  GrpcReflectedFile,
  GrpcReflectionFailure,
  GrpcReflectionRefusedName,
  GrpcRequest,
} from '@openheaders/core/types';
import { encodeBase64Bytes } from '@openheaders/core/utils';
import { registerActiveSend } from '../request-exec/send-stream';
import { type GrpcCallSetupOptions, grpcDialTemplates, prepareGrpcCallSetup } from './call-setup';
import type {
  GrpcStreamWriter,
  GrpcTransport,
  GrpcTransportError,
  GrpcTransportHeader,
  GrpcTransportStreamRequest,
} from './transport';

/** The deadline of an ask whose request sets no timeout — a call has
 *  no ceiling by default, an ask is a press with no Stop beside it. */
export const GRPC_REFLECTION_DEADLINE_MS = 30_000;

/** The cap on what one exchange reads (framed wire bytes) — an ask's
 *  own: a server's whole definition is no call's reply. */
export const GRPC_REFLECTION_MAX_BYTES = 16 * 1024 * 1024;

/** The protocol's versions, the current one first — `GRPC_REFLECTION_PATHS`' order. */
const VERSIONS: readonly GrpcReflectedDefinition['version'][] = ['v1', 'v1alpha'];

const GRPC_UNIMPLEMENTED = 12;

export interface ReflectGrpcServerOptions extends GrpcCallSetupOptions {
  /** Host wire capability. */
  transport: GrpcTransport;
  /** Caller-minted id — registers the Stop hook on the shared
   *  active-send registry (`abortRequestSend`). */
  sendId?: string;
}

type ExchangeOutcome =
  | { kind: 'definition'; services: string[]; files: GrpcReflectedFile[]; refused: GrpcReflectionRefusedName[] }
  /** The server does not hold this version of the service. */
  | { kind: 'not-held' }
  | { kind: 'failure'; failure: GrpcReflectionFailure };

interface ExchangeResult {
  outcome: ExchangeOutcome;
  /** A response head arrived — the server read what the exchange carried. */
  reached: boolean;
  proxyRoute?: ExecutedProxyRoute;
}

/** The sentence a call gives a transport failure, in the answer's shape. */
function transportFailure(error: GrpcTransportError): GrpcReflectionFailure {
  return {
    kind: 'failed',
    message: error.message,
    ...(error.advice !== undefined ? { advice: error.advice } : {}),
    ...(error.canonicalStatus !== undefined ? { localStatus: error.canonicalStatus } : {}),
    ...(error.hint !== undefined ? { hint: error.hint } : {}),
  };
}

/** One exchange by one version of the protocol, to its end. */
function exchange(
  openStream: NonNullable<GrpcTransport['openStream']>,
  request: GrpcTransportStreamRequest,
  controller: AbortController,
  wasStopped: () => boolean,
): Promise<ExchangeResult> {
  return new Promise<ExchangeResult>((resolve) => {
    const reader = createGrpcFrameReader();
    /** The requests written and not yet answered — a server answers in order. */
    const pending: GrpcReflectionRequest[] = [];
    const files = new Map<string, GrpcReflectedFile>();
    /** The import names already asked for by name. */
    const askedByName = new Set<string>();
    const refused: GrpcReflectionRefusedName[] = [];
    let services: string[] | null = null;
    /** Why the exchange yields no definition, once known. */
    let failure: GrpcReflectionFailure | null = null;
    let abandoned = false;
    let reached = false;
    let headers: GrpcTransportHeader[] = [];
    let trailers: GrpcTransportHeader[] = [];
    let proxyRoute: ExecutedProxyRoute | undefined;
    let bytes = 0;
    let halfClosed = false;
    let writer: GrpcStreamWriter | undefined;

    const ask = (asked: GrpcReflectionRequest): void => {
      pending.push(asked);
      writer?.sendMessage(encodeGrpcReflectionRequest(asked));
    };
    /** Nothing more to ask — the server ends the stream with its status. */
    const done = (): void => {
      if (halfClosed) return;
      halfClosed = true;
      writer?.halfClose();
    };
    /** Read no further — the exchange is over whatever the server goes on to send. */
    const abandon = (why: GrpcReflectionFailure): void => {
      if (abandoned) return;
      abandoned = true;
      failure = why;
      controller.abort();
    };

    const takeFiles = (descriptors: readonly Uint8Array[]): void => {
      const imported: string[] = [];
      for (const descriptor of descriptors) {
        let name: string;
        try {
          const source = readFileDescriptor(descriptor);
          name = source.path;
          for (const entry of source.census.imports) imported.push(entry.path);
        } catch (err) {
          abandon({ kind: 'unreadable', message: err instanceof Error ? err.message : String(err) });
          return;
        }
        if (!files.has(name)) files.set(name, { name, descriptorBase64: encodeBase64Bytes(descriptor) });
      }
      // An import the answer did not carry is asked by its name, once.
      for (const name of imported) {
        if (files.has(name) || askedByName.has(name)) continue;
        askedByName.add(name);
        ask({ kind: 'file-by-filename', filename: name });
      }
    };

    const take = (data: Uint8Array): void => {
      const asked = pending.shift();
      if (asked === undefined) return;
      let answer: GrpcReflectionResponse;
      try {
        answer = decodeGrpcReflectionResponse(data);
      } catch (err) {
        abandon({ kind: 'unreadable', message: err instanceof Error ? err.message : String(err) });
        return;
      }
      if (asked.kind === 'list-services') {
        if (answer.kind === 'services') {
          services = [...answer.names];
          for (const symbol of new Set(answer.names)) ask({ kind: 'file-containing-symbol', symbol });
        } else if (answer.kind === 'error') {
          failure = { kind: 'refused', code: answer.code, message: answer.message };
        } else {
          failure = { kind: 'incomplete' };
        }
      } else if (answer.kind === 'files') {
        takeFiles(answer.descriptors);
      } else if (answer.kind === 'error') {
        refused.push({
          name: asked.kind === 'file-containing-symbol' ? asked.symbol : asked.filename,
          code: answer.code,
          message: answer.message,
        });
      } else {
        failure = { kind: 'incomplete' };
      }
      if (failure !== null || pending.length === 0) done();
    };

    const outcomeAt = (error: GrpcTransportError | undefined): ExchangeOutcome => {
      if (wasStopped()) return { kind: 'failure', failure: { kind: 'stopped' } };
      if (abandoned && failure !== null) return { kind: 'failure', failure };
      if (!reached) {
        return { kind: 'failure', failure: error !== undefined ? transportFailure(error) : { kind: 'incomplete' } };
      }
      const status = extractGrpcStatus(headers, trailers);
      // A server that does not hold the service answers so before any message.
      if (services === null && failure === null && status.code === GRPC_UNIMPLEMENTED) return { kind: 'not-held' };
      if (failure !== null) return { kind: 'failure', failure };
      if (services !== null && pending.length === 0) {
        // Every listed name refused is the server's refusal of the ask.
        if (services.length > 0 && files.size === 0 && refused.length > 0) {
          const { code, message } = refused[0];
          return { kind: 'failure', failure: { kind: 'refused', code, message } };
        }
        return { kind: 'definition', services, files: [...files.values()], refused };
      }
      // The connection died, or the deadline elapsed, with requests unanswered.
      if (error !== undefined) return { kind: 'failure', failure: transportFailure(error) };
      if (status.code !== null && status.code !== 0) {
        return {
          kind: 'failure',
          failure: {
            kind: 'refused',
            code: status.code,
            ...(status.message !== undefined ? { message: status.message } : {}),
          },
        };
      }
      return {
        kind: 'failure',
        failure: services === null && status.code === null ? { kind: 'refused', code: null } : { kind: 'incomplete' },
      };
    };

    let settled = false;
    const settle = (error?: GrpcTransportError): void => {
      if (settled) return;
      settled = true;
      resolve({ outcome: outcomeAt(error), reached, ...(proxyRoute !== undefined ? { proxyRoute } : {}) });
    };

    try {
      writer = openStream(
        request,
        {
          onHead: (status, incoming, route) => {
            reached = true;
            headers = incoming.map((h) => ({ key: h.key, value: h.value }));
            if (route !== undefined) proxyRoute = route;
            // A head that already carries the status (a trailers-only
            // reply), or one that is no gRPC reply at all, is the
            // server's last word. A stream stays open until both sides
            // end it: the ask ends its own, or it would wait out its
            // deadline on a server that sends no reset.
            if (status !== 200 || extractGrpcStatus(headers, []).code !== null) done();
          },
          onData: (chunk) => {
            if (abandoned) return;
            bytes += chunk.byteLength;
            if (bytes > GRPC_REFLECTION_MAX_BYTES) {
              abandon({ kind: 'too-large', capBytes: GRPC_REFLECTION_MAX_BYTES });
              return;
            }
            for (const frame of reader.push(chunk)) {
              if (abandoned) return;
              if (frame.flag !== 0) {
                abandon({ kind: 'unreadable', message: 'The answer is compressed, which the ask did not offer.' });
                return;
              }
              take(frame.data);
            }
          },
          onTrailers: (incoming) => {
            trailers = incoming.map((h) => ({ key: h.key, value: h.value }));
            // The server ended its side — nothing more can be answered.
            done();
          },
          onEnd: (error) => settle(error),
        },
        controller.signal,
      );
    } catch (err) {
      // A transport that threw has opened nothing — say what it said.
      settled = true;
      resolve({
        outcome: {
          kind: 'failure',
          failure: { kind: 'failed', message: err instanceof Error ? err.message : String(err) },
        },
        reached: false,
      });
      return;
    }
    if (!settled) ask({ kind: 'list-services' });
  });
}

/** An ask that never left — the sentence a call gives for the same
 *  cause (`errorGrpcSnapshot`'s twin). */
export function unaskedGrpcReflection(message: string, durationMs = 0): ExecutedGrpcReflection {
  return { definition: null, failure: { kind: 'failed', message }, durationMs };
}

export async function reflectGrpcServer(
  request: GrpcRequest,
  options: ReflectGrpcServerOptions,
): Promise<ExecutedGrpcReflection> {
  const startedAt = performance.now();
  const elapsed = (): number => Math.round(performance.now() - startedAt);
  const prepared = await prepareGrpcCallSetup(request, options, {
    templates: grpcDialTemplates(request),
    composeScriptChains: null,
  });
  if (!prepared.ok) return { ...unaskedGrpcReflection(prepared.error, elapsed()), ...prepared.attribution };
  const setup = prepared.setup;
  const without = (failure: GrpcReflectionFailure, proxyRoute?: ExecutedProxyRoute): ExecutedGrpcReflection => ({
    definition: null,
    failure,
    durationMs: elapsed(),
    ...(proxyRoute !== undefined ? { proxyRoute } : {}),
    ...setup.attribution(),
  });

  const target = setup.target();
  if ('error' in target) return without({ kind: 'failed', message: target.error });
  const openStream = options.transport.openStream?.bind(options.transport);
  if (openStream === undefined) {
    return without({ kind: 'failed', message: 'This host cannot open gRPC streams, and an ask of the server is one.' });
  }
  const usedCodeRefusal = await setup.usedCodesRefusal();
  if (usedCodeRefusal !== null) return without({ kind: 'failed', message: usedCodeRefusal });

  let stopped = false;
  let controller: AbortController | null = null;
  const unregister =
    options.sendId !== undefined
      ? registerActiveSend(options.sendId, () => {
          stopped = true;
          controller?.abort();
        })
      : null;
  let reached = false;
  try {
    for (const [index, path] of GRPC_REFLECTION_PATHS.entries()) {
      // A signature covers the path — the credential is made for each version asked.
      const minted = await setup.mintCredential(path, setup.metadata);
      if (!minted.ok) return without({ kind: 'failed', message: minted.error });
      if (stopped) return without({ kind: 'stopped' });
      controller = new AbortController();
      const result = await exchange(
        openStream,
        {
          authority: target.authority,
          ...setup.dial,
          path,
          metadata: minted.metadata,
          timeoutMs: setup.settings.timeoutMs ?? GRPC_REFLECTION_DEADLINE_MS,
        },
        controller,
        () => stopped,
      );
      reached ||= result.reached;
      const { outcome } = result;
      if (outcome.kind === 'not-held') continue;
      if (outcome.kind === 'failure') return without(outcome.failure, result.proxyRoute);
      return {
        definition: {
          version: VERSIONS[index],
          services: outcome.services,
          files: outcome.files,
          ...(outcome.refused.length > 0 ? { refused: outcome.refused } : {}),
        },
        failure: null,
        durationMs: elapsed(),
        ...(result.proxyRoute !== undefined ? { proxyRoute: result.proxyRoute } : {}),
        ...setup.attribution(),
      };
    }
    return without({ kind: 'unavailable' });
  } finally {
    unregister?.();
    // A response head means the server read the ask's codes.
    if (reached) setup.recordUsedCodes();
  }
}
