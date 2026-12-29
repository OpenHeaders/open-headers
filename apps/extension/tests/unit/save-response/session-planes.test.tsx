// @vitest-environment jsdom
/**
 * Save Response on the three kinds whose plane fires the save — gRPC,
 * WebSocket, MQTT. The plane is the one asked. Pins, each kind, with a
 * settled result on screen:
 *   - who may save a response is offered it, and a press saves one;
 *   - who may not is offered none and a press saves nothing — the
 *     result stays on screen.
 */

// The planes' drafts sit in the editors' folders, whose modules load Monaco.
import '../../helpers/monaco-page';
import '../../helpers/resize-observer';

import type { ExecutedGrpcSnapshot, ExecutedMqttSnapshot, ExecutedWsSnapshot } from '@openheaders/core/types';
import {
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyWebSocketRequest,
  generateUid,
} from '@openheaders/core/utils';
import { draftFromGrpcRequest } from '@openheaders/ui/workbench/components/grpc-request-editor/draft';
import { useGrpcInvokePlane } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcInvokePlane';
import { draftFromMqttRequest } from '@openheaders/ui/workbench/components/mqtt-request-editor/draft';
import { useMqttSessionPlane } from '@openheaders/ui/workbench/components/mqtt-request-editor/useMqttSessionPlane';
import {
  type InheritedSettingsView,
  NO_INHERITED_SETTINGS,
} from '@openheaders/ui/workbench/components/shared/inherited-settings/inherited-settings';
import { draftFromWebSocketRequest } from '@openheaders/ui/workbench/components/websocket-request-editor/draft';
import { useWsSessionPlane } from '@openheaders/ui/workbench/components/websocket-request-editor/useWsSessionPlane';
import { act, cleanup, renderHook } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

const host = vi.hoisted(() => ({
  executeGrpc: vi.fn(),
  executeWebSocket: vi.fn(),
  executeMqtt: vi.fn(),
  saveGrpc: vi.fn(),
  saveWebSocket: vi.fn(),
  saveMqtt: vi.fn(),
  none: [],
  /** No live feed: a run settles straight into its snapshot. */
  noLiveFeed: () => ({
    live: null,
    beginStream: () => undefined,
    endStream: () => undefined,
    beginSession: () => undefined,
    endSession: () => undefined,
    takeSession: () => null,
  }),
  aHydratedMirror: () => ({ hydrated: Promise.resolve() }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    collections: host.none,
    collectionTrees: host.none,
    folders: host.none,
    executeGrpc: host.executeGrpc,
    executeWebSocket: host.executeWebSocket,
    executeMqtt: host.executeMqtt,
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useScriptPackages', () => ({ useScriptPackages: () => host.none }));

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolverInputs: () => ({}),
}));

// Where a call runs is not under test: this device, ready.
vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', () => ({
  useExecutionPlace: () => ({ state: 'ready', place: 'here', target: null, roster: host.none }),
}));

vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/useLiveGrpcStream', () => ({
  useLiveGrpcStream: host.noLiveFeed,
}));
vi.mock('@openheaders/ui/workbench/components/websocket-request-editor/useLiveWsSession', () => ({
  useLiveWsSession: host.noLiveFeed,
}));
vi.mock('@openheaders/ui/workbench/components/mqtt-request-editor/useLiveMqttSession', () => ({
  useLiveMqttSession: host.noLiveFeed,
}));

vi.mock('@openheaders/ui/context/mirrors/grpc-response-example-sync-mirror', () => ({
  getGrpcResponseExampleSyncMirrorForWorkspace: host.aHydratedMirror,
}));
vi.mock('@openheaders/ui/context/mirrors/ws-response-example-sync-mirror', () => ({
  getWsResponseExampleSyncMirrorForWorkspace: host.aHydratedMirror,
}));
vi.mock('@openheaders/ui/context/mirrors/mqtt-response-example-sync-mirror', () => ({
  getMqttResponseExampleSyncMirrorForWorkspace: host.aHydratedMirror,
}));

vi.mock('@openheaders/ui/shared/sync/grpc-response-example-write-client', () => ({
  applyGrpcResponseExampleCreate: host.saveGrpc,
  nextGrpcExampleName: () => 'SayHello example',
}));
vi.mock('@openheaders/ui/shared/sync/ws-response-example-write-client', () => ({
  applyWsResponseExampleCreate: host.saveWebSocket,
  nextWsExampleName: () => 'Ticker example',
}));
vi.mock('@openheaders/ui/shared/sync/mqtt-response-example-write-client', () => ({
  applyMqttResponseExampleCreate: host.saveMqtt,
  nextMqttExampleName: () => 'Sensors example',
}));

const WORKSPACE = 'ws-shown';
const NOTHING_INHERITED: InheritedSettingsView = { ...NO_INHERITED_SETTINGS, onOpenSource: undefined };

function identity(name: string): { uid: string; path: string; name: string } {
  const uid = generateUid();
  return { uid, path: `requests/shop/${name}-${uid}`, name };
}

const SAY_HELLO = buildEmptyGrpcRequest(identity('SayHello'));
const TICKER = buildEmptyWebSocketRequest({ ...identity('Ticker'), flavor: 'raw' });
const SENSORS = buildEmptyMqttRequest(identity('Sensors'));

const A_GRPC_ANSWER: ExecutedGrpcSnapshot = {
  httpStatus: 200,
  headers: [],
  trailers: [{ key: 'grpc-status', value: '0' }],
  grpcStatus: 0,
  grpcStatusSource: 'trailers',
  messages: [],
  bodyTruncated: false,
  bodyBytes: 0,
  durationMs: 12,
  error: null,
};

const A_WEBSOCKET_SESSION: ExecutedWsSnapshot = {
  outcome: { kind: 'connected' },
  protocol: '',
  extensions: '',
  messages: [],
  droppedMessages: 0,
  close: { code: 1000, reason: '', wasClean: true },
  durationMs: 1200,
};

const AN_MQTT_SESSION: ExecutedMqttSnapshot = {
  outcome: { kind: 'connected' },
  connack: { sessionPresent: false, reasonCode: 0 },
  clientId: 'oh-client',
  events: [],
  droppedMessages: 0,
  end: { by: 'client' },
  durationMs: 1200,
};

const UnderAnApp: React.FC<{ children: React.ReactNode }> = ({ children }) => <App>{children}</App>;

interface SavesAResponse {
  canSaveResponse: boolean;
  handleSaveResponse: () => Promise<void>;
}

/** Mount a kind's plane and run it to a settled result. */
async function settled<Plane extends SavesAResponse>(
  usePlane: () => Plane,
  run: (plane: Plane) => Promise<void>,
): Promise<{ current: Plane }> {
  const { result } = renderHook(usePlane, { wrapper: UnderAnApp });
  await act(() => run(result.current));
  return result;
}

const grpc = (maySaveResponse: boolean) =>
  settled(
    () =>
      useGrpcInvokePlane({
        entity: SAY_HELLO,
        draft: draftFromGrpcRequest(SAY_HELLO),
        inherited: NOTHING_INHERITED,
        workspaceId: WORKSPACE,
        protobufSpecs: host.none,
        selectedOption: null,
        definitionSource: 'none',
        reflectedFiles: undefined,
        askFirst: null,
        sendInvalidMessage: false,
        maySaveResponse,
        maySendAtServer: true,
      }),
    (plane) => plane.handleInvoke(),
  );

const webSocket = (maySaveResponse: boolean) =>
  settled(
    () =>
      useWsSessionPlane({
        entity: TICKER,
        draft: draftFromWebSocketRequest(TICKER),
        inherited: NOTHING_INHERITED,
        workspaceId: WORKSPACE,
        maySaveResponse,
        maySendAtServer: true,
      }),
    (plane) => plane.handleConnect(),
  );

const mqtt = (maySaveResponse: boolean) =>
  settled(
    () =>
      useMqttSessionPlane({
        entity: SENSORS,
        draft: draftFromMqttRequest(SENSORS),
        inherited: NOTHING_INHERITED,
        workspaceId: WORKSPACE,
        v5: true,
        maySaveResponse,
        maySendAtServer: true,
      }),
    (plane) => plane.handleConnect(),
  );

beforeEach(() => {
  host.executeGrpc.mockResolvedValue(A_GRPC_ANSWER);
  host.executeWebSocket.mockResolvedValue(A_WEBSOCKET_SESSION);
  host.executeMqtt.mockResolvedValue(AN_MQTT_SESSION);
  host.saveGrpc.mockResolvedValue({ ok: true, grpcResponseExample: { uid: generateUid() } });
  host.saveWebSocket.mockResolvedValue({ ok: true, wsResponseExample: { uid: generateUid() } });
  host.saveMqtt.mockResolvedValue({ ok: true, mqttResponseExample: { uid: generateUid() } });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function holdsSaveResponse<Plane extends SavesAResponse>(
  kind: string,
  settle: (maySaveResponse: boolean) => Promise<{ current: Plane }>,
  resultOnScreen: (plane: Plane) => boolean,
  save: Mock,
): void {
  describe(`Save Response on ${kind}`, () => {
    it('is offered on a settled result to who may save one, and a press saves it', async () => {
      const plane = await settle(true);
      expect(resultOnScreen(plane.current)).toBe(true);

      expect(plane.current.canSaveResponse).toBe(true);
      await act(() => plane.current.handleSaveResponse());
      expect(save).toHaveBeenCalledTimes(1);
    });

    it('is not offered to who may not, and a press saves nothing — the result stays', async () => {
      const plane = await settle(false);
      expect(resultOnScreen(plane.current)).toBe(true);

      expect(plane.current.canSaveResponse).toBe(false);
      await act(() => plane.current.handleSaveResponse());
      expect(save).not.toHaveBeenCalled();
      expect(resultOnScreen(plane.current)).toBe(true);
    });
  });
}

holdsSaveResponse('a gRPC call', grpc, (plane) => plane.response !== null, host.saveGrpc);
holdsSaveResponse('a WebSocket session', webSocket, (plane) => plane.snapshot !== null, host.saveWebSocket);
holdsSaveResponse('an MQTT session', mqtt, (plane) => plane.snapshot !== null, host.saveMqtt);
