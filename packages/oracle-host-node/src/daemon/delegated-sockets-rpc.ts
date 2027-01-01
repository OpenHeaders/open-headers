/**
 * Peer-facing DELEGATED socket plane — the session kinds' half of the
 * Execution Place plan's second channel family (`delegated-requests-
 * rpc.ts` is the request half). A context keeps its session's executor
 * — the handshake resolved there, the scripts run there, the timeline
 * and the snapshot built there — and asks this host only for the
 * SOCKET: a WebSocket opened with the resolved handshake, an MQTT
 * byte stream opened with the resolved dial (the mqtt(s):// case no
 * browser page can dial itself), or a gRPC streaming call opened with
 * the resolved dial (the HTTP/2 session with trailers no browser
 * page can open — every message on it encoded by the context against
 * the spec IT holds). This host opens the seam's socket on its own
 * transport, fans the raw events to the opener's peers under the
 * same-user law, and writes what the riders carry. Nothing here
 * reads the workspace: the OPEN frame's `workspaceId` is the gate's
 * subject alone.
 *
 * Gating (the ratified S2 decision — the context family's gate, no
 * new capability): the two-tier egress opt-in, the frame's workspace
 * (required), `request:run` as the peer's user, audited under
 * `workspace.write` (`peer-act-gate.ts`); then the structural check of
 * the resolved request. The riders and the abort
 * are authorized by the caller-minted socket id AND its owner — a
 * socket answers only the user that opened it. A socket whose user
 * has no peer left on this host is torn down (its events would go
 * nowhere). A socket is held under the act it was opened with
 * (`held-under-act.ts`): the act taken back, it is aborted and its end
 * says the refusal.
 */

import {
  DELEGATE_GRPC_HALF_CLOSE_CHANNEL,
  DELEGATE_GRPC_OPEN_CHANNEL,
  DELEGATE_GRPC_SEND_CHANNEL,
  DELEGATE_MQTT_END_CHANNEL,
  DELEGATE_MQTT_OPEN_CHANNEL,
  DELEGATE_MQTT_WRITE_CHANNEL,
  DELEGATE_SOCKET_ABORT_CHANNEL,
  DELEGATE_WS_CLOSE_CHANNEL,
  DELEGATE_WS_OPEN_CHANNEL,
  DELEGATE_WS_SEND_CHANNEL,
  DELEGATED_SEND_WORKSPACE_REQUIRED_MESSAGE,
  DELEGATED_SOCKET_EVENT_FRAME,
  DELEGATED_SOCKET_RIDER_CHANNELS,
  type DelegatedSocketEndError,
  type DelegatedSocketEvent,
  type DelegatedSocketOpenResult,
} from '@openheaders/core/protocol';
import { decodeBase64Bytes } from '@openheaders/core/utils';
import {
  parseDelegatedMqttOpenFrame,
  parseDelegatedSocketRider,
  parseDelegatedWsOpenFrame,
} from '@openheaders/oracle/live/delegated-socket/wire';
import { parseDelegatedGrpcOpenFrame } from '@openheaders/oracle/live/grpc-exec/delegated-wire';
import type { GrpcStreamWriter, GrpcTransport, GrpcTransportError } from '@openheaders/oracle/live/grpc-exec/transport';
import type { MqttByteTransport, MqttStreamWriter } from '@openheaders/oracle/live/mqtt-exec/transport';
import { toBase64 } from '@openheaders/oracle/live/request-exec/body-decode';
import type { WsSessionWriter, WsTransport } from '@openheaders/oracle/live/ws-exec/transport';
import type { OracleWsServer, WsPeerRpcContext, WsPeerRpcHooks } from '../host-runtime/ws-server';
import { createNodeGrpcTransport } from '../live/node-grpc-transport';
import { createNodeMqttTransport } from '../live/node-mqtt-transport';
import { createNodeWsTransport } from '../live/node-ws-transport';
import { daemonExecutedOn } from './executed-on';
import { createHeldUnderAct, type GrantedAct, type HeldUnderAct } from './held-under-act';
import { RUNS_A_REQUEST } from './peer-act-gate';
import { defaultPeerExecuteOptIn, type PeerExecuteOptIn } from './peer-execute-opt-in';
import { getWsPeerServer } from './ws-peer-slot';

export interface DelegatedSocketsRpcOptions {
  /** Injectable for tests; default the node transports. */
  wsTransport?: WsTransport;
  mqttTransport?: MqttByteTransport;
  grpcTransport?: GrpcTransport;
  /** The egress opt-in gate — the spine composes one per host posture;
   *  absent (test rigs) the desktop's remote-off default. */
  peerExecute?: PeerExecuteOptIn;
  /** What this host holds open under an act — the spine's one; absent
   *  (test rigs) one of this plane's own. */
  heldUnderAct?: HeldUnderAct;
}

type OpenSocket =
  | { kind: 'ws'; userId: string; writer: WsSessionWriter; abort: () => void }
  | { kind: 'mqtt'; userId: string; writer: MqttStreamWriter; abort: () => void }
  | { kind: 'grpc'; userId: string; writer: GrpcStreamWriter; abort: () => void };

/** One delegated socket's events fan to the opener's peers alone. */
function socketEventSink(userId: string): (event: DelegatedSocketEvent) => void {
  return (event) => {
    getWsPeerServer()?.broadcastFrame(
      { type: DELEGATED_SOCKET_EVENT_FRAME, payload: event },
      { filterPeer: (peer) => peer.userId === userId },
    );
  };
}

/** The seam's classified end onto the wire's plain error. */
function endErrorOf(error: {
  message: string;
  hint?: DelegatedSocketEndError['hint'];
  advice?: string;
}): DelegatedSocketEndError {
  return {
    message: error.message,
    ...(error.advice !== undefined ? { advice: error.advice } : {}),
    ...(error.hint !== undefined ? { hint: error.hint } : {}),
  };
}

export function createDelegatedSocketsRpc(options: DelegatedSocketsRpcOptions = {}): WsPeerRpcHooks {
  const wsTransport = options.wsTransport ?? createNodeWsTransport();
  const mqttTransport = options.mqttTransport ?? createNodeMqttTransport();
  const grpcTransport = options.grpcTransport ?? createNodeGrpcTransport();
  const peerExecute = options.peerExecute ?? defaultPeerExecuteOptIn();
  const heldUnderAct = options.heldUnderAct ?? createHeldUnderAct();
  const sockets = new Map<string, OpenSocket>();
  // A user's sockets die with their last peer — subscribed once per
  // server instance (a bind swap mints a new server).
  const sweeping = new WeakSet<OracleWsServer>();

  function ensureSweep(): void {
    const server = getWsPeerServer();
    if (server === null || server === undefined || sweeping.has(server)) return;
    sweeping.add(server);
    server.subscribePeerChange((event) => {
      if (event.kind !== 'disconnect' || event.peer.userId === null) return;
      const { userId } = event.peer;
      if (server.listConnectedPeers().some((peer) => peer.userId === userId)) return;
      for (const [socketId, socket] of sockets) {
        if (socket.userId !== userId) continue;
        sockets.delete(socketId);
        socket.abort();
      }
    });
  }

  async function gate(message: Record<string, unknown>, peer: WsPeerRpcContext): Promise<GrantedAct> {
    await peerExecute.assert(peer);
    const workspaceId =
      typeof message.workspaceId === 'string' && message.workspaceId !== '' ? message.workspaceId : null;
    if (workspaceId === null) throw new Error(DELEGATED_SEND_WORKSPACE_REQUIRED_MESSAGE);
    return heldUnderAct.ask(peer, RUNS_A_REQUEST, workspaceId);
  }

  /** Hold a socket under its act. Taken back, the socket is gone at
   *  once and aborted, and its end says the refusal whatever the seam's
   *  own end carries. */
  function holdSocket(
    granted: GrantedAct,
    socketId: string,
    controller: AbortController,
  ): { release: () => void; refusal: () => DelegatedSocketEndError | undefined } {
    let refusal: DelegatedSocketEndError | undefined;
    const release = granted.hold((message) => {
      refusal = { message };
      sockets.delete(socketId);
      controller.abort();
    });
    return { release, refusal: () => refusal };
  }

  function openWs(
    message: Record<string, unknown>,
    peer: WsPeerRpcContext,
    granted: GrantedAct,
  ): DelegatedSocketOpenResult {
    const executedOn = daemonExecutedOn();
    const parsed = parseDelegatedWsOpenFrame(message);
    if (!parsed.ok) return { success: false, error: parsed.error, executedOn };
    const { socketId, request } = parsed.frame;
    if (sockets.has(socketId))
      return { success: false, error: `A delegated socket ${socketId} is already open.`, executedOn };
    ensureSweep();
    const emit = socketEventSink(peer.userId);
    const controller = new AbortController();
    const act = holdSocket(granted, socketId, controller);
    let seq = 0;
    const writer = wsTransport.connect(
      request,
      {
        onOpen: (protocol, extensions, proxyRoute) =>
          emit({ socketId, seq: seq++, kind: 'open', protocol, extensions, ...(proxyRoute ? { proxyRoute } : {}) }),
        onMessage: (message) =>
          emit({ socketId, seq: seq++, kind: 'message', dataBase64: toBase64(message.data), binary: message.binary }),
        onClose: (close) => emit({ socketId, seq: seq++, kind: 'close', ...close }),
        onEnd: (error) => {
          sockets.delete(socketId);
          act.release();
          const ended = act.refusal() ?? (error !== undefined ? endErrorOf(error) : undefined);
          emit({ socketId, seq: seq++, kind: 'end', ...(ended !== undefined ? { error: ended } : {}) });
        },
      },
      controller.signal,
    );
    sockets.set(socketId, { kind: 'ws', userId: peer.userId, writer, abort: () => controller.abort() });
    return { success: true, executedOn };
  }

  function openMqtt(
    message: Record<string, unknown>,
    peer: WsPeerRpcContext,
    granted: GrantedAct,
  ): DelegatedSocketOpenResult {
    const executedOn = daemonExecutedOn();
    const parsed = parseDelegatedMqttOpenFrame(message);
    if (!parsed.ok) return { success: false, error: parsed.error, executedOn };
    const { socketId, request } = parsed.frame;
    if (sockets.has(socketId))
      return { success: false, error: `A delegated socket ${socketId} is already open.`, executedOn };
    ensureSweep();
    const emit = socketEventSink(peer.userId);
    const controller = new AbortController();
    const act = holdSocket(granted, socketId, controller);
    let seq = 0;
    const writer = mqttTransport.connect(
      request,
      {
        onConnect: (proxyRoute) =>
          emit({ socketId, seq: seq++, kind: 'connect', ...(proxyRoute ? { proxyRoute } : {}) }),
        onData: (chunk) => emit({ socketId, seq: seq++, kind: 'data', dataBase64: toBase64(chunk) }),
        onEnd: (error) => {
          sockets.delete(socketId);
          act.release();
          const ended = act.refusal() ?? (error !== undefined ? endErrorOf(error) : undefined);
          emit({ socketId, seq: seq++, kind: 'end', ...(ended !== undefined ? { error: ended } : {}) });
        },
      },
      controller.signal,
    );
    sockets.set(socketId, { kind: 'mqtt', userId: peer.userId, writer, abort: () => controller.abort() });
    return { success: true, executedOn };
  }

  /** A gRPC streaming call: the head, the raw framed body chunks and
   *  the trailers fan as they arrive (unwrapping is the context's
   *  core-proto pass); a pre-head failure ends with the canonical
   *  status the transport assigned it beside the trust remedy. */
  function openGrpc(
    message: Record<string, unknown>,
    peer: WsPeerRpcContext,
    granted: GrantedAct,
  ): DelegatedSocketOpenResult {
    const executedOn = daemonExecutedOn();
    const parsed = parseDelegatedGrpcOpenFrame(message);
    if (!parsed.ok) return { success: false, error: parsed.error, executedOn };
    const openStream = grpcTransport.openStream;
    if (openStream === undefined) {
      return { success: false, error: 'This place cannot open gRPC streams.', executedOn };
    }
    const { socketId, request } = parsed.frame;
    if (sockets.has(socketId))
      return { success: false, error: `A delegated socket ${socketId} is already open.`, executedOn };
    ensureSweep();
    const emit = socketEventSink(peer.userId);
    const controller = new AbortController();
    const act = holdSocket(granted, socketId, controller);
    let seq = 0;
    const onEnd = (error?: GrpcTransportError): void => {
      sockets.delete(socketId);
      act.release();
      // A refusal is this host's, not the target's: it carries no status.
      const ended =
        act.refusal() ??
        (error !== undefined
          ? {
              ...endErrorOf(error),
              ...(error.canonicalStatus !== undefined ? { canonicalStatus: error.canonicalStatus } : {}),
            }
          : undefined);
      emit({ socketId, seq: seq++, kind: 'end', ...(ended !== undefined ? { error: ended } : {}) });
    };
    let writer: GrpcStreamWriter;
    try {
      writer = openStream.call(
        grpcTransport,
        request,
        {
          onHead: (httpStatus, headers, proxyRoute) =>
            emit({
              socketId,
              seq: seq++,
              kind: 'head',
              httpStatus,
              headers: headers.map((h) => ({ key: h.key, value: h.value })),
              ...(proxyRoute ? { proxyRoute } : {}),
            }),
          onData: (chunk) => emit({ socketId, seq: seq++, kind: 'data', dataBase64: toBase64(chunk) }),
          onTrailers: (trailers) =>
            emit({
              socketId,
              seq: seq++,
              kind: 'trailers',
              trailers: trailers.map((h) => ({ key: h.key, value: h.value })),
            }),
          onEnd,
        },
        controller.signal,
      );
    } catch (err) {
      // A transport that refuses synchronously (a malformed target)
      // never registered a socket — the refusal is the open's answer.
      act.release();
      return { success: false, error: err instanceof Error ? err.message : String(err), executedOn };
    }
    sockets.set(socketId, { kind: 'grpc', userId: peer.userId, writer, abort: () => controller.abort() });
    return { success: true, executedOn };
  }

  function ride(message: Record<string, unknown>, peer: WsPeerRpcContext): { success: boolean; error?: string } {
    const parsed = parseDelegatedSocketRider(message);
    if (!parsed.ok) return { success: false, error: parsed.error };
    const rider = parsed.frame;
    const socket = sockets.get(rider.socketId);
    // An unknown id and another user's socket read the same — nothing
    // to write into; the response names neither.
    if (socket === undefined || socket.userId !== peer.userId) return { success: false, error: 'No such socket' };
    switch (rider.type) {
      case DELEGATE_SOCKET_ABORT_CHANNEL:
        socket.abort();
        return { success: true };
      case DELEGATE_WS_SEND_CHANNEL: {
        if (socket.kind !== 'ws') return { success: false, error: 'Not a WebSocket' };
        if ('text' in rider) {
          socket.writer.send(rider.text);
          return { success: true };
        }
        const bytes = decodeBase64Bytes(rider.binaryBase64);
        if (bytes === null) return { success: false, error: 'Binary payload is not base64' };
        if (socket.writer.sendBinary === undefined) return { success: false, error: 'Binary frames are not supported' };
        socket.writer.sendBinary(bytes);
        return { success: true };
      }
      case DELEGATE_WS_CLOSE_CHANNEL:
        if (socket.kind !== 'ws') return { success: false, error: 'Not a WebSocket' };
        socket.writer.close(rider.code, rider.reason);
        return { success: true };
      case DELEGATE_MQTT_WRITE_CHANNEL: {
        if (socket.kind !== 'mqtt') return { success: false, error: 'Not an MQTT stream' };
        const bytes = decodeBase64Bytes(rider.bytesBase64);
        if (bytes === null) return { success: false, error: 'Payload is not base64' };
        socket.writer.write(bytes);
        return { success: true };
      }
      case DELEGATE_MQTT_END_CHANNEL:
        if (socket.kind !== 'mqtt') return { success: false, error: 'Not an MQTT stream' };
        socket.writer.end();
        return { success: true };
      case DELEGATE_GRPC_SEND_CHANNEL: {
        if (socket.kind !== 'grpc') return { success: false, error: 'Not a gRPC stream' };
        const bytes = decodeBase64Bytes(rider.messageBase64);
        if (bytes === null) return { success: false, error: 'Message is not base64' };
        socket.writer.sendMessage(new Uint8Array(bytes));
        return { success: true };
      }
      case DELEGATE_GRPC_HALF_CLOSE_CHANNEL:
        if (socket.kind !== 'grpc') return { success: false, error: 'Not a gRPC stream' };
        socket.writer.halfClose();
        return { success: true };
    }
  }

  return {
    owns(type: string): boolean {
      return (
        type === DELEGATE_WS_OPEN_CHANNEL ||
        type === DELEGATE_MQTT_OPEN_CHANNEL ||
        type === DELEGATE_GRPC_OPEN_CHANNEL ||
        (DELEGATED_SOCKET_RIDER_CHANNELS as readonly string[]).includes(type)
      );
    },
    async dispatch(message: Record<string, unknown>, peer: WsPeerRpcContext): Promise<unknown> {
      const type = message.type;
      if (type === DELEGATE_WS_OPEN_CHANNEL) return openWs(message, peer, await gate(message, peer));
      if (type === DELEGATE_MQTT_OPEN_CHANNEL) return openMqtt(message, peer, await gate(message, peer));
      if (type === DELEGATE_GRPC_OPEN_CHANNEL) return openGrpc(message, peer, await gate(message, peer));
      // The riders ride ahead of the capability tier — the socket id
      // and its owner are the authorization (the Stop precedent); no
      // capability decision is made, so no audit row.
      return ride(message, peer);
    },
  };
}
