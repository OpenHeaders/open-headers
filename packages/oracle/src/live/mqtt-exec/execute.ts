/**
 * MQTT session executor — host-neutral orchestration of one live
 * session: resolve `{{ref}}` templates through the SAME 4-scope
 * pipeline HTTP sends ride (url / client id / auth / will / user
 * properties / subscription filters at Connect; every rider's fields per send
 * through the retained resolver — or through a host-injected
 * {@link ExecuteMqttSessionOptions.resolution} closure), drive the
 * MQTT protocol over the injected byte-stream
 * {@link MqttByteTransport}, feed the flush-batched `mqttStreamEvent`
 * emitter, and settle with an {@link ExecutedMqttSnapshot} when the
 * session ends.
 *
 * The protocol driver lives HERE, above the protocol-blind transport
 * (the socketio-controller posture, whole-protocol scale): CONNECT is
 * sent when the byte stream establishes, the session resolves OPEN on
 * an accepting CONNACK — a refusal reason rides the error VERBATIM,
 * never synthesized — enabled subscription rows SUBSCRIBE at open with
 * SUBACK grants recorded per row (QoS downgrades honest), the driver
 * answers keep-alive (PINGREQ on the interval) and runs the QoS 1/2
 * ack flows both directions (inbound QoS 2 = the full PUBREC/PUBCOMP
 * exactly-once handshake), DISCONNECT-then-close is the clean
 * Disconnect, a broker DISCONNECT records its reason verbatim, and
 * Stop-abort materializes what arrived.
 *
 * Auto-reconnect (opt-in): once a session OPENED, a connection that
 * drops without the client asking — severed socket, keep-alive death,
 * a broker DISCONNECT other than Session taken over — logs a `lost`
 * fact and the driver redials on the reconnect period until a CONNACK
 * accepts again (`reconnected`, the new connection's facts; the
 * subscriptions the session wants replay when the broker kept no
 * session) or refuses (the loop ends, the refusal verbatim on the
 * snapshot), the attempt cap is spent (the loop ends, `reconnectExhausted`
 * on the snapshot), or the user ends the session. The wait is the
 * reconnect period, or doubles per failed attempt up to the backoff
 * ceiling when the entity asks. One send id, one snapshot, one event
 * log across every connection. A PUBLISH still awaiting its QoS 1/2
 * ack when the connection dropped is retransmitted with DUP set once a
 * reconnect CONNACK says the broker kept the session (a PUBREL for an
 * id the broker already PUBREC'd — spec 4.4); a fresh session drops
 * them, and the reconnected row states how many. A first connect that
 * fails never retries.
 *
 * Version lens: the entity's `protocolVersion` KNOB maps onto the wire
 * level once, here — and every 5.0-only surface (properties,
 * subscription options, reason codes) is simply NOT APPLIED on a
 * 3.1.1 session, mirroring the editor's disabled-honest rendering
 * (the codec stays encode-strict underneath either way).
 *
 * Failure discipline: everything that can go wrong before the wire —
 * an empty or foreign-scheme URL, unresolved variables, a malformed
 * base64/hex payload — returns a STRUCTURED failed-outcome snapshot
 * naming the gap, never a throw. Once open, the end record (client DISCONNECT,
 * broker DISCONNECT with reason, or the honest `null` for a severed
 * connection) is the story.
 *
 * Capture law with the ratified rolling retention: PUBLISH payloads
 * verbatim (base64), BOTH directions in packet order, flags as facts;
 * the capture keeps the most RECENT events under the byte/count caps
 * and `droppedMessages` counts what rolled off — honest, never silent.
 */

import type { AuthCarrier } from '@openheaders/core/auth-inheritance';
import type { MqttPublishWire, MqttStreamEventWire, MqttSubscriptionWire } from '@openheaders/core/bridge';
import {
  createMqttStreamDecoder,
  encodeMqttPacket,
  MQTT_CONNACK_RETURN_CODE_NAMES,
  MQTT_PROTOCOL_VERSIONS,
  type MqttPacket,
  type MqttProperties,
  type MqttProtocolVersion,
  type MqttSubscription,
  type MqttUserProperty,
  type MqttWill,
  mqttReasonCodeName,
} from '@openheaders/core/mqtt';
import type {
  MqttConnectSnapshot,
  MqttConnectSubscription,
  MqttOutboundMessageSnapshot,
  MqttScriptKind,
  MqttScriptMessageProperties,
  SessionHeader,
} from '@openheaders/core/scripts';
import type { SettingsCarrier } from '@openheaders/core/settings-inheritance';
import { NO_TOTP_COOLDOWN, type TotpCooldownPlane } from '@openheaders/core/totp';
import type {
  ExecutedHeldBack,
  ExecutedMqttEnd,
  ExecutedMqttEvent,
  ExecutedMqttGrant,
  ExecutedMqttSnapshot,
  ExecutedProxyRoute,
  MqttMessageProperties,
  MqttPayloadFormat,
  MqttRequest,
  MqttUserPropertyRow,
  SentAsWrittenReference,
  TrustCertificateErrorHint,
} from '@openheaders/core/types';
import { decodeBase64Bytes, decodeBinaryText, encodeBase64Bytes, generateUid } from '@openheaders/core/utils';
import { collectTemplateStringsDeep, type UnresolvedReferences } from '@openheaders/core/variables';
import { peekActiveWorkspaceId } from '../../workspace/extension-workspace-store';
import { sessionDialPolicy } from '../dial-policy';
import { DEFAULT_RECONNECT_PERIOD_MS, reconnectDelayMs } from '../reconnect-policy';
import { resolveRequestSettings, resolveSessionAuth } from '../request-exec/ancestor-chain';
import { settingsUnderHold } from '../request-exec/leaf-hold';
import { collectSlotChain, composeSlotChain, type SlotChainCarrier } from '../request-exec/script-chain';
import type { SessionScriptHost } from '../request-exec/script-hooks';
import { createScriptVariableScope } from '../request-exec/script-scope';
import { registerActiveSend } from '../request-exec/send-stream';
import { heldWhileOpen, type SessionHold, sessionUnderHold } from '../request-exec/session-hold';
import {
  buildOracleSessionResolution,
  NO_WORKSPACE_VARIABLE_LAYER,
  type SessionPrepare,
  type SessionReferencesSecret,
  type SessionResolve,
  type SessionTakeWorkspaceVariable,
} from '../request-exec/session-resolution';
import { hasSessionScriptChains } from '../request-exec/session-script-plane';
import {
  batchRefusesSend,
  sentAsWrittenAttribution,
  UNRESOLVED_MESSAGE_LEAD,
  UNRESOLVED_REQUEST_LEAD,
  UNRESOLVED_SUBSCRIPTION_LEAD,
  unresolvedReferencesMessage,
} from '../request-exec/unresolved-references';
import { sessionTlsPolicy } from '../tls-policy';
import { getTrustAnchorsForSend } from '../trust-anchors';
import { createMqttScriptPlane, type MqttScriptChains } from './script-plane';
import {
  createMqttStreamEmitter,
  type MqttAckedPublishResult,
  type MqttPublishOrigin,
  type MqttSentMessage,
  type MqttSessionObserver,
  type MqttSubscriptionResult,
  registerActiveMqttSession,
} from './session-plane';
import { type MqttByteTransport, type MqttStreamWriter, MqttTransportError } from './transport';

/** Rolling-retention caps on the captured payload bytes / event count
 *  — the always-on host never buffers unbounded, and the session is
 *  NOT aborted past them: the oldest events roll off and
 *  `droppedMessages` records the truncation. */
const MAX_CAPTURE_BYTES = 2 * 1024 * 1024;
const MAX_CAPTURE_EVENTS = 10_000;

/** A host that injects a resolution but no pre-pass has nothing to prepare. */
const NO_PREPARE: SessionPrepare = () => null;
/** A host that injects a resolution but no secret-manager names stamps nothing. */
const NEVER_SECRET: SessionReferencesSecret = () => false;

/** Keep Alive when the entity leaves the knob empty — the reference
 *  default; 0 disables the contract. */
const DEFAULT_KEEP_ALIVE_S = 60;

/** Connect deadline when the entity leaves the knob empty — the
 *  reference default across MQTT clients; spans the dial + TLS
 *  handshake only, an OPEN session has no ceiling. */
export const DEFAULT_CONNECT_TIMEOUT_MS = 30_000;

export interface ExecuteMqttSessionOptions {
  /** `null` = the runtime-Active workspace via the module mirrors;
   *  a string pins that workspace's scopes (forwarded sends). */
  workspaceId: string | null;
  /** Tri-state: string pins an env, explicit `null` resolves with no
   *  environment, absent defers to the scope's active pointer. */
  environmentId: string | null | undefined;
  /** Host wire capability. */
  transport: MqttByteTransport;
  /** Caller-minted id — Stop hook on the shared active-send registry
   *  + the rider registry key. REQUIRED: a session is interactive by
   *  nature, there is no fire-and-forget leg. */
  sendId: string;
  /** Live-frame sink (`mqttStreamEvent` broadcasts). */
  emitStreamEvent?: (event: MqttStreamEventWire) => void;
  /** Host-injected template resolution — the WS executor's exact
   *  contract, for surfaces whose variable scopes live OUTSIDE the
   *  oracle module mirrors. */
  resolution?: SessionResolve;
  /** Host-injected pre-pass before a batch of templates resolves — the
   *  WS executor's exact contract (the `resolution` twin). */
  prepareResolution?: SessionPrepare;
  /** Host-injected write half — the WS executor's exact contract (the
   *  `resolution` twin): a workspace variable a hook wrote, put into
   *  the layer the closure resolves through. */
  takeWorkspaceVariable?: SessionTakeWorkspaceVariable;
  /** Host-injected "names a secret-manager entry" check — the WS
   *  executor's exact contract: an outbound PUBLISH whose template
   *  does is stamped secret-bearing so the timeline masks it (L3). */
  referencesSecret?: SessionReferencesSecret;
  /**
   * Host-injected TOTP cooldown plane (the `resolution` twin): the
   * per-batch tracker the closure feeds, the gate and the record over
   * the host's store — a page realm asks its service worker's. Absent
   * with an injected resolution = no gate, no record.
   */
  totp?: TotpCooldownPlane;
  /**
   * Host-injected hold — the WS executor's exact contract (the
   * `resolution` twin): this device holds the session back, and the
   * injected halves already answer nothing it keeps secret
   * (`session-hold.ts`).
   */
  held?: SessionHold;
  /** Host-injected ancestor auth chain (outer → inner) — for page
   *  realms whose oracle mirrors are empty (the `resolution` twin);
   *  absent = the executor walks the tree index. */
  authChain?: readonly AuthCarrier[];
  /** Host-injected ancestor settings carriers (outer → inner) — for
   *  page realms whose oracle mirrors are empty (the `authChain` twin);
   *  absent = the executor walks the tree index. */
  settingsChain?: readonly SettingsCarrier[];
  /** The backoff jitter draw, [0, 1) — `Math.random` unless a test
   *  pins the wait. */
  reconnectJitter?: () => number;
  /** Host script capability — the session's hooks (Before connect /
   *  Before publish / On message / After close) run through it; absent
   *  = the session runs scriptless and records no script outcome. */
  scriptHost?: SessionScriptHost;
  /** A workflow run's session: a Before connect level that errors
   *  stops its chain and the session fails before anything is dialled.
   *  Absent = lenient, the editor's session. */
  strictBeforeConnect?: boolean;
  /** Host-injected ancestor script carriers (outer → inner) — for page
   *  realms whose oracle mirrors are empty (the `authChain` twin);
   *  absent = the executor walks the tree index per slot kind. */
  scriptChain?: readonly SlotChainCarrier[];
  /** The session's facts at the capture point, as they happen — what a
   *  workflow run reads its session through. */
  observer?: MqttSessionObserver;
  /** A workflow run's captures, read by reference through the session's
   *  own resolution — `{{step.<id>.<name>}}` in a rider resolves a
   *  capture made after the session opened. */
  stepCaptures?: ReadonlyMap<string, ReadonlyMap<string, string>>;
}

/** The four hooks' chains for the request — the ancestor levels'
 *  slots (injected, or off the tree index) onto the request's own. */
function mqttScriptChains(request: MqttRequest, options: ExecuteMqttSessionOptions): MqttScriptChains {
  const compose = (kind: MqttScriptKind) =>
    options.scriptChain !== undefined
      ? composeSlotChain(options.scriptChain, request, kind)
      : collectSlotChain(request, options.workspaceId, kind);
  return {
    'mqtt-before-connect': compose('mqtt-before-connect'),
    'mqtt-before-publish': compose('mqtt-before-publish'),
    'mqtt-on-message': compose('mqtt-on-message'),
    'mqtt-after-close': compose('mqtt-after-close'),
  };
}

/** A strict UTF-8 decode — `null` when the bytes are not text (the
 *  script's `text` view of an inbound payload). */
export function decodeUtf8Text(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** The compose's per-message property block as a script reads it —
 *  the enabled rows resolved, no row identities. */
function scriptMessageProperties(
  props: MqttMessageProperties | undefined,
  resolveStr: (s: string) => string,
): MqttScriptMessageProperties | undefined {
  if (props === undefined) return undefined;
  const rows = (props.userProperties ?? []).filter((row) => row.enabled !== false && row.key.trim() !== '');
  const out: MqttScriptMessageProperties = {
    ...(rows.length > 0
      ? { userProperties: rows.map((row) => ({ key: resolveStr(row.key), value: resolveStr(row.value) })) }
      : {}),
    ...(props.responseTopic !== undefined && props.responseTopic !== ''
      ? { responseTopic: resolveStr(props.responseTopic) }
      : {}),
    ...(props.correlationData !== undefined && props.correlationData !== ''
      ? { correlationData: resolveStr(props.correlationData) }
      : {}),
    ...(props.messageExpiryInterval !== undefined ? { messageExpiryInterval: props.messageExpiryInterval } : {}),
    ...(props.contentType !== undefined && props.contentType !== ''
      ? { contentType: resolveStr(props.contentType) }
      : {}),
    ...(props.payloadFormatIndicator === true ? { payloadFormatIndicator: true } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The script-shaped property block onto the wire record — the block
 *  as a hook left it (already resolved); 5.0 sessions only. */
function wireScriptProperties(props: MqttScriptMessageProperties | undefined): MqttProperties | undefined {
  if (props === undefined) return undefined;
  const rows = (props.userProperties ?? []).filter((row) => row.key.trim() !== '');
  const out: MqttProperties = {
    ...(rows.length > 0 ? { userProperties: rows.map((row) => ({ key: row.key, value: row.value })) } : {}),
    ...(props.responseTopic !== undefined && props.responseTopic !== '' ? { responseTopic: props.responseTopic } : {}),
    ...(props.correlationData !== undefined && props.correlationData !== ''
      ? { correlationData: new TextEncoder().encode(props.correlationData) }
      : {}),
    ...(props.messageExpiryInterval !== undefined ? { messageExpiryInterval: props.messageExpiryInterval } : {}),
    ...(props.contentType !== undefined && props.contentType !== '' ? { contentType: props.contentType } : {}),
    ...(props.payloadFormatIndicator === true ? { payloadFormatIndicator: 1 } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** An inbound PUBLISH's 5.0 properties as a script reads them — the
 *  reply-to facts and the user properties; absent when none rode. */
function inboundScriptProperties(props: MqttProperties | undefined): MqttScriptMessageProperties | undefined {
  if (props === undefined) return undefined;
  const out: MqttScriptMessageProperties = {
    ...(props.userProperties !== undefined && props.userProperties.length > 0
      ? { userProperties: props.userProperties.map((p) => ({ key: p.key, value: p.value })) }
      : {}),
    ...(props.responseTopic !== undefined ? { responseTopic: props.responseTopic } : {}),
    ...(props.correlationData !== undefined
      ? { correlationData: new TextDecoder().decode(props.correlationData) }
      : {}),
    ...(props.messageExpiryInterval !== undefined ? { messageExpiryInterval: props.messageExpiryInterval } : {}),
    ...(props.contentType !== undefined ? { contentType: props.contentType } : {}),
    ...(props.payloadFormatIndicator === 1 ? { payloadFormatIndicator: true } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** One open-time subscription as a script reads it. */
function scriptSubscription(entry: SubscribeEntry): MqttConnectSubscription {
  const { subscription } = entry;
  return {
    topicFilter: subscription.topicFilter,
    qos: subscription.qos,
    ...(subscription.noLocal !== undefined ? { noLocal: subscription.noLocal } : {}),
    ...(subscription.retainAsPublished !== undefined ? { retainAsPublished: subscription.retainAsPublished } : {}),
    ...(subscription.retainHandling !== undefined ? { retainHandling: subscription.retainHandling } : {}),
    ...(entry.subscriptionId !== undefined ? { subscriptionId: entry.subscriptionId } : {}),
    ...(entry.userProperties !== undefined ? { userProperties: entry.userProperties } : {}),
  };
}

/** A script's subscription back onto the SUBSCRIBE unit — the 5.0
 *  options apply on 5.0 sessions only (the version lens). */
function subscribeEntryOf(sub: MqttConnectSubscription, v5: boolean): SubscribeEntry {
  return {
    subscription: {
      topicFilter: sub.topicFilter,
      qos: sub.qos,
      ...(v5 && sub.noLocal !== undefined ? { noLocal: sub.noLocal } : {}),
      ...(v5 && sub.retainAsPublished !== undefined ? { retainAsPublished: sub.retainAsPublished } : {}),
      ...(v5 && sub.retainHandling !== undefined ? { retainHandling: sub.retainHandling } : {}),
    },
    ...(v5 && sub.subscriptionId !== undefined ? { subscriptionId: sub.subscriptionId } : {}),
    ...(v5 && sub.userProperties !== undefined && sub.userProperties.length > 0
      ? { userProperties: sub.userProperties.map((p) => ({ key: p.key, value: p.value })) }
      : {}),
  };
}

/** Decode a compose payload per its authored ENCODING — base64/hex
 *  author the published BYTES, text/json publish the UTF-8. */
function decodeComposePayload(
  payload: string,
  format: MqttPayloadFormat | undefined,
): { ok: true; bytes: Uint8Array } | { ok: false; error: string } {
  if (format === 'base64' || format === 'hex') {
    const bytes = decodeBinaryText(payload, format);
    if (bytes === null) {
      return {
        ok: false,
        error: format === 'base64' ? 'The payload is not valid Base64.' : 'The payload is not valid hex.',
      };
    }
    return { ok: true, bytes };
  }
  return { ok: true, bytes: new TextEncoder().encode(payload) };
}

/** Map an entity/rider per-message property block onto the wire
 *  property record, resolving every string field. 5.0 sessions only —
 *  the caller holds the version lens. */
function wireMessageProperties(
  props: MqttMessageProperties | undefined,
  resolveStr: (s: string) => string,
): MqttProperties | undefined {
  if (props === undefined) return undefined;
  const rows = (props.userProperties ?? []).filter((row) => row.enabled !== false && row.key.trim() !== '');
  const out: MqttProperties = {
    ...(rows.length > 0
      ? { userProperties: rows.map((row) => ({ key: resolveStr(row.key), value: resolveStr(row.value) })) }
      : {}),
    ...(props.responseTopic !== undefined && props.responseTopic !== ''
      ? { responseTopic: resolveStr(props.responseTopic) }
      : {}),
    ...(props.correlationData !== undefined && props.correlationData !== ''
      ? { correlationData: new TextEncoder().encode(resolveStr(props.correlationData)) }
      : {}),
    ...(props.messageExpiryInterval !== undefined ? { messageExpiryInterval: props.messageExpiryInterval } : {}),
    ...(props.contentType !== undefined && props.contentType !== ''
      ? { contentType: resolveStr(props.contentType) }
      : {}),
    ...(props.payloadFormatIndicator === true ? { payloadFormatIndicator: 1 } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Map subscription-row user properties onto the SUBSCRIBE property
 *  pairs — enabled rows with a key, both sides resolved. 5.0 sessions
 *  only (the caller holds the version lens); the pairs ride ONCE on
 *  the row's SUBSCRIBE packet, never on delivered messages. */
function wireSubscribeUserProps(
  rows: MqttUserPropertyRow[] | undefined,
  resolveStr: (s: string) => string,
): MqttUserProperty[] | undefined {
  const kept = (rows ?? []).filter((row) => row.enabled !== false && row.key.trim() !== '');
  return kept.length > 0 ? kept.map((row) => ({ key: resolveStr(row.key), value: resolveStr(row.value) })) : undefined;
}

/** A QoS 1/2 PUBLISH awaiting its ack — the packet as sent, kept
 *  across a redial so a kept session can see it again with DUP set;
 *  `pubrecd` = the broker already PUBREC'd it, so only the PUBREL is
 *  owed. */
interface PendingPublish {
  packet: Extract<MqttPacket, { type: 'publish' }>;
  pubrecd: boolean;
  /** The PUBLISH's template named a secret-manager entry — every
   *  record of it (the send, a DUP retransmit) carries the stamp. */
  secret?: true;
  /** A publish that waits for the broker — told the acknowledgement's
   *  reason code, or why none will come. */
  acked?: (outcome: { reasonCode: number | null } | { failure: string }) => void;
}

/** What a reason code of 0x80 or above on a publish's acknowledgement
 *  says, by name and code. */
function publishRefusalMessage(reasonCode: number): string {
  const name = mqttReasonCodeName(reasonCode, 'puback');
  return name !== undefined
    ? `The broker refused the publish: ${name} (code ${reasonCode}).`
    : `The broker refused the publish (code ${reasonCode}).`;
}

/** One SUBSCRIBE unit: the per-row options plus the packet-level 5.0
 *  properties (Subscription Identifier, User Properties) — those are
 *  per-SUBSCRIBE, so an entry carrying either needs its own packet. */
interface SubscribeEntry {
  subscription: MqttSubscription;
  subscriptionId?: number;
  userProperties?: MqttUserProperty[];
}

/** The CONNACK refusal set — the version scopes the numeric space.
 *  Any nonzero code refuses: 5.0 refusals are >= 0x80, and a nonzero
 *  code BELOW that on a 5.0 session is a 3.1.1-form answer from a
 *  3.1.1-only broker (aedes: 0x01 Unacceptable protocol version) —
 *  named from the 3.1.1 table rather than opening a session the
 *  broker is already closing. */
function connackRefusalMessage(reasonCode: number, version: MqttProtocolVersion): string | null {
  if (reasonCode === 0) return null;
  const name =
    version === MQTT_PROTOCOL_VERSIONS.v5 && reasonCode >= 0x80
      ? mqttReasonCodeName(reasonCode, 'connack')
      : MQTT_CONNACK_RETURN_CODE_NAMES[reasonCode];
  return name !== undefined
    ? `The broker refused the connection: ${name} (code ${reasonCode}).`
    : `The broker refused the connection (code ${reasonCode}).`;
}

/** Decoded byte length of a base64 payload without re-decoding it. */
function byteLengthOfBase64(base64: string): number {
  let padding = 0;
  if (base64.endsWith('==')) padding = 2;
  else if (base64.endsWith('=')) padding = 1;
  return (base64.length / 4) * 3 - padding;
}

export function errorMqttSnapshot(message: string): ExecutedMqttSnapshot {
  return {
    outcome: { kind: 'failed', error: message },
    connack: null,
    clientId: '',
    events: [],
    droppedMessages: 0,
    end: null,
    durationMs: 0,
  };
}

export async function executeMqttSession(
  request: MqttRequest,
  options: ExecuteMqttSessionOptions,
): Promise<ExecutedMqttSnapshot> {
  // ── Variable resolution (the HTTP sends' exact pipeline) ──
  const oracleResolution =
    options.resolution === undefined ? await buildOracleSessionResolution(request, options) : null;
  const resolveWith = options.resolution ?? oracleResolution?.resolve;
  if (resolveWith === undefined) return errorMqttSnapshot('No template resolution available for this session.');
  const prepare = oracleResolution?.prepare ?? options.prepareResolution ?? NO_PREPARE;
  const referencesSecret = oracleResolution?.referencesSecret ?? options.referencesSecret ?? NEVER_SECRET;
  const totp = oracleResolution?.totp ?? options.totp ?? NO_TOTP_COOLDOWN;
  const takeWorkspaceVariable =
    oracleResolution?.takeWorkspaceVariable ?? options.takeWorkspaceVariable ?? NO_WORKSPACE_VARIABLE_LAYER;
  const resolution = { prepare, resolve: resolveWith, takeWorkspaceVariable };
  // Trust at arrival as the resolution read it at this Connect — every
  // rider and every redial ride the same reading.
  const hold = oracleResolution !== null ? oracleResolution.held : (options.held ?? null);
  let heldBack: ExecutedHeldBack | undefined;
  // The hooks' `oh.variables.get` / `oh.vault.get` read this same
  // resolution — On message and After close through this scope (a code
  // they read is no wire usage); the pre-wire hooks through their
  // batch's (below).
  const scriptScope = createScriptVariableScope(resolution);
  // The workspace trust list rides every dial and reconnect alike —
  // the pin the scope resolved against, else the runtime-Active one.
  const trustedRootsPem = getTrustAnchorsForSend(options.workspaceId ?? peekActiveWorkspaceId())?.pems;

  // The Connect-time pre-pass: the entity's own strings name the
  // secret-manager entries this session resolves now — a provider may
  // prompt; nothing the session never references is asked. A rider's
  // own names are asked at the rider.
  await prepare(collectTemplateStringsDeep(request));
  const unresolved: UnresolvedReferences = new Map();
  // Connect's TOTP batch: every code the CONNECT carries — the
  // templates' here, a Before connect level's reads through
  // `connectScope` — gated before the first dial, recorded on the
  // accepting CONNACK (a dial the broker never accepted burned
  // nothing). A reconnect redials Connect's resolved strings: nothing
  // new to gate or record.
  const connectTotp = totp.tracker();
  const connectScope = connectTotp !== null ? createScriptVariableScope(resolution, connectTotp) : undefined;
  const resolveStr = (s: string): string => resolveWith(s, unresolved, connectTotp);
  // The settings knobs cascade over the ancestor chain — the request's
  // own defined knob wins, an absent one reads the nearest ancestor
  // that sets it (THE core rule; the injected chain serves page realms
  // whose oracle mirrors are empty). Every knob below reads the
  // EFFECTIVE value; the ancestor-supplied ones stamp the snapshot. A
  // held session whose resolution reads a vault names no entry of it by
  // a setting (`leaf-hold.ts`); an injected resolution reads none, held
  // or not, and its settings stay as resolved.
  const { settings: effective, attribution: inheritedSettings } = resolveRequestSettings(
    'mqtt',
    request,
    options.workspaceId,
    options.settingsChain,
  );
  const { settings, entries: entriesNotRead } = settingsUnderHold(
    oracleResolution !== null && hold !== null,
    effective,
  );

  const version: MqttProtocolVersion =
    request.protocolVersion === '3.1.1' ? MQTT_PROTOCOL_VERSIONS.v311 : MQTT_PROTOCOL_VERSIONS.v5;
  const v5 = version === MQTT_PROTOCOL_VERSIONS.v5;

  const url = resolveStr(request.url).trim();
  // Blank client id = generated per connect (session resumption needs
  // a stable one — the Settings help copy carries that interaction).
  const configuredClientId = resolveStr(request.clientId ?? '').trim();
  // The client id the LAST dial's CONNECT carried — a Before connect
  // hook may rename it per dial; the open frame and snapshot read it.
  const generatedClientId = configuredClientId !== '' ? null : `oh-${generateUid()}${generateUid()}`;
  let clientId = generatedClientId ?? configuredClientId;

  // Session credential (Basic — the MQTT mask's whole set) — the
  // request's own subset config, or Inherit resolved over the ancestor
  // pool chain (THE core rule; the injected chain serves page realms
  // whose oracle mirrors are empty). A resolved type outside the mask
  // fails the Connect by NAME — never a silent none. Fields resolve
  // with the other Connect-time templates; an empty resolved field
  // reads as absent (partial configs stay saveable — the WS bearer
  // posture). The password travels verbatim (no trim — spaces are
  // legal); a 3.1.1 password-sans-username is rejected by the
  // encode-strict codec and surfaces as the CONNECT compose error.
  const sessionAuth = resolveSessionAuth(
    'mqtt',
    { uid: request.uid, path: request.path, url, auth: request.auth },
    options.workspaceId,
    options.authChain,
  );
  const authAttribution = sessionAuth.attribution;
  // Every settle path stamps the resolve-time attributions — the auth
  // the session applied, the settings an ancestor supplied, the
  // Connect-time references the session carried as written, and what a
  // held session went without.
  const withAttribution = (snapshot: ExecutedMqttSnapshot): ExecutedMqttSnapshot => {
    const sentAsWritten = sentAsWrittenAttribution(unresolved, hold?.took);
    return {
      ...snapshot,
      ...(authAttribution !== undefined ? { auth: authAttribution } : {}),
      ...(inheritedSettings !== undefined ? { inheritedSettings } : {}),
      ...(sentAsWritten !== undefined ? { sentAsWritten } : {}),
      ...(heldBack !== undefined ? { heldBack } : {}),
    };
  };
  if (sessionAuth.refusal !== null) return withAttribution(errorMqttSnapshot(sessionAuth.refusal));
  // The hooks' chains compose here — only where a host runs scripts —
  // so a held session's one seat (`session-hold.ts`) takes them: no
  // hook runs, and every settle below says so. The MQTT mask admits no
  // credential a dial mints, so there is no token to leave unread.
  const session = sessionUnderHold(
    hold,
    options.scriptHost !== undefined ? mqttScriptChains(request, options) : null,
    null,
    entriesNotRead,
  );
  const scriptChains = session.chains;
  heldBack = session.heldBack;
  const appliedAuth = sessionAuth.auth.disabled === true ? null : sessionAuth.auth;
  const basicAuth = appliedAuth?.type === 'basic' ? appliedAuth : null;
  const authUsername = basicAuth !== null ? resolveStr(basicAuth.username).trim() : '';
  const authPassword = basicAuth !== null ? resolveStr(basicAuth.password) : '';

  // CONNECT-level user properties + the 5.0 connect knobs — applied on
  // 5.0 sessions only (the disabled-honest lens; the editor keeps the
  // surfaces inert on 3.1.1).
  const connectUserProps = v5
    ? request.userProperties
        .filter((row) => row.enabled !== false && row.key.trim() !== '')
        .map((row) => ({ key: resolveStr(row.key), value: resolveStr(row.value) }))
    : [];
  // The scalar CONNECT properties — the user-property pairs join at
  // the dial (a Before connect hook may edit them per dial).
  const connectScalarProperties: MqttProperties = {
    ...(v5 && settings.sessionExpiryInterval !== undefined
      ? { sessionExpiryInterval: settings.sessionExpiryInterval }
      : {}),
    ...(v5 && settings.receiveMaximum !== undefined ? { receiveMaximum: settings.receiveMaximum } : {}),
    ...(v5 && settings.maximumPacketSize !== undefined ? { maximumPacketSize: settings.maximumPacketSize } : {}),
    ...(v5 && settings.topicAliasMaximum !== undefined ? { topicAliasMaximum: settings.topicAliasMaximum } : {}),
    ...(v5 && settings.requestResponseInformation === true ? { requestResponseInformation: 1 } : {}),
    ...(v5 && settings.requestProblemInformation === false ? { requestProblemInformation: 0 } : {}),
  };

  // The will registers on CONNECT — a topic makes it exist on the wire
  // (the entity may hold a block without one: what the user typed is
  // saved, and it is sent once a topic names it); its payload decodes
  // per its authored ENCODING pre-wire.
  let will: MqttWill | undefined;
  if (request.lastWill !== undefined && request.lastWill.topic.trim() !== '') {
    const willTopic = resolveStr(request.lastWill.topic).trim();
    const willPayload = decodeComposePayload(resolveStr(request.lastWill.payload), request.lastWill.format);
    if (!willPayload.ok) return withAttribution(errorMqttSnapshot(`Last will: ${willPayload.error}`));
    const willProps: MqttProperties = {
      ...(v5 ? (wireMessageProperties(request.lastWill.properties, resolveStr) ?? {}) : {}),
      ...(v5 && request.lastWill.willDelayInterval !== undefined
        ? { willDelayInterval: request.lastWill.willDelayInterval }
        : {}),
    };
    will = {
      topic: willTopic,
      payload: willPayload.bytes,
      qos: request.lastWill.qos ?? 0,
      retain: request.lastWill.retain ?? false,
      ...(Object.keys(willProps).length > 0 ? { properties: willProps } : {}),
    };
  }

  // Enabled subscription rows SUBSCRIBE at open — filters resolved at
  // Connect; the 5.0 per-row options apply on 5.0 sessions only. Each
  // row remembers the filter it went up with: a live toggle off names
  // the row, and the UNSUBSCRIBE carries that filter — never a
  // re-resolution of the row's template.
  const openRows = request.topics.filter((row) => row.subscribe !== false && row.topicFilter.trim() !== '');
  const openSubscriptions: SubscribeEntry[] = [];
  const openRowFilters = new Map<string, string>();
  for (const row of openRows) {
    const userProperties = v5 ? wireSubscribeUserProps(row.userProperties, resolveStr) : undefined;
    const entry: SubscribeEntry = {
      subscription: {
        topicFilter: resolveStr(row.topicFilter).trim(),
        qos: row.qos ?? 0,
        ...(v5 && row.noLocal !== undefined ? { noLocal: row.noLocal } : {}),
        ...(v5 && row.retainAsPublished !== undefined ? { retainAsPublished: row.retainAsPublished } : {}),
        ...(v5 && row.retainHandling !== undefined ? { retainHandling: row.retainHandling } : {}),
      },
      ...(v5 && row.subscriptionId !== undefined ? { subscriptionId: row.subscriptionId } : {}),
      ...(userProperties !== undefined ? { userProperties } : {}),
    };
    openSubscriptions.push(entry);
    openRowFilters.set(row.uid, entry.subscription.topicFilter);
  }

  // The gate — one rule by reason, the HTTP send's: a secret manager's
  // typed failure refuses the dial; every other miss rides as written
  // and the snapshot names it.
  if (batchRefusesSend(unresolved.values())) {
    return withAttribution(errorMqttSnapshot(unresolvedReferencesMessage(UNRESOLVED_REQUEST_LEAD, unresolved)));
  }
  if (url === '') return withAttribution(errorMqttSnapshot('URL is empty'));
  if (!/^(mqtts?|wss?):\/\//i.test(url)) {
    return withAttribution(errorMqttSnapshot('The URL must start with mqtt://, mqtts://, ws:// or wss://.'));
  }

  const keepAlive = settings.keepAlive ?? DEFAULT_KEEP_ALIVE_S;
  const autoReconnect = settings.autoReconnect === true;
  const reconnectPeriodMs = settings.reconnectPeriodMs ?? DEFAULT_RECONNECT_PERIOD_MS;
  const reconnectMaxAttempts = settings.reconnectMaxAttempts;
  const reconnectBackoff = settings.reconnectBackoff !== false;
  const reconnectJitter = options.reconnectJitter ?? Math.random;
  // The client-certificate pair resolves against the vault the oracle
  // scope carries; a host-injected resolution has no vault, so the ref
  // passes through bare and the transport fails the dial loudly.
  const tlsPolicy = sessionTlsPolicy({
    request: settings,
    trustedRootsPem,
    vault: oracleResolution?.vault,
    resolve: resolveStr,
  });
  const dialPolicy = sessionDialPolicy(settings, oracleResolution?.vault);
  const alpnProtocol = settings.alpnProtocol !== undefined ? resolveStr(settings.alpnProtocol).trim() : '';
  // ── Script hooks — mounted only where a host runs scripts AND some
  // level carries one; a scriptless session never touches the plane.
  const scriptHost = scriptChains !== null && hasSessionScriptChains(scriptChains) ? options.scriptHost : undefined;

  // ── The live session on the sendId spine ──
  return new Promise<ExecutedMqttSnapshot>((resolveRaw) => {
    const resolve = (snapshot: ExecutedMqttSnapshot): void => resolveRaw(withAttribution(snapshot));
    const emitter =
      options.emitStreamEvent !== undefined ? createMqttStreamEmitter(options.sendId, options.emitStreamEvent) : null;
    const controller = new AbortController();
    let stopped = false;
    /** The session opened at least once — the outcome is `connected`
     *  however the (last) connection later ended. */
    let opened = false;
    /** The transport reached the broker (socket up, CONNECT sent) —
     *  even when no CONNACK ever arrived. */
    let socketConnected = false;
    let connack: ExecutedMqttSnapshot['connack'] = null;
    let refusalMessage: string | null = null;
    let end: ExecutedMqttEnd = null;
    let proxyRoute: ExecutedProxyRoute | undefined;
    let reconnectRefused: ExecutedMqttSnapshot['reconnectRefused'];
    let reconnectExhausted: ExecutedMqttSnapshot['reconnectExhausted'];
    let settled = false;
    const events: ExecutedMqttEvent[] = [];
    let capturedBytes = 0;
    let droppedMessages = 0;
    const startedAt = performance.now();

    // ── Reconnect plane ──
    // 0 while the first connection is up; the attempt number once a
    // dropped connection put auto-reconnect in charge. The wait timer
    // is armed between attempts; Stop / Disconnect clear it and settle
    // — nothing is on the wire then, so the end reads Stopped.
    let reconnectAttempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    /** Fire the armed attempt ahead of its wait — set while the timer
     *  is armed, the `reconnectMqttSessionNow` rider's hook. */
    let fireReconnectNow: (() => void) | null = null;
    /** The filters the session wants subscribed RIGHT NOW — the open
     *  rows, then every live toggle applied in order — replayed onto a
     *  reconnected connection whose CONNACK kept no session. */
    const desiredSubscriptions = new Map<string, SubscribeEntry>();
    for (const entry of openSubscriptions) desiredSubscriptions.set(entry.subscription.topicFilter, entry);
    /** The filter each Topics row went up with, by row uid — the open
     *  rows, then every live toggle on. A toggle off unsubscribes what
     *  the row subscribed. */
    const subscribedRowFilters = new Map(openRowFilters);

    // The outbound QoS 1/2 ledger is SESSION state: it survives a
    // redial so a kept session sees its unacked PUBLISHes again, and
    // the allocator never hands their ids to a new publish meanwhile.
    const outboundQos = new Map<number, PendingPublish>();
    /** A publish still waiting for the broker learns none will answer. */
    const failAckedPublishes = (failure: string): void => {
      for (const pending of outboundQos.values()) {
        const { acked } = pending;
        pending.acked = undefined;
        acked?.({ failure });
      }
    };

    // The observer's ready fact: the SUBSCRIBE packets the first
    // connection sent as it opened and the broker has not answered yet.
    // Counted here — only the driver knows how many packets the rows
    // rode, and a Before connect hook may have replaced the rows.
    const { observer } = options;
    let openSubscribes: {
      waiting: Set<string>;
      grants: ExecutedMqttGrant[];
      unsent: Array<{ topicFilters: string[]; error: string }>;
    } | null = null;
    const reportReadyOnceAnswered = (): void => {
      if (openSubscribes === null || openSubscribes.waiting.size > 0 || connack === null) return;
      const { grants, unsent } = openSubscribes;
      openSubscribes = null;
      const held = heldWhileOpen(hold, heldBack, sentAsWrittenAttribution(unresolved, hold?.took));
      observer?.ready({
        sessionPresent: connack.sessionPresent,
        clientId,
        ...(clientId === generatedClientId ? { clientIdGenerated: true } : {}),
        ...(settings.cleanStart === false ? { keptSession: true } : {}),
        grants,
        unsent,
        ...(held !== undefined ? { held } : {}),
      });
    };

    // ── Per-connection state — reset on every (re)dial ──
    /** THIS connection's CONNACK accepted. */
    let attemptOpened = false;
    let writer: MqttStreamWriter | null = null;
    let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
    // The incremental decoder both wire families feed — packets span
    // TCP chunks AND WebSocket frames (the ratified fork-2 posture).
    let decoder = createMqttStreamDecoder(version);
    // Packet-id space shared across PUBLISH/SUBSCRIBE/UNSUBSCRIBE —
    // one 16-bit allocator skipping ids still awaiting an ack.
    let nextPacketId = 0;
    let pendingSubAcks = new Map<
      string,
      { filters: string[]; resolveAck?: (reasonCode: number | null, failure?: string) => void }
    >();
    let inboundQos2 = new Set<number>();
    // Inbound topic aliases (5.0): a PUBLISH naming both a topic and an
    // alias binds them; a later alias-only PUBLISH resolves through the
    // binding so the capture records the real topic, never the number.
    let inboundTopicAliases = new Map<number, string>();

    const clearConnectionTimers = (): void => {
      if (keepAliveTimer !== null) clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    };
    const clearReconnectTimer = (): void => {
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      reconnectTimer = null;
      fireReconnectNow = null;
    };
    /** A rider still waiting on a broker ack settles honestly instead
     *  of hanging past the connection — `failure` names why when the
     *  session itself goes on (a dropped connection). */
    const failPendingAcks = (failure?: string): void => {
      for (const pending of pendingSubAcks.values()) pending.resolveAck?.(null, failure);
      pendingSubAcks.clear();
    };
    const resetConnectionState = (): void => {
      attemptOpened = false;
      writer = null;
      clearConnectionTimers();
      decoder = createMqttStreamDecoder(version);
      nextPacketId = 0;
      pendingSubAcks = new Map();
      inboundQos2 = new Set();
      inboundTopicAliases = new Map();
    };

    const allocPacketId = (): number => {
      do {
        nextPacketId = (nextPacketId % 0xffff) + 1;
      } while (
        outboundQos.has(nextPacketId) ||
        pendingSubAcks.has(`s${nextPacketId}`) ||
        pendingSubAcks.has(`u${nextPacketId}`)
      );
      return nextPacketId;
    };

    const record = (event: ExecutedMqttEvent, byteLength: number): void => {
      events.push(event);
      capturedBytes += byteLength;
      while (events.length > 0 && (capturedBytes > MAX_CAPTURE_BYTES || events.length > MAX_CAPTURE_EVENTS)) {
        const rolled = events.shift();
        if (rolled === undefined) break;
        if (rolled.kind === 'message') capturedBytes -= byteLengthOfBase64(rolled.payloadBase64);
        droppedMessages += 1;
      }
    };
    /** Record a byte-less lifecycle fact and emit it live. */
    const recordFact = (event: Exclude<ExecutedMqttEvent, { kind: 'message' }>): void => {
      record(event, 0);
      emitter?.item({ ...event, atMs: Date.now() });
    };
    // The capture counts both directions — the After close record's
    // facts (rolled-off events included).
    let published = 0;
    let received = 0;
    // The script plane — every hook's mark lands on the event log at
    // its current position like any other session fact.
    const scripts =
      scriptHost !== undefined && scriptChains !== null
        ? createMqttScriptPlane({
            sessionId: options.sendId,
            host: scriptHost,
            chains: scriptChains,
            scope: scriptScope,
            recordMark: recordFact,
          })
        : null;
    /** Record an outbound PUBLISH that reached the wire and emit it live. */
    const recordPublished = (
      packet: PendingPublish['packet'],
      secret = false,
      sentAsWritten?: SentAsWrittenReference[],
    ): void => {
      published += 1;
      const payloadBase64 = encodeBase64Bytes(packet.payload);
      const fact = {
        kind: 'message' as const,
        direction: 'up' as const,
        topic: packet.topic,
        payloadBase64,
        qos: packet.qos,
        retain: packet.retain,
        dup: packet.dup,
        ...(secret ? { secret: true as const } : {}),
        ...(sentAsWritten !== undefined ? { sentAsWritten } : {}),
      };
      record(fact, packet.payload.byteLength);
      emitter?.item({ ...fact, atMs: Date.now() });
    };
    /** The broker kept the session across a redial: every PUBLISH still
     *  awaiting its ack goes out again with DUP set, in id order — a
     *  PUBREL alone for an id the broker already PUBREC'd. */
    const retransmitPending = (): void => {
      for (const packetId of [...outboundQos.keys()].sort((a, b) => a - b)) {
        const pending = outboundQos.get(packetId);
        if (pending === undefined) continue;
        if (pending.pubrecd) {
          sendPacket({ type: 'pubrel', packetId, reasonCode: null });
          continue;
        }
        const packet = { ...pending.packet, dup: true };
        if (sendPacket(packet) !== null) continue;
        pending.packet = packet;
        recordPublished(packet, pending.secret === true);
      }
    };

    const unregisterSend = registerActiveSend(options.sendId, () => {
      stopped = true;
      controller.abort();
      // Between attempts nothing is dialing — the abort has no socket
      // to settle through, so settle here.
      if (reconnectTimer !== null) {
        clearReconnectTimer();
        settle();
      }
    });
    let unregisterSession: (() => void) | null = null;

    const settle = (errorMessage?: string, hint?: TrustCertificateErrorHint, advice?: string): void => {
      if (settled) return;
      settled = true;
      clearConnectionTimers();
      clearReconnectTimer();
      unregisterSend();
      unregisterSession?.();
      failPendingAcks();
      failAckedPublishes('The session ended before the broker acknowledged the publish.');
      observer?.ended({ end, stopped, ...(errorMessage !== undefined ? { error: errorMessage } : {}) });
      const durationMs = Math.round(performance.now() - startedAt);
      // The record settles once the After close hook has run (a session
      // that opened) and every queued hook landed its mark — the end
      // frame and the snapshot's `scripts` record follow them.
      const finish = (): void => {
        emitter?.end();
        const scriptsRecord = scripts?.summary();
        scripts?.end();
        const withScripts = (snapshot: ExecutedMqttSnapshot): ExecutedMqttSnapshot =>
          scriptsRecord !== undefined ? { ...snapshot, scripts: scriptsRecord } : snapshot;
        if (!opened) {
          // A user-initiated end (Stop-abort, or the header's Cancel
          // riding the clean-close rider — the pre-open close() stamps
          // `end.by = 'client'`) settles as the ABORTED outcome, not a
          // failure. A broker refusal stays a refusal even when the
          // user also cancelled. The Before connect marks a pre-open
          // session recorded ride its event log.
          const aborted = refusalMessage === null && (stopped || end?.by === 'client');
          resolve(
            withScripts({
              outcome: aborted
                ? { kind: 'aborted' }
                : {
                    kind: 'failed',
                    error: refusalMessage ?? errorMessage ?? 'The session ended before it opened.',
                    ...(refusalMessage === null && advice !== undefined ? { advice } : {}),
                    ...(refusalMessage === null && hint !== undefined ? { hint } : {}),
                  },
              connack,
              clientId,
              events,
              droppedMessages,
              // An abort that tore down an ESTABLISHED broker socket keeps
              // its end record — the disconnect is a real event to log; a
              // cancel before the socket ever came up carries none.
              end: aborted && socketConnected && end !== null ? end : null,
              durationMs,
            }),
          );
          return;
        }
        resolve(
          withScripts({
            outcome: { kind: 'connected' },
            connack,
            clientId,
            events,
            droppedMessages,
            end,
            ...(stopped ? { stopped: true } : {}),
            ...(reconnectRefused !== undefined ? { reconnectRefused } : {}),
            ...(reconnectExhausted !== undefined ? { reconnectExhausted } : {}),
            durationMs,
            ...(proxyRoute !== undefined ? { proxyRoute } : {}),
          }),
        );
      };
      if (scripts === null || !opened) {
        finish();
        return;
      }
      void scripts
        .afterClose({
          end,
          connack: connack === null ? null : { sessionPresent: connack.sessionPresent, reasonCode: connack.reasonCode },
          stopped,
          published,
          received,
          droppedMessages,
          durationMs,
        })
        .then(finish, finish);
    };

    /** Encode one packet against the session's version and write it —
     *  a failure reports as the returned string, never a throw. */
    const sendPacket = (packet: MqttPacket): string | null => {
      if (writer === null || settled) return 'The session is not open.';
      const encoded = encodeMqttPacket(packet, version);
      if (!encoded.ok) return encoded.error;
      writer.write(encoded.bytes);
      return null;
    };

    const subscribeBatch = (
      batch: SubscribeEntry[],
      resolveAck?: (reasonCode: number | null, failure?: string) => void,
    ): string | null => {
      if (batch.length === 0) return null;
      const packetId = allocPacketId();
      // Packet-level 5.0 properties come off the batch head — the
      // open-time split guarantees an entry carrying any is alone.
      const properties: MqttProperties = {
        ...(batch[0].subscriptionId !== undefined ? { subscriptionIdentifiers: [batch[0].subscriptionId] } : {}),
        ...(batch[0].userProperties !== undefined ? { userProperties: batch[0].userProperties } : {}),
      };
      const error = sendPacket({
        type: 'subscribe',
        packetId,
        subscriptions: batch.map((entry) => entry.subscription),
        ...(Object.keys(properties).length > 0 ? { properties } : {}),
      });
      if (error !== null) return error;
      pendingSubAcks.set(`s${packetId}`, {
        filters: batch.map((entry) => entry.subscription.topicFilter),
        ...(resolveAck !== undefined ? { resolveAck } : {}),
      });
      return null;
    };

    /** SUBSCRIBE a set of entries the way the open-time rows ride:
     *  rows without packet-level 5.0 properties share ONE packet
     *  (grants positional per row); a row carrying a Subscription
     *  Identifier or User Properties needs its own packet (those are
     *  per-SUBSCRIBE, not per-row). */
    const subscribeEntries = (entries: SubscribeEntry[]): Array<{ topicFilters: string[]; error: string }> => {
      const ridesAlone = (entry: SubscribeEntry): boolean =>
        entry.subscriptionId !== undefined || entry.userProperties !== undefined;
      const unsent: Array<{ topicFilters: string[]; error: string }> = [];
      const send = (batch: SubscribeEntry[]): void => {
        const error = subscribeBatch(batch);
        if (error !== null) unsent.push({ topicFilters: batch.map((entry) => entry.subscription.topicFilter), error });
      };
      send(entries.filter((entry) => !ridesAlone(entry)));
      for (const entry of entries.filter(ridesAlone)) send([entry]);
      return unsent;
    };

    const startKeepAlive = (): void => {
      if (keepAlive <= 0) return;
      keepAliveTimer = setInterval(() => {
        sendPacket({ type: 'pingreq' });
      }, keepAlive * 1000);
    };

    /** A dropped connection auto-reconnect may heal: a severed socket,
     *  a keep-alive death, or a broker DISCONNECT — except Session
     *  taken over (0x8E), where redialing would only fight the other
     *  client for the id. */
    const reconnectable = (endRecord: ExecutedMqttEnd): endRecord is Exclude<ExecutedMqttEnd, { by: 'client' }> =>
      endRecord === null || (endRecord.by === 'broker' && endRecord.reasonCode !== 0x8e);

    // `remainingLength` is the frame's Remaining Length as the stream
    // decoder observed it — a framing fact the CONNACK capture records.
    const handlePacket = (packet: MqttPacket, remainingLength: number): void => {
      switch (packet.type) {
        case 'connack': {
          if (attemptOpened) return;
          const refusal = connackRefusalMessage(packet.reasonCode, version);
          if (reconnectAttempt > 0) {
            // A reconnect attempt's CONNACK — a refusal ends the loop
            // (an auth or protocol refusal never heals by redialing);
            // an acceptance is the new connection's fact row, and the
            // broker says whether it kept the subscriptions.
            if (refusal !== null) {
              reconnectRefused = { attempt: reconnectAttempt, error: refusal };
              writer?.end();
              return;
            }
            attemptOpened = true;
            end = null;
            // A fresh session cannot ack what the last one left in
            // flight — the pending PUBLISHes drop, and the row says
            // how many.
            const dropped = packet.sessionPresent ? 0 : outboundQos.size;
            if (!packet.sessionPresent) {
              failAckedPublishes(
                'The broker kept no session across the reconnect, so the publish was never acknowledged.',
              );
              outboundQos.clear();
            }
            recordFact({
              kind: 'reconnected',
              attempt: reconnectAttempt,
              sessionPresent: packet.sessionPresent,
              reasonCode: packet.reasonCode,
              remainingLength,
              ...(dropped > 0 ? { dropped } : {}),
            });
            if (packet.sessionPresent) retransmitPending();
            else subscribeEntries([...desiredSubscriptions.values()]);
            startKeepAlive();
            return;
          }
          connack = { sessionPresent: packet.sessionPresent, reasonCode: packet.reasonCode, remainingLength };
          if (refusal !== null) {
            // The refusal reason IS the classified pre-open error —
            // verbatim; the broker closes, and so do we.
            refusalMessage = refusal;
            writer?.end();
            return;
          }
          opened = true;
          attemptOpened = true;
          // The CONNECT carried Connect's codes — the record.
          if (connectTotp !== null) totp.record(connectTotp.used);
          const held = heldWhileOpen(hold, heldBack, sentAsWrittenAttribution(unresolved, hold?.took));
          emitter?.open({
            sessionPresent: packet.sessionPresent,
            reasonCode: packet.reasonCode,
            remainingLength,
            clientId,
            ...(proxyRoute !== undefined ? { proxyRoute } : {}),
            ...(held !== undefined ? { held } : {}),
          });
          const unsent = subscribeEntries(dialSubscriptions);
          if (observer !== undefined) {
            openSubscribes = { waiting: new Set(pendingSubAcks.keys()), grants: [], unsent };
            reportReadyOnceAnswered();
          }
          startKeepAlive();
          return;
        }
        case 'publish': {
          // Inbound QoS 2 runs the full exactly-once handshake: a
          // redelivery of an id still awaiting PUBREL answers PUBREC
          // again without double-recording.
          if (packet.qos === 2 && packet.packetId !== null) {
            const duplicate = inboundQos2.has(packet.packetId);
            sendPacket({ type: 'pubrec', packetId: packet.packetId, reasonCode: null });
            if (duplicate) return;
            inboundQos2.add(packet.packetId);
          } else if (packet.qos === 1 && packet.packetId !== null) {
            sendPacket({ type: 'puback', packetId: packet.packetId, reasonCode: null });
          }
          const alias = packet.properties?.topicAlias;
          let topic = packet.topic;
          if (alias !== undefined) {
            if (topic !== '') inboundTopicAliases.set(alias, topic);
            else topic = inboundTopicAliases.get(alias) ?? '';
          }
          const payloadBase64 = encodeBase64Bytes(packet.payload);
          received += 1;
          record(
            {
              kind: 'message',
              direction: 'down',
              topic,
              payloadBase64,
              qos: packet.qos,
              retain: packet.retain,
              dup: packet.dup,
            },
            packet.payload.byteLength,
          );
          observer?.message({
            position: events.length + droppedMessages - 1,
            atMs: Date.now(),
            topic,
            payload: packet.payload,
            qos: packet.qos,
            retain: packet.retain,
            dup: packet.dup,
            ...(packet.properties !== undefined ? { properties: packet.properties } : {}),
          });
          emitter?.item({
            kind: 'message',
            direction: 'down',
            topic,
            payloadBase64,
            qos: packet.qos,
            retain: packet.retain,
            dup: packet.dup,
            atMs: Date.now(),
          });
          // On message runs AFTER the capture, off the same packet,
          // queued behind the session's earlier hooks — the capture
          // never waits for it.
          if (scripts !== null) {
            const properties = inboundScriptProperties(packet.properties);
            scripts.onMessage({
              direction: 'down',
              topic,
              payloadBase64,
              text: decodeUtf8Text(packet.payload),
              qos: packet.qos,
              retain: packet.retain,
              dup: packet.dup,
              ...(properties !== undefined ? { properties } : {}),
              index: events.length + droppedMessages - 1,
            });
          }
          return;
        }
        case 'pubrel': {
          inboundQos2.delete(packet.packetId);
          sendPacket({ type: 'pubcomp', packetId: packet.packetId, reasonCode: null });
          return;
        }
        case 'puback': {
          const pending = outboundQos.get(packet.packetId);
          if (pending?.packet.qos !== 1) return;
          outboundQos.delete(packet.packetId);
          pending.acked?.({ reasonCode: packet.reasonCode });
          return;
        }
        case 'pubrec': {
          const pending = outboundQos.get(packet.packetId);
          if (pending?.packet.qos !== 2) return;
          // A PUBREC that refuses ends the flow: the broker holds no
          // state for the id, so no PUBREL follows (spec 4.3.3).
          if (packet.reasonCode !== null && packet.reasonCode >= 0x80) {
            outboundQos.delete(packet.packetId);
            pending.acked?.({ reasonCode: packet.reasonCode });
            return;
          }
          pending.pubrecd = true;
          sendPacket({ type: 'pubrel', packetId: packet.packetId, reasonCode: null });
          return;
        }
        case 'pubcomp': {
          const pending = outboundQos.get(packet.packetId);
          if (pending?.packet.qos !== 2) return;
          outboundQos.delete(packet.packetId);
          pending.acked?.({ reasonCode: packet.reasonCode });
          return;
        }
        case 'suback': {
          const key = `s${packet.packetId}`;
          const pending = pendingSubAcks.get(key);
          if (pending === undefined) return;
          pendingSubAcks.delete(key);
          const grants = pending.filters.map((topicFilter, index) => ({
            topicFilter,
            reasonCode: packet.reasonCodes[index] ?? 0x80,
          }));
          recordFact({ kind: 'subscribed', grants });
          pending.resolveAck?.(grants[0]?.reasonCode ?? null);
          if (openSubscribes?.waiting.delete(key) === true) {
            openSubscribes.grants.push(...grants);
            reportReadyOnceAnswered();
          }
          return;
        }
        case 'unsuback': {
          const pending = pendingSubAcks.get(`u${packet.packetId}`);
          if (pending === undefined) return;
          pendingSubAcks.delete(`u${packet.packetId}`);
          recordFact({ kind: 'unsubscribed', topicFilters: pending.filters });
          pending.resolveAck?.(packet.reasonCodes[0] ?? null);
          return;
        }
        case 'disconnect': {
          // Broker-initiated DISCONNECT — reason verbatim; the client
          // closes the connection per spec and the settle follows the
          // socket.
          if (end === null) end = { by: 'broker', reasonCode: packet.reasonCode };
          writer?.end();
          return;
        }
        // PINGRESP absorbs; a broker never sends PINGREQ/SUBSCRIBE/…
        // toward a client — read-tolerantly ignored.
        default:
          return;
      }
    };

    /** Arm the wait before the next attempt; `error` is the attempt
     *  just failed, carried onto the next attempt's row. A spent
     *  attempt cap ends the loop instead — the session settles with
     *  the attempts dialed and that last failure. */
    const scheduleReconnect = (attempt: number, error?: string): void => {
      if (reconnectMaxAttempts !== undefined && attempt > reconnectMaxAttempts) {
        reconnectExhausted = { attempts: attempt - 1, ...(error !== undefined ? { error } : {}) };
        settle();
        return;
      }
      reconnectAttempt = attempt;
      const delayMs = reconnectDelayMs(reconnectPeriodMs, attempt, reconnectBackoff, reconnectJitter());
      const armedAt = Date.now();
      // The wait ran out, or the user cut it short: the same attempt
      // dials either way — the row states the wait actually sat
      // through, and the cap is only consulted when a NEXT attempt is
      // armed.
      const fire = (forced: boolean): void => {
        clearReconnectTimer();
        if (settled) return;
        recordFact({
          kind: 'reconnecting',
          attempt,
          delayMs: forced ? Math.max(0, Date.now() - armedAt) : delayMs,
          ...(error !== undefined ? { error } : {}),
          ...(forced ? { forced: true } : {}),
        });
        dial();
      };
      reconnectTimer = setTimeout(() => fire(false), delayMs);
      fireReconnectNow = () => fire(true);
    };

    /** The byte stream ended — decide between the reconnect loop and
     *  the settle. */
    const onStreamEnd = (error?: Error): void => {
      if (settled) return;
      const wasOpen = attemptOpened;
      const dialingAgain = reconnectAttempt > 0;
      if (stopped) {
        settle(
          error?.message,
          error instanceof MqttTransportError ? error.hint : undefined,
          error instanceof MqttTransportError ? error.advice : undefined,
        );
        return;
      }
      if (wasOpen && autoReconnect && reconnectable(end)) {
        // The connection dropped under an open session without the
        // client asking — its end is a fact row, then the loop starts.
        failPendingAcks('The connection dropped before the broker answered.');
        resetConnectionState();
        recordFact({ kind: 'lost', end });
        scheduleReconnect(1);
        return;
      }
      if (dialingAgain && !wasOpen && reconnectRefused === undefined) {
        // A reconnect attempt failed before it opened — the classified
        // dial failure rides the next attempt's row; the loop goes on
        // until the broker is back or the user ends the session.
        resetConnectionState();
        scheduleReconnect(reconnectAttempt + 1, error?.message ?? 'The connection closed before the session opened.');
        return;
      }
      settle(
        error?.message,
        error instanceof MqttTransportError ? error.hint : undefined,
        error instanceof MqttTransportError ? error.advice : undefined,
      );
    };

    /** The CONNECT fields the LAST dial composed — the entity's values
     *  as the Before connect chain left them (a reconnect re-runs it). */
    let dialUsername = authUsername;
    let dialPassword = authPassword;
    let dialWill = will;
    let dialUserProps = connectUserProps;
    let dialSubscriptions = openSubscriptions;

    /** One dial: run Before connect on the CONNECT as composed (the
     *  entity's values, templates resolved) at EVERY dial — lenient: a
     *  failed level leaves its input as it was — then hand the wire
     *  shape to the transport. A Stop or Disconnect that lands while
     *  the hook is in flight settles Stopped (no socket exists yet). */
    const dial = (): void => {
      void (async () => {
        if (scripts !== null) {
          const input: MqttConnectSnapshot = {
            url,
            protocolVersion: v5 ? '5.0' : '3.1.1',
            clientId,
            username: authUsername,
            password: authPassword,
            will:
              will === undefined
                ? null
                : {
                    topic: will.topic,
                    payloadBase64: encodeBase64Bytes(will.payload),
                    qos: will.qos,
                    retain: will.retain,
                  },
            subscriptions: openSubscriptions.map(scriptSubscription),
            userProperties: connectUserProps.map((p): SessionHeader => ({ key: p.key, value: p.value })),
            attempt: reconnectAttempt,
          };
          const dialScope = reconnectAttempt === 0 ? connectScope : undefined;
          const dialled =
            options.strictBeforeConnect === true
              ? await scripts.beforeConnectStrict(input, dialScope)
              : { kind: 'connect' as const, connect: await scripts.beforeConnect(input, dialScope) };
          if (settled) return;
          if (stopped) {
            settle();
            return;
          }
          if (dialled.kind === 'failed') {
            refusalMessage = `Before connect script failed at ${dialled.at}: ${dialled.message}`;
            settle();
            return;
          }
          const { connect } = dialled;
          clientId = connect.clientId;
          dialUsername = connect.username;
          dialPassword = connect.password;
          // An untouched will keeps the entity's (its 5.0 properties
          // included); a rewritten one carries the script's fields over
          // the entity's will properties; `null` registers none.
          dialWill =
            connect.will === input.will
              ? will
              : connect.will === null
                ? undefined
                : {
                    topic: connect.will.topic,
                    payload: decodeBase64Bytes(connect.will.payloadBase64) ?? new Uint8Array(0),
                    qos: connect.will.qos,
                    retain: connect.will.retain,
                    ...(will?.properties !== undefined ? { properties: will.properties } : {}),
                  };
          dialUserProps = v5 ? connect.userProperties : [];
          if (connect.subscriptions !== input.subscriptions) {
            // The script's list IS the session's wanted set from this
            // dial on — the open rows (and any live toggle before a
            // redial) give way to it.
            dialSubscriptions = connect.subscriptions.map((sub) => subscribeEntryOf(sub, v5));
            desiredSubscriptions.clear();
            for (const entry of dialSubscriptions) desiredSubscriptions.set(entry.subscription.topicFilter, entry);
            subscribedRowFilters.clear();
          }
        }
        if (reconnectAttempt === 0 && connectTotp !== null) {
          // The Connect gate — a code already used inside its window
          // refuses the dial with the HTTP send's wording; the broker
          // would answer the reuse with a refusal anyway.
          const refusal = await totp.refusal(connectTotp.used);
          if (settled) return;
          if (refusal !== null) {
            refusalMessage = refusal;
            settle();
            return;
          }
        }
        const connectProperties: MqttProperties = {
          ...connectScalarProperties,
          ...(dialUserProps.length > 0 ? { userProperties: dialUserProps } : {}),
        };
        writer = options.transport.connect(
          {
            url,
            timeoutMs: settings.timeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS,
            ...tlsPolicy,
            ...dialPolicy,
            ...(alpnProtocol !== '' ? { alpnProtocol } : {}),
          },
          {
            onConnect: (route) => {
              socketConnected = true;
              if (route !== undefined) proxyRoute = route;
              const error = sendPacket({
                type: 'connect',
                clientId,
                cleanStart: settings.cleanStart ?? true,
                keepAlive,
                ...(dialUsername !== '' ? { username: dialUsername } : {}),
                ...(dialPassword !== '' ? { password: new TextEncoder().encode(dialPassword) } : {}),
                ...(dialWill !== undefined ? { will: dialWill } : {}),
                ...(Object.keys(connectProperties).length > 0 ? { properties: connectProperties } : {}),
              });
              if (error !== null) {
                refusalMessage = `The CONNECT packet did not compose: ${error}`;
                controller.abort();
              }
            },
            onData: (chunk) => {
              for (const event of decoder.push(chunk)) {
                if (!event.ok) {
                  // A malformed BODY resynchronizes at the next boundary;
                  // an untrustworthy FIXED HEADER poisons the framing —
                  // nothing more can be read, so the connection tears down.
                  if (event.fatal) {
                    if (!opened) refusalMessage = `The broker sent unreadable data: ${event.error}`;
                    writer?.end();
                    return;
                  }
                  continue;
                }
                handlePacket(event.packet, event.remainingLength);
                if (settled) return;
              }
            },
            onEnd: onStreamEnd,
          },
          controller.signal,
        );
      })();
    };

    dial();

    /** One rider publish. `awaitAck` answers at the broker's
     *  acknowledgement instead of at the write. */
    const publishMessage = async (
      message: MqttPublishWire,
      origin: MqttPublishOrigin,
      awaitAck: boolean,
    ): Promise<MqttAckedPublishResult> => {
      if (settled || !attemptOpened) return { success: false, error: 'The session is not open.' };
      // The rider's pre-pass: a secret-manager entry it names that
      // the session never resolved is asked now (a provider may
      // prompt); a failed one is a new attempt. Only an ask makes the
      // rider wait, and the session may end while the prompt stands.
      const prepared = prepare(collectTemplateStringsDeep(message));
      if (prepared !== null) {
        await prepared;
        if (settled || !attemptOpened) return { success: false, error: 'The session is not open.' };
      }
      // The names side of the redaction law — a rider naming a
      // secret-manager entry publishes its value; the capture is stamped.
      const riderSecret = referencesSecret(collectTemplateStringsDeep(message));
      const sendUnresolved: UnresolvedReferences = new Map();
      // The rider's own TOTP batch — its templates' codes and a Before
      // publish level's reads; gated before the write, recorded after.
      const riderTotp = totp.tracker();
      const riderResolve = (s: string): string => resolveWith(s, sendUnresolved, riderTotp);
      const topic = riderResolve(message.topic).trim();
      const payloadText = riderResolve(message.payload);
      const properties = scriptMessageProperties(message.properties, riderResolve);
      // The rider's gate — the Connect gate's rule: a secret manager's
      // failure refuses the publish; a plain miss rides as written and
      // the answer names it.
      if (batchRefusesSend(sendUnresolved.values())) {
        return { success: false, error: unresolvedReferencesMessage(UNRESOLVED_MESSAGE_LEAD, sendUnresolved) };
      }
      const sentAsWritten = sentAsWrittenAttribution(sendUnresolved, hold?.took);
      // The rider's spelling gates the publish (a malformed base64 /
      // hex compose fails here); the hook then sees ONE byte
      // spelling — text stays text, bytes ride as base64.
      const authored = decodeComposePayload(payloadText, message.format);
      if (!authored.ok) return { success: false, error: authored.error };
      const bytes = message.format === 'base64' || message.format === 'hex';
      let outbound: MqttOutboundMessageSnapshot = {
        direction: 'up',
        topic,
        payload: bytes ? encodeBase64Bytes(authored.bytes) : payloadText,
        format: bytes ? 'base64' : message.format === 'json' ? 'json' : 'text',
        qos: message.qos ?? 0,
        retain: message.retain ?? false,
        ...(properties !== undefined ? { properties } : {}),
        index: events.length + droppedMessages,
      };
      // Before publish — the rider's message only: a script's own
      // publish is already a hook's product and never re-enters.
      if (scripts !== null && origin === 'rider') {
        const outcome = await scripts.beforePublish(
          outbound,
          riderTotp !== null ? createScriptVariableScope(resolution, riderTotp) : undefined,
        );
        if (outcome.kind === 'dropped') {
          return { success: false, error: `Dropped by the Before publish script at ${outcome.by}.` };
        }
        outbound = outcome.message;
        if (settled || !attemptOpened) return { success: false, error: 'The session is not open.' };
      }
      if (riderTotp !== null) {
        // The rider's gate — a code in cooldown refuses THIS publish,
        // the rider's answer like a dropped Before publish.
        const refusal = await totp.refusal(riderTotp.used);
        if (settled || !attemptOpened) return { success: false, error: 'The session is not open.' };
        if (refusal !== null) return { success: false, error: refusal };
      }
      const decoded = decodeComposePayload(outbound.payload, outbound.format);
      if (!decoded.ok) return { success: false, error: decoded.error };
      const wireProperties = v5 ? wireScriptProperties(outbound.properties) : undefined;
      const qos = outbound.qos;
      const packetId = qos > 0 ? allocPacketId() : null;
      const packet: PendingPublish['packet'] = {
        type: 'publish',
        topic: outbound.topic,
        payload: decoded.bytes,
        qos,
        retain: outbound.retain,
        dup: false,
        packetId,
        ...(wireProperties !== undefined ? { properties: wireProperties } : {}),
      };
      const error = sendPacket(packet);
      if (error !== null) return { success: false, error };
      if (riderTotp !== null) totp.record(riderTotp.used);
      if (packetId !== null && qos > 0) {
        outboundQos.set(packetId, { packet, pubrecd: false, ...(riderSecret ? { secret: true as const } : {}) });
      }
      recordPublished(packet, riderSecret, sentAsWritten);
      const answer = { success: true, ...(sentAsWritten !== undefined ? { sentAsWritten } : {}) };
      if (!awaitAck) return answer;
      const sent: MqttSentMessage = {
        position: events.length + droppedMessages - 1,
        atMs: Date.now(),
        topic: packet.topic,
        payload: packet.payload,
        qos,
        retain: packet.retain,
        ...(wireProperties !== undefined ? { properties: wireProperties } : {}),
      };
      const pending = packetId !== null ? outboundQos.get(packetId) : undefined;
      if (pending === undefined) return { ...answer, sent };
      const writtenAt = performance.now();
      return new Promise((resolveAck) => {
        pending.acked = (outcome) => {
          if ('failure' in outcome) {
            resolveAck({ success: false, error: outcome.failure });
          } else if (outcome.reasonCode !== null && outcome.reasonCode >= 0x80) {
            resolveAck({ success: false, error: publishRefusalMessage(outcome.reasonCode) });
          } else {
            resolveAck({ ...answer, sent, ackMs: Math.round(performance.now() - writtenAt) });
          }
        };
      });
    };

    unregisterSession = registerActiveMqttSession(options.sendId, {
      publish: (message, origin = 'rider') => publishMessage(message, origin, false),
      publishAcked: (message) => publishMessage(message, 'rider', true),
      position: () => events.length + droppedMessages,
      setSubscription: async (subscription: MqttSubscriptionWire): Promise<MqttSubscriptionResult> => {
        if (settled || !attemptOpened) return { success: false, error: 'The session is not open.' };
        const ackFor =
          (resolveRider: (result: MqttSubscriptionResult) => void, sentAsWritten?: SentAsWrittenReference[]) =>
          (reasonCode: number | null, failure?: string): void => {
            if (settled || failure !== undefined) {
              resolveRider({ success: false, error: failure ?? 'The session ended before the broker answered.' });
              return;
            }
            resolveRider({
              success: true,
              ...(reasonCode !== null ? { grantCode: reasonCode } : {}),
              ...(sentAsWritten !== undefined ? { sentAsWritten } : {}),
            });
          };
        if (!subscription.subscribe) {
          // A toggle off names the row: the UNSUBSCRIBE carries the
          // filter the row went up with. Nothing resolves and no TOTP
          // batch runs — the code was the SUBSCRIBE's usage.
          const topicFilter = subscribedRowFilters.get(subscription.rowUid);
          if (topicFilter === undefined) return { success: false, error: 'The row is not subscribed on this session.' };
          return new Promise((resolveRider) => {
            const packetId = allocPacketId();
            const error = sendPacket({ type: 'unsubscribe', packetId, topicFilters: [topicFilter] });
            if (error !== null) {
              resolveRider({ success: false, error });
              return;
            }
            subscribedRowFilters.delete(subscription.rowUid);
            desiredSubscriptions.delete(topicFilter);
            pendingSubAcks.set(`u${packetId}`, { filters: [topicFilter], resolveAck: ackFor(resolveRider) });
          });
        }
        // The rider's pre-pass — the publish rider's law.
        const prepared = prepare(collectTemplateStringsDeep(subscription));
        if (prepared !== null) {
          await prepared;
          if (settled || !attemptOpened) return { success: false, error: 'The session is not open.' };
        }
        const sendUnresolved: UnresolvedReferences = new Map();
        // The rider's own TOTP batch — a code in the filter or a
        // subscribe user property; gated before the write, recorded after.
        const riderTotp = totp.tracker();
        const riderResolve = (s: string): string => resolveWith(s, sendUnresolved, riderTotp);
        const topicFilter = riderResolve(subscription.topicFilter).trim();
        const userProperties = v5 ? wireSubscribeUserProps(subscription.userProperties, riderResolve) : undefined;
        if (batchRefusesSend(sendUnresolved.values())) {
          return { success: false, error: unresolvedReferencesMessage(UNRESOLVED_SUBSCRIPTION_LEAD, sendUnresolved) };
        }
        if (riderTotp !== null) {
          const refusal = await totp.refusal(riderTotp.used);
          if (settled || !attemptOpened) return { success: false, error: 'The session is not open.' };
          if (refusal !== null) return { success: false, error: refusal };
        }
        const sentAsWritten = sentAsWrittenAttribution(sendUnresolved, hold?.took);
        return new Promise((resolveRider) => {
          const entry: SubscribeEntry = {
            subscription: {
              topicFilter,
              qos: subscription.qos ?? 0,
              ...(v5 && subscription.noLocal !== undefined ? { noLocal: subscription.noLocal } : {}),
              ...(v5 && subscription.retainAsPublished !== undefined
                ? { retainAsPublished: subscription.retainAsPublished }
                : {}),
              ...(v5 && subscription.retainHandling !== undefined
                ? { retainHandling: subscription.retainHandling }
                : {}),
            },
            ...(v5 && subscription.subscriptionId !== undefined ? { subscriptionId: subscription.subscriptionId } : {}),
            ...(userProperties !== undefined ? { userProperties } : {}),
          };
          const error = subscribeBatch([entry], ackFor(resolveRider, sentAsWritten));
          if (error !== null) {
            resolveRider({ success: false, error });
            return;
          }
          if (riderTotp !== null) totp.record(riderTotp.used);
          desiredSubscriptions.set(topicFilter, entry);
          subscribedRowFilters.set(subscription.rowUid, topicFilter);
        });
      },
      reconnectNow: () => {
        if (settled || fireReconnectNow === null) return false;
        fireReconnectNow();
        return true;
      },
      close: () => {
        if (settled) return;
        if (reconnectAttempt > 0 && !attemptOpened) {
          // Disconnect while auto-reconnect is between attempts or
          // mid-redial: no connection is up to DISCONNECT cleanly, so
          // the loop ends and the session settles Stopped — the last
          // connection's end record stays the honest end.
          stopped = true;
          if (reconnectTimer !== null) {
            clearReconnectTimer();
            settle();
          } else {
            controller.abort();
          }
          return;
        }
        if (end === null) end = { by: 'client' };
        sendPacket({ type: 'disconnect', reasonCode: v5 ? 0 : null });
        writer?.end();
      },
    });
  });
}
