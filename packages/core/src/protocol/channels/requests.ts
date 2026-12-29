/**
 * API-request bridge RPCs — request CRUD, the collection / folder
 * management that organizes them, and request execution. All scoped to
 * the active workspace.
 */

import type { WireSnippetRequest } from '../../snippet';
import type {
  Collection,
  CollectionTree,
  ExecutedGrpcReflection,
  ExecutedGrpcScriptMark,
  ExecutedGrpcSnapshot,
  ExecutedMqttScriptMark,
  ExecutedMqttSnapshot,
  ExecutedProxyRoute,
  ExecutedRequestSnapshot,
  ExecutedWsLifecycle,
  ExecutedWsSnapshot,
  GraphqlRequest,
  GrpcReflectedFile,
  GrpcRequest,
  LiveHeldBack,
  MqttMessageProperties,
  MqttPayloadFormat,
  MqttRequest,
  MqttRequestQos,
  MqttRetainHandling,
  MqttUserPropertyRow,
  Request,
  RequestSeed,
  SentAsWrittenReference,
  WebSocketRequest,
} from '../../types';
import type { FolderDescriptor } from './common';

/**
 * One cookie in a node runtime's per-workspace cookie jar, as the jar
 * inspection surface may see it. Deliberately value-free: cookie VALUES
 * are session credentials and never leave the transport — the summary
 * carries only the matching metadata a user needs to recognize an entry.
 */
export interface CookieJarEntryWire {
  name: string;
  /** Lowercase match domain, no leading dot. */
  domain: string;
  /** True when the cookie had no Domain attribute — exact-host match only. */
  hostOnly: boolean;
  path: string;
  /** Attached over https: only. */
  secure: boolean;
  /** Epoch ms; absent = session cookie (lives as long as the jar). */
  expiresAt?: number;
}

/**
 * Response head of an in-flight interactive send, pushed on the
 * `requestStreamEvent` broadcast as soon as the executing host sees it —
 * status and headers render before the body finishes (or ever ends).
 */
/** A delegated send's target — the place's backend record, by id. */
export interface ExecutionPlaceTarget {
  backendId: string;
}

export interface RequestStreamHeadWire {
  status: number;
  statusText: string;
  url: string;
  headers: Array<{ key: string; value: string }>;
}

/**
 * One live frame of an in-flight interactive send. Display-only hints:
 * the resolving `executeRequest` RPC's snapshot is the source of truth
 * and supersedes every frame, so a dropped frame is harmless. `seq` is
 * per-send monotonic so consumers can drop stale/duplicate deliveries.
 * Chunk frames are flush-batched by the executing host (time/byte
 * window), never per network chunk.
 */
export type RequestStreamEventWire =
  | { sendId: string; seq: number; kind: 'head'; head: RequestStreamHeadWire }
  | {
      sendId: string;
      seq: number;
      kind: 'chunk';
      /** Batched body bytes, base64 (JSON-safe on every bridge transport). */
      chunkBase64: string;
      /** Total body bytes read so far — drives the live byte counter. */
      totalBytes: number;
    }
  | { sendId: string; seq: number; kind: 'done' };

/**
 * One live message of an in-flight gRPC stream, direction-tagged: the
 * message timeline's row unit. `atMs` is the executing host's arrival
 * (↓) / write (↑) wall-clock — SESSION-ONLY display data riding the
 * wire event, never persisted (the SSE timestamps law).
 */
export interface GrpcStreamMessageWire {
  direction: 'up' | 'down';
  /** The message payload, encoded and UNFRAMED, base64. */
  dataBase64: string;
  /** The frame's compression flag as received (↓); always false for ↑
   *  (v1 never compresses). Flag honesty — never a rewrite. */
  compressed: boolean;
  /** The ↑ frame's message named a secret-manager entry — the
   *  timeline shows a placeholder (the snapshot frame's stamp). */
  secret?: true;
  /** Epoch ms on the executing host. */
  atMs: number;
}

/**
 * One live frame of an in-flight gRPC streaming call — the
 * `grpcStreamEvent` broadcast's payload, a SIBLING of
 * `RequestStreamEventWire` (per-message, direction-tagged semantics
 * the HTTP chunk shape cannot carry; the HTTP contract stays
 * untouched). Same discipline: display-only hints superseded by the
 * resolving `executeGrpcRequest` snapshot, `seq` per-send monotonic,
 * message frames flush-batched by the executing host.
 */
export type GrpcStreamEventWire =
  | {
      sendId: string;
      seq: number;
      kind: 'head';
      httpStatus: number;
      headers: Array<{ key: string; value: string }>;
      /** How many messages preceded the head in CALL order, stamped by
       *  the executor — the timeline's interleave position. Message
       *  batching means the head event can outrun pooled ↑ frames on
       *  the wire; this count is the order truth. */
      afterMessages: number;
      /** The call's effective proxy route as the transport decided it —
       *  attribution from the record's live twin, so the streaming meta
       *  strip is honest BEFORE the snapshot settles. Absent = direct. */
      proxyRoute?: ExecutedProxyRoute;
      /** The executing host's head-arrival wall-clock — the message
       *  frames' `atMs` law extended to the lifecycle frames (SESSION-
       *  ONLY display data, never persisted). Optional for wire
       *  tolerance toward hosts that predate the stamp. */
      atMs?: number;
    }
  | {
      sendId: string;
      seq: number;
      kind: 'sent';
      /** The metadata pairs the call actually carried — user rows
       *  template-resolved plus the auth-composed pair, emitted at
       *  dispatch (the snapshot `requestMetadata`'s live twin) so the
       *  timeline's sent row expands to the truth WHILE the call is
       *  open. Session-only display data, never persisted. */
      metadata: Array<{ key: string; value: string }>;
      /** The keys among `metadata` whose values came from a secret
       *  manager — the sent row masks them (the snapshot's stamp). */
      secretMetadataKeys?: string[];
      /** What the call went without because this device holds it back
       *  — the streaming strip says it WHILE the call is open. Present
       *  on a held call alone; absent from hosts that predate it. */
      held?: LiveHeldBack;
    }
  | { sendId: string; seq: number; kind: 'messages'; items: GrpcStreamMessageWire[] }
  /** One script hook ran — the executor's mark (`atIndex` counts the
   *  captured frames at that instant) plus the executing host's
   *  wall-clock; emits immediately like `head`. */
  | { sendId: string; seq: number; kind: 'script'; mark: ExecutedGrpcScriptMark; atMs: number }
  | {
      sendId: string;
      seq: number;
      kind: 'end';
      /** The executing host's call-settled wall-clock — when the call
       *  ended on the host, on EVERY settle path (completion, failure,
       *  stop). Same session-only law as the message stamps. */
      atMs?: number;
    };

/**
 * One live message of an open WebSocket session, direction-tagged: the
 * message timeline's row unit. Payload base64 whether the frame was
 * text or binary (`binary` records the wire frame type — a text view
 * is a decode, never a guess). `atMs` is the executing host's arrival
 * (↓) / write (↑) wall-clock — SESSION-ONLY display data riding the
 * wire event, never persisted (the SSE timestamps law).
 */
export interface WsStreamMessageWire {
  direction: 'up' | 'down';
  dataBase64: string;
  binary: boolean;
  /** The ↑ message's template named a secret-manager entry — the
   *  timeline shows a placeholder (the snapshot message's stamp). */
  secret?: true;
  /** The ↑ message carried these references as written (the snapshot
   *  message's stamp). */
  sentAsWritten?: SentAsWrittenReference[];
  /** Epoch ms on the executing host. */
  atMs: number;
}

/**
 * One live frame of an open WebSocket session — the `wsStreamEvent`
 * broadcast's payload, the `grpcStreamEvent` sibling for the
 * WebSocketRequest executor plane (own channel; neither the HTTP nor
 * the gRPC contract changes). Same discipline: display-only hints
 * superseded by the resolving `executeWebSocketRequest` snapshot,
 * `seq` per-send monotonic, message frames flush-batched by the
 * executing host; `open` and `end` emit immediately (single and
 * load-bearing). Unlike gRPC there is no interleave count on `open` —
 * a WebSocket client cannot write before the handshake settles, so no
 * message can precede it in call order.
 */
/**
 * Socket.IO rider addendum on `sendWsMessage` — present only for a
 * socketio-flavor session. `eventName` is the compose editor's event
 * (templates resolved per send); `expectAck` opts this send into ack
 * correlation (the executor mints the id).
 */
export interface WsSendSocketIoWire {
  eventName: string;
  expectAck: boolean;
}

/**
 * Binary rider addendum on `sendWsMessage` — present when the compose
 * is a `binary` frame: `messageText` is then the base64 / hex spelling
 * of the bytes (templates resolved first), the executor decodes and
 * writes ONE binary frame. Never combined with `socketio` (event
 * frames are text by contract).
 */
export interface WsSendBinaryWire {
  encoding: 'base64' | 'hex';
}

/** One handshake request header the executor handed the transport —
 *  a user row, the session credential, or the subprotocol offer. */
export interface WsHandshakeHeaderWire {
  key: string;
  value: string;
}

export type WsStreamEventWire =
  | {
      sendId: string;
      seq: number;
      kind: 'open';
      /** The subprotocol the server selected; empty when none. */
      protocol: string;
      /** Negotiated extensions; empty when none. */
      extensions: string;
      /** The URL the session dialed, templates resolved — the timeline's
       *  "Connected to …" title. Optional for wire tolerance toward
       *  hosts that predate the stamp. */
      url?: string;
      /** The handshake request headers the executor composed (user rows,
       *  the bearer credential, the subprotocol offer) — the platform
       *  socket adds its own on top. Same tolerance. */
      requestHeaders?: WsHandshakeHeaderWire[];
      /** The keys among `requestHeaders` whose values came from a
       *  secret manager — the Connected row masks them. */
      secretHeaderKeys?: string[];
      /** The session's effective proxy route as the transport decided
       *  it — attribution from the record's live twin, so the session
       *  strip is honest WHILE the session is open. Absent = direct. */
      proxyRoute?: ExecutedProxyRoute;
      /** What the session went without because this device holds it
       *  back — the session strip says it WHILE the session is open.
       *  Present on a held session alone; absent from hosts that
       *  predate it. */
      held?: LiveHeldBack;
      /** The executing host's handshake-settled wall-clock — the item
       *  frames' `atMs` law extended to the lifecycle frames (SESSION-
       *  ONLY display data, never persisted). Optional for wire
       *  tolerance toward hosts that predate the stamp. */
      atMs?: number;
    }
  | { sendId: string; seq: number; kind: 'messages'; items: WsStreamMessageWire[] }
  /** One reconnect-cycle fact — the executor's `lifecycle` entry
   *  (`atIndex` counts the captured messages at that instant) plus the
   *  executing host's wall-clock; emits immediately like `open`. */
  | { sendId: string; seq: number; kind: 'lifecycle'; item: ExecutedWsLifecycle; atMs: number }
  | {
      sendId: string;
      seq: number;
      kind: 'end';
      /** The executing host's session-end wall-clock — when the socket
       *  teardown was observed, on EVERY settle path (close, failure,
       *  abort). Same session-only law as the item stamps. */
      atMs?: number;
    };

/**
 * One live item of an open MQTT session — the timeline's row unit, a
 * UNION because the MQTT timeline interleaves subscription lifecycle
 * facts with the PUBLISH messages at their true chronological
 * positions (SUBACK grants arrive mid-session on live Subscribe
 * toggles). Payloads ride base64 (the wire carries bytes); `atMs` is
 * the executing host's arrival (↓) / write (↑) wall-clock —
 * SESSION-ONLY display data riding the wire event, never persisted
 * (the SSE timestamps law). The snapshot's `events` array carries the
 * same items minus `atMs`, so materialized times join positionally.
 */
export type MqttStreamItemWire =
  | {
      kind: 'message';
      direction: 'up' | 'down';
      topic: string;
      payloadBase64: string;
      qos: 0 | 1 | 2;
      retain: boolean;
      dup: boolean;
      /** The ↑ PUBLISH's template named a secret-manager entry — the
       *  timeline shows a placeholder (the snapshot event's stamp). */
      secret?: true;
      /** The ↑ PUBLISH carried these references as written (the
       *  snapshot event's stamp). */
      sentAsWritten?: SentAsWrittenReference[];
      atMs: number;
    }
  | { kind: 'subscribed'; grants: Array<{ topicFilter: string; reasonCode: number }>; atMs: number }
  | { kind: 'unsubscribed'; topicFilters: string[]; atMs: number }
  /** An open connection dropped and auto-reconnect took over — how it
   *  ended (broker DISCONNECT reason verbatim, or the severed null). */
  | { kind: 'lost'; end: { by: 'broker'; reasonCode: number | null } | null; atMs: number }
  /** One reconnect attempt dialed after `delayMs` of waiting; `error`
   *  = the previous attempt's classified failure when there was one;
   *  `forced` = the user cut the wait short (`delayMs` is then the
   *  wait actually sat through). */
  | { kind: 'reconnecting'; attempt: number; delayMs: number; error?: string; forced?: true; atMs: number }
  /** A reconnect attempt's CONNACK accepted — the new connection's
   *  facts; `dropped` = the unacknowledged QoS 1/2 PUBLISHes a fresh
   *  session dropped, present only when there were any. */
  | {
      kind: 'reconnected';
      attempt: number;
      sessionPresent: boolean;
      reasonCode: number;
      remainingLength: number;
      dropped?: number;
      atMs: number;
    }
  /** One script hook ran — the session's per-event script detail at
   *  its position in the event log (the snapshot's mark verbatim). */
  | (ExecutedMqttScriptMark & { atMs: number });

/**
 * One live frame of an open MQTT session — the `mqttStreamEvent`
 * broadcast's payload, the `wsStreamEvent` sibling for the MqttRequest
 * executor plane (own channel; no sibling contract changes). Same
 * discipline: display-only hints superseded by the resolving
 * `executeMqttRequest` snapshot, `seq` per-send monotonic, item frames
 * flush-batched by the executing host; `open` and `end` emit
 * immediately (single and load-bearing). The open frame carries the
 * CONNACK facts verbatim plus the client id the CONNECT actually sent
 * (generated per connect when the entity's field is blank).
 */
export type MqttStreamEventWire =
  | {
      sendId: string;
      seq: number;
      kind: 'open';
      sessionPresent: boolean;
      reasonCode: number;
      /** The CONNACK frame's Remaining Length as framed on the wire —
       *  recorded at decode, never recomputed. Optional for wire
       *  tolerance toward hosts that predate the fact. */
      remainingLength?: number;
      clientId: string;
      /** The session's effective proxy route as the transport decided
       *  it (ws-scheme dials only — tcp dials are direct in v1). */
      proxyRoute?: ExecutedProxyRoute;
      /** What the session went without because this device holds it
       *  back (the WebSocket open frame's twin). */
      held?: LiveHeldBack;
      /** The executing host's CONNACK-accepted wall-clock — the item
       *  frames' `atMs` law extended to the lifecycle frames (SESSION-
       *  ONLY display data, never persisted). Optional for wire
       *  tolerance toward hosts that predate the stamp. */
      atMs?: number;
    }
  | { sendId: string; seq: number; kind: 'items'; items: MqttStreamItemWire[] }
  | {
      sendId: string;
      seq: number;
      kind: 'end';
      /** The executing host's session-end wall-clock — when the broker
       *  socket's teardown was observed, on EVERY settle path (clean
       *  close, broker DISCONNECT, failure, abort). Same session-only
       *  law as the item stamps. */
      atMs?: number;
    };

/**
 * One publish compose crossing the `publishMqttMessage` rider — the
 * editor's compose block (or a saved-message row) as authored:
 * templates unresolved (the EXECUTOR resolves them through the
 * resolver it built at Connect — the per-send rider-resolution law),
 * payload in its authored ENCODING (`base64`/`hex` decode to the
 * published bytes; a malformed payload fails this rider alone).
 * `properties` applies on 5.0 sessions only — the driver keeps 3.1.1
 * disabled-honest.
 */
export interface MqttPublishWire {
  topic: string;
  payload: string;
  format?: MqttPayloadFormat;
  qos?: MqttRequestQos;
  retain?: boolean;
  properties?: MqttMessageProperties;
}

/**
 * One live Subscribe-toggle crossing the `setMqttSubscription` rider,
 * named by the Topics row it toggles. `subscribe: true` SUBSCRIBEs the
 * row's filter as it resolves at that moment (the 5.0 options apply on
 * 5.0 sessions only); `false` UNSUBSCRIBEs whatever the row went up
 * with — the session remembers the granted filter per row, so an
 * unsubscribe carries no template and resolves nothing. The stored
 * Topics table stays the draft — this rider never edits the entity
 * (the ratified publication-gate idiom).
 */
export type MqttSubscriptionWire = MqttSubscribeWire | MqttUnsubscribeWire;

export interface MqttUnsubscribeWire {
  rowUid: string;
  subscribe: false;
}

export interface MqttSubscribeWire {
  rowUid: string;
  subscribe: true;
  topicFilter: string;
  qos?: MqttRequestQos;
  noLocal?: boolean;
  retainAsPublished?: boolean;
  retainHandling?: MqttRetainHandling;
  subscriptionId?: number;
  /** 5.0 User Properties for the SUBSCRIBE packet — entity rows
   *  verbatim; the executor filters/resolves them (the publish rider's
   *  `properties` posture). */
  userProperties?: MqttUserPropertyRow[];
}

export interface RequestRpc {
  getLocalRequests: {
    req: Record<string, never>;
    res: { requests: Request[] };
  };
  getLocalRequest: {
    req: { requestUid: string };
    res: { success: boolean; request?: Request };
  };
  getLocalRequestCollections: {
    req: Record<string, never>;
    res: { collections: Collection[] };
  };
  getLocalRequestCollectionTrees: {
    req: Record<string, never>;
    res: { collectionTrees: CollectionTree[] };
  };
  getLocalRequestFolders: {
    req: Record<string, never>;
    res: { folders: FolderDescriptor[] };
  };
  createLocalRequest: {
    req: {
      name: string;
      collectionUid?: string;
      parentPath?: string;
      seed?: Partial<Request>;
    };
    res: { success: boolean; request?: Request };
  };
  updateLocalRequest: {
    req: {
      requestUid: string;
      updates: Partial<Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>>;
    };
    res:
      | { ok: true; request: Request }
      | { ok: false; reason: 'not-found' }
      | { ok: false; reason: 'other'; message: string };
  };
  deleteLocalRequest: {
    req: { requestUid: string };
    res: { success: boolean };
  };
  /**
   * Stash / consume a scratch-request pre-fill handed from the devpanel
   * to the workbench (single-consume nonce, same flow as
   * `createRuleDraft` / `takeRuleDraft`).
   */
  createRequestDraft: {
    req: { seed: RequestSeed };
    res: { success: boolean; nonce?: string; error?: string };
  };
  takeRequestDraft: {
    req: { nonce: string };
    res: { success: boolean; seed: RequestSeed | null };
  };
  createLocalRequestCollection: {
    req: { name: string };
    res: { success: boolean; collection?: Collection };
  };
  renameLocalRequestCollection: {
    req: { collectionUid: string; name: string };
    res: { success: boolean };
  };
  deleteLocalRequestCollection: {
    req: { collectionUid: string };
    res: { success: boolean };
  };
  createLocalRequestFolder: {
    req: { name: string; parentPath: string };
    res: { success: boolean; folder?: FolderDescriptor };
  };
  renameLocalRequestFolder: {
    req: { folderUid: string; name: string };
    res: { success: boolean };
  };
  deleteLocalRequestFolder: {
    req: { folderUid: string };
    res: { success: boolean };
  };
  /**
   * Execute a persisted request or a draft. `requestUid` takes
   * precedence when both are provided; `draft` is for unsaved editor
   * state that the user wants to Send without persisting first.
   *
   * `workspaceId` names the workspace the caller's editor is on — a
   * forwarding surface (the web tab) stamps it because the answering
   * host's runtime-Active workspace may differ from the caller's. Node
   * hosts resolve against it (pinned when it isn't their active
   * workspace); omitted = the answering host's active workspace, the
   * in-process Send path.
   *
   * `environmentId` is tri-state: a string pins that environment;
   * explicit `null` is the caller's selectable "No environment" state —
   * the run resolves with no environment even when the answering host's
   * own pointer names one; omitted = defer to the answering host's
   * active-environment pointer (the in-process Send path, where caller
   * and host share the pointer).
   */
  executeRequest: {
    req: {
      requestUid?: string;
      draft?: Request;
      environmentId?: string | null;
      workspaceId?: string;
      /**
       * Caller-minted id for this send. When present, the executing
       * host pushes live `requestStreamEvent` frames tagged with it
       * while the response body streams in, and `abortRequestSend`
       * can stop the exchange. Hosts without the streaming leg ignore
       * it — the RPC contract is unchanged either way.
       */
      sendId?: string;
      /**
       * The PLACE this send's socket opens on, when it is not the
       * executing host itself (the Execution Place plan): the resolved
       * role's backend, by EXPLICIT id — never the default wire. The
       * host still resolves, signs, runs scripts and builds the
       * snapshot as the context; only the round-trip is delegated to
       * that backend over the `delegateRequest` family, and the
       * snapshot's `executedOn` names who answered. Omitted = the
       * socket opens here.
       */
      executionPlace?: ExecutionPlaceTarget;
    };
    res: { success: boolean; snapshot?: ExecutedRequestSnapshot; error?: string };
  };
  /**
   * A delegated socket's frame (an OPEN or a rider of the Execution
   * Place plan's socket family) handed to the backend wire's holder —
   * the page realm's session executor rides its service worker, which
   * holds the wire, toward the named backend; the answer rides back
   * verbatim. The place's `delegatedSocketEvent` frames come back the
   * other way as the broadcast of the same name.
   */
  delegatedSocketCall: {
    req: { backendId: string; frame: Record<string, unknown> };
    res: Record<string, unknown>;
  };
  /**
   * Resolve a persisted request or draft to its concrete wire shape —
   * every `{{ref}}` substituted, auth folded into headers/query,
   * structured params folded into the URL — WITHOUT dispatching it.
   * Powers the workbench "Copy as cURL / fetch" actions; callers render
   * the shape with the pure formatters in `@openheaders/core/snippet`.
   * `requestUid` / `draft` / `workspaceId` / `environmentId` carry
   * `executeRequest` semantics verbatim. The resolved shape contains
   * live secret values (the point of a runnable copy) — surfaces treat
   * it as clipboard-bound output and never persist it. A secret
   * manager's value is the one exception: its reference is written
   * literally and named in `secretManagerReferencesKept`.
   */
  resolveRequestWire: {
    req: {
      requestUid?: string;
      draft?: Request;
      environmentId?: string | null;
      workspaceId?: string;
    };
    res: { success: boolean; wire?: WireSnippetRequest; error?: string; secretManagerReferencesKept?: string[] };
  };
  /**
   * Invoke a gRPC request — the GrpcRequest entity's executor plane,
   * a sibling of `executeRequest` keyed off the entity kind (session-
   * shaped protocols never ride the HTTP channel). Every call shape;
   * EXECUTED by hosts with a node HTTP/2 stack (the desktop main
   * process, the daemon). The extension workbench answers it IN its
   * page realm over the delegating gRPC transport — the call resolved
   * and encoded there, the HTTP/2 session opened by the place the
   * frame names (the `delegatedGrpcDispatch` capability; the editor's
   * Invoke gates off the live connection state) — and the web tab
   * forwards it to its serving daemon like a context send.
   * `grpcRequestUid` takes precedence over `draft`;
   * the `workspaceId` / `environmentId` semantics are
   * `executeRequest`'s verbatim. `sendId` registers the exchange with
   * the SAME active-send registry, so `abortRequestSend` cancels a
   * gRPC invoke too; streaming shapes push live `grpcStreamEvent`
   * frames tagged with it (unary emits none — the resolving snapshot
   * carries the whole reply).
   */
  executeGrpcRequest: {
    req: {
      grpcRequestUid?: string;
      draft?: GrpcRequest;
      environmentId?: string | null;
      workspaceId?: string;
      sendId?: string;
      /**
       * The companion the invoke forwards to, by EXPLICIT backend id
       * (the Execution Place plan: never the default wire, which falls
       * back to the first connected backend of any kind). A forwarding
       * surface without one answers the honest "connect the desktop
       * app" snapshot; in-process hosts ignore it.
       */
      executionPlace?: ExecutionPlaceTarget;
      /**
       * The files the request's server answered under reflection
       * (`reflectGrpcServer`), as the calling window kept them on its
       * device — what a request that links no Protobuf spec is written
       * and read by. A linked spec stands over them; a request's saved
       * shape holds neither.
       */
      reflectedFiles?: GrpcReflectedFile[];
    };
    res: { success: boolean; snapshot?: ExecutedGrpcSnapshot; error?: string };
  };
  /**
   * Ask a gRPC request's server which services it holds and how each
   * is defined — server reflection, the GrpcRequest entity's other
   * exchange beside `executeGrpcRequest`, answered wherever that one
   * is (the node hosts in-process, the extension workbench in its page
   * realm, the web tab as its own context) and prepared from the same
   * setup: the request's address, settings, metadata rows, credential,
   * TLS and proxy, toward the same place. An ask runs no script and
   * needs no method, spec or message. Every request field carries
   * `executeGrpcRequest`'s semantics verbatim; `sendId` registers the
   * ask with the SAME active-send registry, so `abortRequestSend`
   * stops it. `success: true` carries the settled ask — the server's
   * definition, or why there is none; `success: false` is reserved for
   * missing input and unexpected throws.
   */
  reflectGrpcServer: {
    req: {
      grpcRequestUid?: string;
      draft?: GrpcRequest;
      environmentId?: string | null;
      workspaceId?: string;
      sendId?: string;
      /** See `executeGrpcRequest`'s. */
      executionPlace?: ExecutionPlaceTarget;
    };
    res: { success: boolean; reflection?: ExecutedGrpcReflection; error?: string };
  };
  /**
   * Write one upstream message into an in-flight gRPC client/bidi
   * stream, keyed by the invoke's `sendId`. `messageText` is the
   * compose editor's JSON — the EXECUTOR encodes it against the call's
   * input type, so an encode mismatch fails this RPC alone and never
   * kills the stream. `success: false` names the reason: no such
   * stream (settled, unknown id, host without the streaming twin) or
   * the encode error.
   */
  sendGrpcStreamMessage: {
    req: { sendId: string; messageText: string };
    res: { success: boolean; error?: string };
  };
  /**
   * Half-close the client side of an in-flight gRPC client/bidi stream
   * — "End Streaming". The server's replies (and trailers) keep
   * arriving; the resolving `executeGrpcRequest` RPC settles when the
   * call completes. `success: false` = no such stream.
   */
  endGrpcClientStream: {
    req: { sendId: string };
    res: { success: boolean };
  };
  /**
   * Open a WebSocket session for a WebSocketRequest — the entity's
   * executor plane, a sibling of `executeGrpcRequest` keyed off the
   * entity kind. EXECUTED by hosts with a node network stack (the
   * desktop main process, the daemon) AND by the extension workbench
   * IN its page realm over the platform-native socket (the
   * `wsPageSession` capability — the page host answers this channel
   * and both riders locally, node-only knobs surfaced honestly);
   * browser surfaces without that capability keep the honest disabled
   * posture.
   * `webSocketRequestUid` takes precedence over `draft`; the
   * `workspaceId` / `environmentId` semantics are `executeRequest`'s
   * verbatim. `sendId` is REQUIRED: it keys the open session for the
   * `sendWsMessage` / `closeWsSession` riders, registers with the
   * SAME active-send registry (`abortRequestSend` = Stop-abort,
   * materializes what arrived), and tags the live `wsStreamEvent`
   * frames. The RPC resolves when the session SETTLES (server close,
   * Disconnect, Stop, or pre-open failure) — the streaming-invoke
   * posture — with the whole-session snapshot.
   */
  executeWebSocketRequest: {
    req: {
      webSocketRequestUid?: string;
      draft?: WebSocketRequest;
      environmentId?: string | null;
      workspaceId?: string;
      sendId: string;
      /** The place the session's SOCKET opens on, by explicit backend
       *  id (the Execution Place plan): the executor stays here — the
       *  handshake resolved, the scripts run, the timeline kept — and
       *  only the socket lives there. Omitted = the socket opens here. */
      executionPlace?: ExecutionPlaceTarget;
    };
    res: { success: boolean; snapshot?: ExecutedWsSnapshot; error?: string };
  };
  /**
   * Write one message into an open WebSocket session, keyed by the
   * connect's `sendId`. `messageText` is the compose editor's text —
   * the EXECUTOR resolves {{variables}} through the resolver it built
   * at Connect (same scope), so an unresolved reference fails this RPC
   * alone and never closes the session. On a socketio-flavor session
   * the editor passes `socketio`: `messageText` is then the JSON
   * arguments ARRAY and the executor frames the EVENT packet
   * (`eventName` resolved per send; `expectAck` mints the ack id) — a
   * frame that does not compose fails this RPC alone too. With
   * `binary`, `messageText` is the encoded byte spelling and the
   * executor writes one BINARY frame — malformed text fails this RPC
   * alone. `success: false` names the reason: no such session
   * (settled, unknown id), the resolve error, or the compose error.
   */
  sendWsMessage: {
    req: { sendId: string; messageText: string; socketio?: WsSendSocketIoWire; binary?: WsSendBinaryWire };
    res: { success: boolean; error?: string; sentAsWritten?: SentAsWrittenReference[] };
  };
  /**
   * Disconnect an open WebSocket session — the clean close (code
   * 1000). The resolving `executeWebSocketRequest` RPC settles with
   * the snapshot once the close handshake completes. `success: false`
   * = no such session.
   */
  closeWsSession: {
    req: { sendId: string };
    res: { success: boolean };
  };
  /**
   * Cut a WebSocket session's auto-reconnect wait short — the armed
   * attempt dials now, with the SAME attempt number (no extra attempt
   * against the cap). `success: false` = no such session, or nothing
   * is waiting (a connection is up, or a redial is already on the wire).
   */
  reconnectWsSessionNow: {
    req: { sendId: string };
    res: { success: boolean };
  };
  /**
   * Open an MQTT session for an MqttRequest — the entity's executor
   * plane, a sibling of `executeWebSocketRequest` keyed off the entity
   * kind. EXECUTED by hosts with a node network stack (the desktop main
   * process, the daemon) — the scheme picks the transport there
   * (mqtt/mqtts dial `node:net`/`node:tls`, ws/wss ride the platform
   * WebSocket with the `mqtt` subprotocol); browser surfaces keep the
   * honest disabled posture until the page-realm leg lands (its
   * `mqttPageSession` capability marker — the ws-scheme sibling of
   * `wsPageSession`). `mqttRequestUid` takes precedence over `draft`;
   * the `workspaceId` / `environmentId` semantics are
   * `executeRequest`'s verbatim. `sendId` is REQUIRED: it keys the open
   * session for the `publishMqttMessage` / `setMqttSubscription` /
   * `closeMqttSession` riders, registers with the SAME active-send
   * registry (`abortRequestSend` = Stop-abort, materializes what
   * arrived), and tags the live `mqttStreamEvent` frames. The RPC
   * resolves when the session SETTLES (broker close or DISCONNECT,
   * Disconnect, Stop, or a pre-open failure — a CONNACK refusal
   * carries its reason verbatim as the failed outcome's error) — with
   * the whole-session snapshot.
   */
  executeMqttRequest: {
    req: {
      mqttRequestUid?: string;
      draft?: MqttRequest;
      environmentId?: string | null;
      workspaceId?: string;
      sendId: string;
      /** The place the stream opens on — `executeWebSocketRequest`'s
       *  verbatim; the mqtt(s):// dial a browser cannot make. */
      executionPlace?: ExecutionPlaceTarget;
    };
    res: { success: boolean; snapshot?: ExecutedMqttSnapshot; error?: string };
  };

  /**
   * The GraphqlRequest entity's Query — `executeRequest`'s sibling
   * keyed off the entity kind. The executing host compiles the entity
   * ONCE (`toHttpRequest`: one POST of the `{query, variables,
   * operationName}` envelope, the SAME uid + path so the ancestor
   * chain resolves unchanged) and runs the HTTP pipeline, so the
   * result IS an HTTP snapshot — auth, inherited-settings and script
   * attribution ride it exactly as for a request. `graphqlRequestUid`
   * takes precedence over `draft`; `operationName` overrides the
   * entity's stored pick for this send (the operation select's live
   * choice); `environmentId` / `workspaceId` / `sendId` are
   * `executeRequest`'s verbatim.
   */
  executeGraphqlRequest: {
    req: {
      graphqlRequestUid?: string;
      draft?: GraphqlRequest;
      operationName?: string;
      environmentId?: string | null;
      workspaceId?: string;
      sendId?: string;
      /** The compiled HTTP send's place — `executeRequest`'s verbatim. */
      executionPlace?: ExecutionPlaceTarget;
    };
    res: { success: boolean; snapshot?: ExecutedRequestSnapshot; error?: string };
  };
  /**
   * The GraphqlRequest entity's SUBSCRIPTION — the one operation kind
   * that leaves the POST: the executing host compiles the entity into
   * the WebSocket session it rides (`compileGraphqlSubscription`: the
   * URL derived `http(s)` → `ws(s)`, the `graphql-transport-ws`
   * subprotocol, the SAME uid + path so the ancestor chain resolves
   * unchanged) and runs it on the `executeWebSocketRequest` plane with
   * the protocol client mounted — the frames ride `wsStreamEvent`, the
   * result IS a WebSocket snapshot, `closeWsSession` is the Stop (the
   * client's `complete`, then the clean close), `abortRequestSend` the
   * Stop-abort. Answered where `executeWebSocketRequest` is answered
   * (the node hosts in-process, the extension workbench in its page
   * realm); `graphqlRequestUid` takes precedence over `draft`;
   * `operationName` overrides the stored pick; `sendId` is REQUIRED.
   */
  executeGraphqlSubscription: {
    req: {
      graphqlRequestUid?: string;
      draft?: GraphqlRequest;
      operationName?: string;
      environmentId?: string | null;
      workspaceId?: string;
      sendId: string;
      /** The place the subscription's socket opens on — `executeWebSocketRequest`'s verbatim. */
      executionPlace?: ExecutionPlaceTarget;
    };
    res: { success: boolean; snapshot?: ExecutedWsSnapshot; error?: string };
  };
  /**
   * Publish one message into an open MQTT session, keyed by the
   * connect's `sendId`. The EXECUTOR resolves {{variables}} through
   * the resolver it built at Connect and decodes the payload per its
   * ENCODING, so an unresolved reference, a malformed base64/hex
   * payload, or an invalid topic fails this RPC alone and never closes
   * the session. QoS 1/2 publishes run their ack flows driver-side.
   * `success: false` names the reason.
   */
  publishMqttMessage: {
    req: { sendId: string; message: MqttPublishWire };
    res: { success: boolean; error?: string; sentAsWritten?: SentAsWrittenReference[] };
  };
  /**
   * Toggle one live subscription on an open MQTT session — SUBSCRIBE
   * or UNSUBSCRIBE, resolving when the broker's ack arrives.
   * `grantCode` carries the SUBACK grant (granted QoS or the 5.0
   * failure code) or the UNSUBACK reason code VERBATIM — a broker
   * downgrading the QoS shows honestly on the toggled row; absent on a
   * 3.1.1 UNSUBACK (that wire acknowledges without codes). The stored
   * Topics table stays the draft — this rider never edits the entity.
   * `success: false` = no such session, a resolve error, or the
   * session ended before the ack.
   */
  setMqttSubscription: {
    req: { sendId: string; subscription: MqttSubscriptionWire };
    res: { success: boolean; grantCode?: number; error?: string; sentAsWritten?: SentAsWrittenReference[] };
  };
  /**
   * Disconnect an open MQTT session — the clean DISCONNECT then close.
   * The resolving `executeMqttRequest` RPC settles with the snapshot
   * once the connection closes. `success: false` = no such session.
   */
  closeMqttSession: {
    req: { sendId: string };
    res: { success: boolean };
  };
  /**
   * Cut the auto-reconnect wait short — the armed attempt dials now,
   * with the SAME attempt number (no extra attempt against the cap).
   * `success: false` = no such session, or nothing is waiting (a
   * connection is up, or a redial is already on the wire).
   */
  reconnectMqttSessionNow: {
    req: { sendId: string };
    res: { success: boolean };
  };
  /**
   * Stop an in-flight interactive send by its caller-minted `sendId`.
   * The executing host aborts the exchange; the original
   * `executeRequest` RPC still resolves — with a snapshot materialized
   * from whatever arrived when a response head was already in
   * (`streamedCapture.endedBy: 'stop'`), or an error snapshot when
   * nothing had arrived yet. `success: false` = no such send (already
   * settled, or a host without the streaming leg).
   */
  abortRequestSend: {
    req: { sendId: string };
    res: { success: boolean };
  };
  /**
   * Inspect a workspace's in-memory cookie jar on a node runtime.
   * `workspaceId` omitted = the host's active workspace (the same pin
   * an unpinned send's jar key resolves from). Hosts without a jar
   * (browser runtimes, surfaces whose node runtime is remote) leave
   * the channel unhandled and the UI hides the affordance on rejection.
   */
  getCookieJarSummary: {
    req: { workspaceId?: string };
    res: { cookies: CookieJarEntryWire[] };
  };
  /** Empty a workspace's in-memory cookie jar. Same scoping as
   *  `getCookieJarSummary`; clearing an absent jar is a quiet no-op. */
  clearCookieJar: {
    req: { workspaceId?: string };
    res: { success: boolean };
  };
  /** Drop one jar entry by its replacement identity (name, domain,
   *  path). Same scoping as `getCookieJarSummary`; a missing entry or
   *  an absent jar is a quiet no-op. */
  deleteCookieJarEntry: {
    req: { workspaceId?: string; name: string; domain: string; path: string };
    res: { success: boolean };
  };
}
