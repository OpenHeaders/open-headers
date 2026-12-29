/**
 * Requests category — behavior of the HTTP request executor (the
 * workbench Send path).
 */

import {
  ALLOW_SERVER_EXECUTION_SETTING,
  EXECUTION_PLACE_SETTING,
  executionPlaceRosterRoles,
} from '@openheaders/core/execution-place';
import type { ExecutionPlaceRole } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import * as v from 'valibot';
import { getCurrentHost } from '../../../shared/host-vocabulary';
import { executionPlaceRosterLabelKey } from '../../execution-place/execution-place-copy';
import DeviceTrustRow from '../components/device-trust-row';
import SystemTrustRow from '../components/system-trust-row';
import TrustedRootsRow from '../components/trusted-roots-row';
import { registerSetting } from '../registry';

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'requests.responseBodyCapMB': number;
    'requests.executionPlace': 'auto' | ExecutionPlaceRole;
    'requests.allowServerExecution': boolean;
    'requests.sseEventsNewestFirst': boolean;
    'requests.sseEventsGroupByName': boolean;
    'requests.sseEventsGroupRowLimit': number;
    'requests.grpcSendInvalidMessage': boolean;
    'requests.grpcIncludeDefaultValues': boolean;
    'requests.grpcMessagesNewestFirst': boolean;
    'requests.grpcMessagesShowTypes': boolean;
    'requests.grpcMessagesGroupByType': boolean;
    'requests.grpcMessagesGroupByDirection': boolean;
    'requests.grpcMessagesGroupRowLimit': number;
    'requests.wsMessagesNewestFirst': boolean;
    'requests.wsMessagesGroupByDirection': boolean;
    'requests.wsMessagesGroupByEvent': boolean;
    'requests.wsMessagesHideHeartbeat': boolean;
    'requests.wsMessagesHideHandshake': boolean;
    'requests.wsMessagesGroupRowLimit': number;
    'requests.mqttMessagesNewestFirst': boolean;
    'requests.mqttMessagesGroupByTopic': boolean;
    'requests.mqttMessagesGroupByDirection': boolean;
    'requests.mqttMessagesGroupRowLimit': number;
    'requests.trustedRoots': string;
    'requests.deviceTrust': string;
    'requests.systemTrust': string;
  }
}

registerSetting({
  key: 'requests.responseBodyCapMB',
  subcategory: 'http',
  type: 'number',
  default: 2,
  // Validation admits the desktop ceiling everywhere so a synced value
  // never fails on the tighter host; the visible range is per host —
  // the extension holds response snapshots in service-worker messaging
  // and tab state, so its ceiling stays low, while the desktop app
  // keeps the body in local process memory.
  schema: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  labelKey: 'workbench.settings.def.requests.responseBodyCapMB.label',
  descriptionKey: 'workbench.settings.def.requests.responseBodyCapMB.description',
  category: 'requestDefaults',
  tags: ['response', 'body', 'truncate', 'limit', 'size', 'cap'],
  scope: 'user',
  numberRange: { min: 1, max: getCurrentHost() === 'desktop' ? 100 : 10, step: 1 },
});

const EXECUTION_PLACE_OPTION_DESCRIPTION: Record<ExecutionPlaceRole, MessageKey> = {
  here: 'workbench.settings.def.requests.executionPlace.option.here.description',
  'desktop-app': 'workbench.settings.def.requests.executionPlace.option.desktop-app.description',
  'workspace-server': 'workbench.settings.def.requests.executionPlace.option.workspace-server.description',
};

// The execution place — the GLOBAL layer (the Execution Place plan):
// where API requests open their connection when no request sets its
// own. The options are this host's ROSTER in the place picker's own
// words (the browser extension, the desktop app, the server — never a
// role this host has no leg for), read at render time like the
// request row reads it; a stored role this device cannot honour is
// named by the reader, never honoured silently. The served tab has
// one place by construction, so the row does not render there. Its
// key, default and schema are core's — a runner outside a page reads
// the same row by them.
registerSetting({
  key: EXECUTION_PLACE_SETTING.key,
  subcategory: 'execution',
  type: 'enum',
  default: EXECUTION_PLACE_SETTING.default,
  schema: EXECUTION_PLACE_SETTING.schema,
  labelKey: 'workbench.settings.def.requests.executionPlace.label',
  descriptionKey: 'workbench.settings.def.requests.executionPlace.description',
  category: 'requestDefaults',
  tags: ['place', 'run', 'execute', 'delegate', 'desktop', 'server', 'device'],
  scope: 'user',
  getEnumOptions: () => [
    {
      value: 'auto' as const,
      labelKey: 'workbench.settings.def.requests.executionPlace.option.auto.label',
      descriptionKey: 'workbench.settings.def.requests.executionPlace.option.auto.description',
    },
    ...executionPlaceRosterRoles(getCurrentHost()).map((role) => ({
      value: role,
      labelKey: executionPlaceRosterLabelKey(role),
      descriptionKey: EXECUTION_PLACE_OPTION_DESCRIPTION[role],
    })),
  ],
  when: () => getCurrentHost() !== 'web',
});

// This device's own consent for a server place: off withholds the
// workspace's server from every send made here — the place picker's
// Server row says so and points back at this row — whatever a request
// or the global row asked for. A device fact, never synced. The served
// tab's one server is its serving place by construction, so the row
// does not render there.
registerSetting({
  key: ALLOW_SERVER_EXECUTION_SETTING.key,
  subcategory: 'execution',
  type: 'boolean',
  default: ALLOW_SERVER_EXECUTION_SETTING.default,
  schema: ALLOW_SERVER_EXECUTION_SETTING.schema,
  labelKey: 'workbench.settings.def.requests.allowServerExecution.label',
  descriptionKey: 'workbench.settings.def.requests.allowServerExecution.description',
  category: 'requestDefaults',
  tags: ['place', 'run', 'execute', 'delegate', 'server', 'secrets', 'consent', 'device'],
  scope: 'user',
  when: () => getCurrentHost() !== 'web',
});

// gRPC invoke pre-flight: by default a message that isn't valid JSON
// fails BEFORE the wire with the exact parse error. Opting in sends
// the call anyway with an EMPTY message, letting the server answer
// (typically INVALID_ARGUMENT) — the Postman posture.
registerSetting({
  key: 'requests.grpcSendInvalidMessage',
  subcategory: 'grpc',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.grpcSendInvalidMessage.label',
  descriptionKey: 'workbench.settings.def.requests.grpcSendInvalidMessage.description',
  category: 'requestDefaults',
  tags: ['grpc', 'invoke', 'message', 'json', 'validate', 'invalid', 'preflight'],
  scope: 'user',
});

// The gRPC Response tab's decode posture — render the fields the wire
// omitted as their canonical defaults (proto3 JSON's emitDefaultValues:
// zero scalars, the zero enum name, empty lists and maps; fields with
// presence stay absent). A VIEW choice over the capture, written by the
// response pane's ⋯ menu too — one global value.
registerSetting({
  key: 'requests.grpcIncludeDefaultValues',
  subcategory: 'grpc',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.grpcIncludeDefaultValues.label',
  descriptionKey: 'workbench.settings.def.requests.grpcIncludeDefaultValues.description',
  category: 'requestDefaults',
  tags: ['grpc', 'response', 'decode', 'json', 'default', 'defaults', 'empty', 'fields'],
  scope: 'user',
});

// The SSE event list's order and grouping — written by the list's own
// toolbar too (one global value, no session/default split), so the
// choice survives Send/Stop remounts and reads the same everywhere.
registerSetting({
  key: 'requests.sseEventsNewestFirst',
  subcategory: 'sse',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.sseEventsNewestFirst.label',
  descriptionKey: 'workbench.settings.def.requests.sseEventsNewestFirst.description',
  category: 'requestDefaults',
  tags: ['sse', 'stream', 'events', 'sort', 'order', 'newest', 'oldest'],
  scope: 'user',
});

registerSetting({
  key: 'requests.sseEventsGroupByName',
  subcategory: 'sse',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.sseEventsGroupByName.label',
  descriptionKey: 'workbench.settings.def.requests.sseEventsGroupByName.description',
  category: 'requestDefaults',
  tags: ['sse', 'stream', 'events', 'group', 'cluster', 'name'],
  scope: 'user',
});

// The gRPC message timeline's order and grouping — the SSE trio's
// sibling (own keys: the two lists are independent surfaces), written
// by the timeline's own toolbar too.
registerSetting({
  key: 'requests.grpcMessagesNewestFirst',
  subcategory: 'grpc',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.grpcMessagesNewestFirst.label',
  descriptionKey: 'workbench.settings.def.requests.grpcMessagesNewestFirst.description',
  category: 'requestDefaults',
  tags: ['grpc', 'stream', 'messages', 'timeline', 'sort', 'order', 'newest', 'oldest'],
  scope: 'user',
});

// Per-row declared-type chips are OFF by default (the Postman posture —
// an rpc's types are fixed per direction, so the direction badge
// already carries the information); group headers always keep the type
// tag, where it names the cluster.
registerSetting({
  key: 'requests.grpcMessagesShowTypes',
  subcategory: 'grpc',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.grpcMessagesShowTypes.label',
  descriptionKey: 'workbench.settings.def.requests.grpcMessagesShowTypes.description',
  category: 'requestDefaults',
  tags: ['grpc', 'stream', 'messages', 'timeline', 'type', 'chip', 'badge'],
  scope: 'user',
});

registerSetting({
  key: 'requests.grpcMessagesGroupByType',
  subcategory: 'grpc',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.grpcMessagesGroupByType.label',
  descriptionKey: 'workbench.settings.def.requests.grpcMessagesGroupByType.description',
  category: 'requestDefaults',
  tags: ['grpc', 'stream', 'messages', 'timeline', 'group', 'cluster', 'type'],
  scope: 'user',
});

// The second grouping axis — an rpc's types are FIXED per direction,
// so the two axes usually partition identically; direction earns its
// keep on bidi calls whose request and response share one type (both
// on: compound (type, direction) group identity, one header level).
registerSetting({
  key: 'requests.grpcMessagesGroupByDirection',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.grpcMessagesGroupByDirection.label',
  descriptionKey: 'workbench.settings.def.requests.grpcMessagesGroupByDirection.description',
  category: 'requestDefaults',
  subcategory: 'grpc',
  tags: ['grpc', 'stream', 'messages', 'timeline', 'group', 'cluster', 'direction'],
  scope: 'user',
});

registerSetting({
  key: 'requests.grpcMessagesGroupRowLimit',
  subcategory: 'grpc',
  type: 'number',
  default: 0,
  schema: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  labelKey: 'workbench.settings.def.requests.grpcMessagesGroupRowLimit.label',
  descriptionKey: 'workbench.settings.def.requests.grpcMessagesGroupRowLimit.description',
  category: 'requestDefaults',
  tags: ['grpc', 'stream', 'messages', 'timeline', 'group', 'limit', 'rows', 'watch'],
  scope: 'user',
  numberRange: { min: 0, max: 100, step: 1 },
});

// The WebSocket message timeline's order — the gRPC key's sibling
// (own key: the lists are independent surfaces), written by the
// timeline's own toolbar too. WS payloads carry no declared types, so
// the show-types / group-by-type knobs have no WS twin.
registerSetting({
  key: 'requests.wsMessagesNewestFirst',
  subcategory: 'websocket',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.wsMessagesNewestFirst.label',
  descriptionKey: 'workbench.settings.def.requests.wsMessagesNewestFirst.description',
  category: 'requestDefaults',
  tags: ['websocket', 'ws', 'session', 'messages', 'timeline', 'sort', 'order', 'newest', 'oldest'],
  scope: 'user',
});

// WS payloads carry no declared types, so grouping clusters by the one
// classifier every frame has: direction (sent / received).
registerSetting({
  key: 'requests.wsMessagesGroupByDirection',
  subcategory: 'websocket',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.wsMessagesGroupByDirection.label',
  descriptionKey: 'workbench.settings.def.requests.wsMessagesGroupByDirection.description',
  category: 'requestDefaults',
  tags: ['websocket', 'ws', 'session', 'messages', 'timeline', 'group', 'cluster', 'direction'],
  scope: 'user',
});

// The second WS grouping axis — the decoded Socket.IO event name.
// Only the socketio flavor decodes names, so the toggle surfaces (and
// the axis applies) there alone; both axes on = compound (event,
// direction) group identity, one header level.
registerSetting({
  key: 'requests.wsMessagesGroupByEvent',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.wsMessagesGroupByEvent.label',
  descriptionKey: 'workbench.settings.def.requests.wsMessagesGroupByEvent.description',
  category: 'requestDefaults',
  subcategory: 'websocket',
  tags: ['websocket', 'ws', 'socketio', 'session', 'messages', 'timeline', 'group', 'cluster', 'event', 'name'],
  scope: 'user',
});

// The engine.io heartbeat (server ping / client pong, every
// pingInterval) is keep-alive noise on a long session: hidden by
// default, one toggle away when the wire itself is the question.
// Socket.IO sessions only — raw frames carry no heartbeat packets.
registerSetting({
  key: 'requests.wsMessagesHideHeartbeat',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.wsMessagesHideHeartbeat.label',
  descriptionKey: 'workbench.settings.def.requests.wsMessagesHideHeartbeat.description',
  category: 'requestDefaults',
  subcategory: 'websocket',
  tags: ['websocket', 'ws', 'socketio', 'session', 'messages', 'timeline', 'heartbeat', 'ping', 'pong', 'hide'],
  scope: 'user',
});

// The socket.io handshake framing (engine.io open / close, the
// namespace CONNECT and its ack) is the same four rows on every
// session: hidden by default, one toggle away. Disconnects and
// connect errors are outcomes, not framing — they always show.
registerSetting({
  key: 'requests.wsMessagesHideHandshake',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.wsMessagesHideHandshake.label',
  descriptionKey: 'workbench.settings.def.requests.wsMessagesHideHandshake.description',
  category: 'requestDefaults',
  subcategory: 'websocket',
  tags: ['websocket', 'ws', 'socketio', 'session', 'messages', 'timeline', 'handshake', 'connect', 'engine.io', 'hide'],
  scope: 'user',
});

registerSetting({
  key: 'requests.wsMessagesGroupRowLimit',
  subcategory: 'websocket',
  type: 'number',
  default: 0,
  schema: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  labelKey: 'workbench.settings.def.requests.wsMessagesGroupRowLimit.label',
  descriptionKey: 'workbench.settings.def.requests.wsMessagesGroupRowLimit.description',
  category: 'requestDefaults',
  tags: ['websocket', 'ws', 'session', 'messages', 'timeline', 'group', 'limit', 'rows', 'watch'],
  scope: 'user',
  numberRange: { min: 0, max: 100, step: 1 },
});

// The MQTT message timeline's order — the WS key's sibling (own key:
// the lists are independent surfaces), written by the timeline's own
// toolbar too. MQTT rows carry their topic chip and lifecycle facts
// inline, so the grouping knobs have no MQTT twin (the topic filter
// is a display-local toolbar control).
registerSetting({
  key: 'requests.mqttMessagesNewestFirst',
  subcategory: 'mqtt',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.mqttMessagesNewestFirst.label',
  descriptionKey: 'workbench.settings.def.requests.mqttMessagesNewestFirst.description',
  category: 'requestDefaults',
  tags: ['mqtt', 'session', 'messages', 'timeline', 'sort', 'order', 'newest', 'oldest'],
  scope: 'user',
});

// The MQTT timeline's grouping axes — the gRPC keys' siblings (own
// keys: the lists are independent surfaces), written by the timeline's
// own View menu too. Topic is MQTT's cluster axis (every message
// carries one); both on = the compound (direction, topic) pair.
registerSetting({
  key: 'requests.mqttMessagesGroupByTopic',
  subcategory: 'mqtt',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.mqttMessagesGroupByTopic.label',
  descriptionKey: 'workbench.settings.def.requests.mqttMessagesGroupByTopic.description',
  category: 'requestDefaults',
  tags: ['mqtt', 'session', 'messages', 'timeline', 'group', 'cluster', 'topic'],
  scope: 'user',
});

registerSetting({
  key: 'requests.mqttMessagesGroupByDirection',
  subcategory: 'mqtt',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.requests.mqttMessagesGroupByDirection.label',
  descriptionKey: 'workbench.settings.def.requests.mqttMessagesGroupByDirection.description',
  category: 'requestDefaults',
  tags: ['mqtt', 'session', 'messages', 'timeline', 'group', 'cluster', 'direction'],
  scope: 'user',
});

registerSetting({
  key: 'requests.mqttMessagesGroupRowLimit',
  subcategory: 'mqtt',
  type: 'number',
  default: 0,
  schema: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  labelKey: 'workbench.settings.def.requests.mqttMessagesGroupRowLimit.label',
  descriptionKey: 'workbench.settings.def.requests.mqttMessagesGroupRowLimit.description',
  category: 'requestDefaults',
  tags: ['mqtt', 'session', 'messages', 'timeline', 'group', 'limit', 'rows', 'watch'],
  scope: 'user',
  numberRange: { min: 0, max: 100, step: 1 },
});

// Watch-several-groups-at-once mode: each group shows only its N
// newest rows (the window slides as events arrive); 0 = no limit.
registerSetting({
  key: 'requests.sseEventsGroupRowLimit',
  subcategory: 'sse',
  type: 'number',
  default: 0,
  schema: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  labelKey: 'workbench.settings.def.requests.sseEventsGroupRowLimit.label',
  descriptionKey: 'workbench.settings.def.requests.sseEventsGroupRowLimit.description',
  category: 'requestDefaults',
  tags: ['sse', 'stream', 'events', 'group', 'limit', 'rows', 'watch'],
  scope: 'user',
  numberRange: { min: 0, max: 100, step: 1 },
});

// The two trust lists every TLS dial takes, edited in place — non-schema
// blocks riding `info` defs with custom editors (the MCP Clients idiom):
// the workspace's trusted certificates (synced workspace data) and this
// device's pins (host posture, never synced). Neither holds a value.
registerSetting({
  key: 'requests.trustedRoots',
  subcategory: 'tls',
  type: 'info',
  default: '',
  schema: v.string(),
  labelKey: 'workbench.settings.def.requests.trustedRoots.label',
  descriptionKey: 'workbench.settings.def.requests.trustedRoots.description',
  category: 'requestDefaults',
  tags: ['tls', 'ssl', 'certificate', 'ca', 'root', 'trust', 'pki', 'verify'],
  scope: 'user',
  customEditor: TrustedRootsRow,
});

registerSetting({
  key: 'requests.deviceTrust',
  subcategory: 'tls',
  type: 'info',
  default: '',
  schema: v.string(),
  labelKey: 'workbench.settings.def.requests.deviceTrust.label',
  descriptionKey: 'workbench.settings.def.requests.deviceTrust.description',
  category: 'requestDefaults',
  tags: ['tls', 'ssl', 'certificate', 'self-signed', 'localhost', 'pin', 'trust', 'device'],
  scope: 'user',
  customEditor: DeviceTrustRow,
});

registerSetting({
  key: 'requests.systemTrust',
  subcategory: 'tls',
  type: 'info',
  default: '',
  schema: v.string(),
  labelKey: 'workbench.settings.def.requests.systemTrust.label',
  descriptionKey: 'workbench.settings.def.requests.systemTrust.description',
  category: 'requestDefaults',
  tags: ['tls', 'ssl', 'certificate', 'trust', 'system', 'keychain', 'corporate', 'device'],
  scope: 'user',
  customEditor: SystemTrustRow,
});
