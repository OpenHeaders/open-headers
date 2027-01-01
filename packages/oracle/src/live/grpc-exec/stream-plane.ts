/**
 * Live plumbing for gRPC streaming calls — host-neutral, the
 * `send-stream.ts` sibling for the gRPC executor plane: the
 * flush-batched `grpcStreamEvent` emitter behind the message
 * timeline, and the active-stream registry behind the
 * `sendGrpcStreamMessage` / `endGrpcClientStream` riders (the Stop
 * hook itself stays on the shared HTTP active-send registry — one
 * abort plane for every interactive send).
 *
 * Frames are display-only hints: the resolving `executeGrpcRequest`
 * RPC's snapshot supersedes every frame. Unlike the HTTP emitter's
 * byte batching, the batch unit here is the MESSAGE — the timeline's
 * row — flushed on the same time window so the broadcast rate stays
 * bounded however chatty the server is; head and end frames emit
 * immediately (they are single and load-bearing).
 */

import type { GrpcStreamEventWire, GrpcStreamMessageWire } from '@openheaders/core/bridge';
import type { ExecutedGrpcScriptMark, ExecutedProxyRoute, LiveHeldBack } from '@openheaders/core/types';
import { createOwnedSends, type SendOwner } from '../owned-sends';

/** Flush the pending message batch on this cadence — the HTTP
 *  emitter's window; per-message `atMs` stamps keep arrival fidelity
 *  through the batching. */
const FLUSH_INTERVAL_MS = 100;
/** Eager-flush bound — a burst larger than this flushes immediately
 *  instead of pooling a huge batch in memory. */
const FLUSH_MAX_MESSAGES = 256;

// ── Stream-frame emitter ────────────────────────────────────────────

export interface GrpcStreamEmitter {
  /** Push the response head as soon as it arrives — one frame.
   *  `afterMessages` = messages already recorded in CALL order when the
   *  head arrived; it rides the wire event so consumers can interleave
   *  the head correctly even though pooled messages arrive after it.
   *  `proxyRoute` carries the transport's route decision so the live
   *  meta strip attributes honestly before the snapshot settles. */
  head(
    httpStatus: number,
    headers: ReadonlyArray<{ key: string; value: string }>,
    afterMessages: number,
    proxyRoute?: ExecutedProxyRoute,
  ): void;
  /** Push the dispatched request metadata — one immediate frame at
   *  call start, so the timeline's sent row expands to the truth
   *  while the call is open (the snapshot `requestMetadata`'s live
   *  twin). `held` is what a call this device holds back went without. */
  sent(
    metadata: ReadonlyArray<{ key: string; value: string }>,
    secretMetadataKeys?: readonly string[],
    held?: LiveHeldBack,
  ): void;
  /** Enqueue one direction-tagged message; flushes by the time window. */
  message(message: GrpcStreamMessageWire): void;
  /** Push one script mark — immediate, like the head: the pooled
   *  messages before it flush first so the mark's `atIndex` never
   *  outruns the frames it counts. */
  script(mark: ExecutedGrpcScriptMark): void;
  /** Settle the emitter (any end path): flush pending messages, then
   *  emit the final `end` frame. */
  end(): void;
}

export function createGrpcStreamEmitter(sendId: string, emit: (event: GrpcStreamEventWire) => void): GrpcStreamEmitter {
  let seq = 0;
  let settled = false;
  let pending: GrpcStreamMessageWire[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const flush = (): void => {
    clearTimer();
    if (pending.length === 0) return;
    const items = pending;
    pending = [];
    emit({ sendId, seq: seq++, kind: 'messages', items });
  };

  return {
    head(httpStatus, headers, afterMessages, proxyRoute) {
      if (settled) return;
      // Head emits immediately, so the emit instant IS the observed
      // head-arrival instant — the message frames' atMs law.
      emit({
        sendId,
        seq: seq++,
        kind: 'head',
        httpStatus,
        headers: headers.map((h) => ({ ...h })),
        afterMessages,
        ...(proxyRoute !== undefined ? { proxyRoute } : {}),
        atMs: Date.now(),
      });
    },
    sent(metadata, secretMetadataKeys, held) {
      if (settled) return;
      emit({
        sendId,
        seq: seq++,
        kind: 'sent',
        metadata: metadata.map((m) => ({ ...m })),
        ...(secretMetadataKeys !== undefined && secretMetadataKeys.length > 0
          ? { secretMetadataKeys: [...secretMetadataKeys] }
          : {}),
        ...(held !== undefined ? { held } : {}),
      });
    },
    message(message) {
      if (settled) return;
      pending.push(message);
      if (pending.length >= FLUSH_MAX_MESSAGES) {
        flush();
        return;
      }
      if (timer === null) timer = setTimeout(flush, FLUSH_INTERVAL_MS);
    },
    script(mark) {
      if (settled) return;
      flush();
      emit({ sendId, seq: seq++, kind: 'script', mark, atMs: Date.now() });
    },
    end() {
      if (settled) return;
      flush();
      settled = true;
      // End emits immediately on every settle path — its instant is
      // the observed end of the call.
      emit({ sendId, seq: seq++, kind: 'end', atMs: Date.now() });
    },
  };
}

// ── Active-stream registry (upstream riders) ────────────────────────

/** The executor's handle for one open client/bidi stream — what the
 *  `sendGrpcStreamMessage` / `endGrpcClientStream` RPCs reach. */
export interface ActiveGrpcStreamHandle {
  /** Encode `messageText` against the call's input type and write it
   *  upstream. An encode failure reports on the RPC alone — the
   *  stream stays open. */
  send(messageText: string): { success: boolean; error?: string };
  /** Half-close the client side ("End Streaming"). */
  end(): void;
}

const activeStreams = createOwnedSends<ActiveGrpcStreamHandle>();

/** Register an open stream's upstream handle under its send id, as its
 *  owner's (`owned-sends.ts`). Returns the unregister disposer — the
 *  executor calls it on settle. */
export function registerActiveGrpcStream(
  sendId: string,
  handle: ActiveGrpcStreamHandle,
  owner?: SendOwner,
): () => void {
  return activeStreams.register(sendId, owner, handle);
}

/** Write one upstream message into `owner`'s stream. The no-stream
 *  answer = they have none by that id (settled, unknown id, another
 *  person's, or a server-stream call, which never registers a handle). */
export function sendActiveGrpcStreamMessage(
  sendId: string,
  messageText: string,
  owner?: SendOwner,
): { success: boolean; error?: string } {
  const handle = activeStreams.get(sendId, owner);
  if (!handle) return { success: false, error: 'No open gRPC stream with this id.' };
  return handle.send(messageText);
}

/** Half-close the client side of `owner`'s open stream. False = they
 *  have no such stream. */
export function endActiveGrpcClientStream(sendId: string, owner?: SendOwner): boolean {
  const handle = activeStreams.get(sendId, owner);
  if (!handle) return false;
  handle.end();
  return true;
}
