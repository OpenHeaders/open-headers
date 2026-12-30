// @vitest-environment jsdom
/**
 * The send of the three kinds whose plane fires it — a gRPC call, a
 * WebSocket session, an MQTT session — asked of the plane itself. Pins,
 * each kind:
 *   - on a tab its server serves, the plane sends nothing for a person
 *     the server would refuse, whoever calls it, and sends for a person
 *     it answers;
 *   - a role taken while the tab is open takes the send with it, and
 *     given back returns it;
 *   - on a browser surface, which sends for whoever sits at it, the
 *     server's answer is not asked.
 *
 * The place is the real reader's answer over each surface's facts,
 * handed to the plane through the place hook.
 */

// The planes' drafts sit in the editors' folders, whose modules load Monaco.
import '../../helpers/monaco-page';
import '../../helpers/resize-observer';

import type {
  ExecutionPlaceFacts,
  ExecutionPlaceRequest,
  ResolvedExecutionPlace,
} from '@openheaders/core/execution-place';
import type {
  ExecutedGrpcSnapshot,
  ExecutedMqttSnapshot,
  ExecutedWsSnapshot,
  GrpcReflectedFile,
} from '@openheaders/core/types';
import { buildEmptyGrpcRequest, buildEmptyMqttRequest, buildEmptyWebSocketRequest } from '@openheaders/core/utils';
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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GREETER_DEFINITION, GREETER_FILE, GREETER_SERVICE } from '../../helpers/grpc-reflected-files';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted(
  (): {
    place: ResolvedExecutionPlace | null;
    executeGrpc: ReturnType<typeof vi.fn>;
    executeWebSocket: ReturnType<typeof vi.fn>;
    executeMqtt: ReturnType<typeof vi.fn>;
    none: never[];
    /** No live feed, and one object for the tab's life: a send settles straight into its result. */
    noLiveFeed: {
      live: null;
      beginStream: () => void;
      endStream: () => void;
      beginSession: () => void;
      endSession: () => void;
      takeSession: () => null;
    };
  } => ({
    place: null,
    executeGrpc: vi.fn(),
    executeWebSocket: vi.fn(),
    executeMqtt: vi.fn(),
    none: [],
    noLiveFeed: {
      live: null,
      beginStream: () => undefined,
      endStream: () => undefined,
      beginSession: () => undefined,
      endSession: () => undefined,
      takeSession: () => null,
    },
  }),
);

vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', () => ({
  useExecutionPlace: () => h.place,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    collections: h.none,
    collectionTrees: h.none,
    folders: h.none,
    executeGrpc: h.executeGrpc,
    executeWebSocket: h.executeWebSocket,
    executeMqtt: h.executeMqtt,
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useScriptPackages', () => ({ useScriptPackages: () => h.none }));

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolverInputs: () => ({}),
}));

vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/useLiveGrpcStream', () => ({
  useLiveGrpcStream: () => h.noLiveFeed,
}));
vi.mock('@openheaders/ui/workbench/components/websocket-request-editor/useLiveWsSession', () => ({
  useLiveWsSession: () => h.noLiveFeed,
}));
vi.mock('@openheaders/ui/workbench/components/mqtt-request-editor/useLiveMqttSession', () => ({
  useLiveMqttSession: () => h.noLiveFeed,
}));

const WORKSPACE = 'ws-shown';
const NOTHING_INHERITED: InheritedSettingsView = { ...NO_INHERITED_SETTINGS, onOpenSource: undefined };

const SAY_HELLO = buildEmptyGrpcRequest({
  uid: 'grpc0002',
  path: 'requests/greeter-col00001/say-hello-grpc0002',
  name: 'Say hello',
});
const SAY_HELLO_DRAFT = draftFromGrpcRequest(SAY_HELLO);

const TICKER = buildEmptyWebSocketRequest({
  uid: 'wsrq0002',
  path: 'requests/feeds-col00001/ticker-wsrq0002',
  name: 'Ticker',
  flavor: 'raw',
});
const TICKER_DRAFT = draftFromWebSocketRequest(TICKER);

const SENSORS = buildEmptyMqttRequest({
  uid: 'mqtt0002',
  path: 'requests/plant-col00001/sensors-mqtt0002',
  name: 'Sensors',
});
const SENSORS_DRAFT = draftFromMqttRequest(SENSORS);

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

interface Answer {
  maySendAtServer: boolean;
}

const useGrpcPlane = ({ maySendAtServer }: Answer) =>
  useGrpcInvokePlane({
    entity: SAY_HELLO,
    draft: SAY_HELLO_DRAFT,
    inherited: NOTHING_INHERITED,
    workspaceId: WORKSPACE,
    protobufSpecs: h.none,
    selectedOption: null,
    reflectedFiles: undefined,
    askFirst: null,
    pickMethodFirst: null,
    sendInvalidMessage: false,
    maySaveResponse: true,
    maySendAtServer,
  });

const useWebSocketPlane = ({ maySendAtServer }: Answer) =>
  useWsSessionPlane({
    entity: TICKER,
    draft: TICKER_DRAFT,
    inherited: NOTHING_INHERITED,
    workspaceId: WORKSPACE,
    maySaveResponse: true,
    maySendAtServer,
  });

const useMqttPlane = ({ maySendAtServer }: Answer) =>
  useMqttSessionPlane({
    entity: SENSORS,
    draft: SENSORS_DRAFT,
    inherited: NOTHING_INHERITED,
    workspaceId: WORKSPACE,
    v5: true,
    maySaveResponse: true,
    maySendAtServer,
  });

beforeEach(() => {
  h.executeGrpc.mockResolvedValue(A_GRPC_ANSWER);
  h.executeWebSocket.mockResolvedValue(A_WEBSOCKET_SESSION);
  h.executeMqtt.mockResolvedValue(AN_MQTT_SESSION);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  h.place = null;
});

interface SendsAtAPlace {
  executionPlace: Pick<ResolvedExecutionPlace, 'place' | 'state'>;
}

function asksBeforeItSends<Plane extends SendsAtAPlace>(
  kind: string,
  request: ExecutionPlaceRequest,
  usePlane: (answer: Answer) => Plane,
  send: (plane: Plane) => Promise<void>,
  sent: ReturnType<typeof vi.fn>,
): void {
  /** Mount the kind's plane on a surface, handed what the server answers the person. */
  function plane(facts: ExecutionPlaceFacts, maySendAtServer: boolean) {
    h.place = placeOver(facts, request);
    return renderHook(usePlane, { wrapper: UnderAnApp, initialProps: { maySendAtServer } });
  }

  describe(`the plane of ${kind} on a tab its server serves`, () => {
    it('sends nothing for a person the server would refuse, whoever calls it', async () => {
      const { result } = plane(aServedTab(false), false);
      expect(result.current.executionPlace).toMatchObject({ place: 'workspace-server', state: 'ready' });

      await act(() => send(result.current));

      expect(sent).not.toHaveBeenCalled();
    });

    it('sends for a person the server answers', async () => {
      const { result } = plane(aServedTab(true), true);
      expect(result.current.executionPlace).toMatchObject({ place: 'workspace-server', state: 'ready' });

      await act(() => send(result.current));

      expect(sent).toHaveBeenCalledTimes(1);
    });

    it('stops sending when the role is taken while the tab is open, and sends again when it is given back', async () => {
      const { result, rerender } = plane(aServedTab(true), true);

      rerender({ maySendAtServer: false });
      await act(() => send(result.current));
      expect(sent).not.toHaveBeenCalled();

      rerender({ maySendAtServer: true });
      await act(() => send(result.current));
      expect(sent).toHaveBeenCalledTimes(1);
    });
  });

  describe(`the plane of ${kind} on a browser surface`, () => {
    it('sends for a person the workspace’s server would refuse: the device sends for them', async () => {
      const { result } = plane(aBrowserWithAServer(false), false);
      expect(result.current.executionPlace).not.toMatchObject({ place: 'workspace-server', state: 'ready' });

      await act(() => send(result.current));

      expect(sent).toHaveBeenCalledTimes(1);
    });
  });
}

asksBeforeItSends('a gRPC call', { kind: 'grpc' }, useGrpcPlane, (plane) => plane.handleInvoke(), h.executeGrpc);

describe('the plane of a gRPC call and the definition its request stands on', () => {
  const KEPT: GrpcReflectedFile[] = [{ name: 'greeter.proto', descriptorBase64: 'CgA=' }];

  type Ask = NonNullable<Parameters<typeof useGrpcInvokePlane>[0]['askFirst']>;
  const ADDRESS = 'grpc.openheaders.io:443';

  /** The plane over a browser surface, its request defined as the test says. */
  function plane(
    reflectedFiles: GrpcReflectedFile[] | undefined,
    press: { askFirst?: Ask; pickMethodFirst?: () => void; draft?: typeof SAY_HELLO_DRAFT } = {},
  ) {
    h.place = placeOver(aBrowserWithAServer(true), { kind: 'grpc' });
    return renderHook(
      () =>
        useGrpcInvokePlane({
          entity: SAY_HELLO,
          draft: press.draft ?? SAY_HELLO_DRAFT,
          inherited: NOTHING_INHERITED,
          workspaceId: WORKSPACE,
          protobufSpecs: h.none,
          selectedOption: null,
          reflectedFiles,
          askFirst: press.askFirst ?? null,
          pickMethodFirst: press.pickMethodFirst ?? null,
          sendInvalidMessage: false,
          maySaveResponse: true,
          maySendAtServer: true,
        }),
      { wrapper: UnderAnApp },
    );
  }

  it('hands a call the server’s kept definition where the request links no spec', async () => {
    const { result } = plane(KEPT);

    await act(() => result.current.handleInvoke());

    expect(h.executeGrpc).toHaveBeenCalledTimes(1);
    expect(h.executeGrpc.mock.calls[0][0]).toMatchObject({ draft: { uid: SAY_HELLO.uid }, reflectedFiles: KEPT });
  });

  it('hands a call none where a spec stands or nothing is kept', async () => {
    const { result } = plane(undefined);

    await act(() => result.current.handleInvoke());

    expect(h.executeGrpc.mock.calls[0][0]).not.toHaveProperty('reflectedFiles');
  });

  it('greys Invoke for a method nothing resolves where a press would neither pick one nor ask the server', () => {
    expect(plane(undefined).result.current.invokeDisabledReason).toBe(
      'Pick a method that resolves against the linked spec to invoke',
    );
  });

  describe('a press on a request that names no method yet', () => {
    const written = (url: string) => ({ ...SAY_HELLO_DRAFT, url });

    it('picks a method first and calls nothing', async () => {
      const pickMethodFirst = vi.fn();
      const { result } = plane(undefined, { pickMethodFirst, draft: written(ADDRESS) });
      expect(result.current.invokeDisabledReason).toBeNull();

      await act(() => result.current.handleInvoke());

      expect(pickMethodFirst).toHaveBeenCalledTimes(1);
      expect(h.executeGrpc).not.toHaveBeenCalled();
      expect(result.current.invoking).toBe(false);
      expect(result.current.response).toBeNull();
    });

    it('waits for an address and nothing else', () => {
      const { result } = plane(undefined, { pickMethodFirst: vi.fn(), draft: written('  ') });

      expect(result.current.invokeDisabledReason).toBe('Enter a target host to invoke');
    });
  });

  describe('a press on a request that names a method this device holds no definition for', () => {
    const naming = (rpc: string, url = ADDRESS) => ({
      ...SAY_HELLO_DRAFT,
      url,
      method: { service: GREETER_SERVICE, rpc },
    });
    const ANSWER = { fetchedAt: '2026-12-29T17:52:10.000Z', url: ADDRESS, definition: GREETER_DEFINITION };
    const answering = () => vi.fn<Ask>(async () => ({ kept: ANSWER, failure: null }));

    it('asks the server first, under its own Stop id and through its own place, then calls from that very answer', async () => {
      const askFirst = answering();
      const { result } = plane(undefined, { askFirst, draft: naming('SayHello') });
      expect(result.current.invokeDisabledReason).toBeNull();

      await act(() => result.current.handleInvoke());

      expect(askFirst).toHaveBeenCalledTimes(1);
      expect(h.executeGrpc).toHaveBeenCalledTimes(1);
      expect(askFirst.mock.invocationCallOrder[0]).toBeLessThan(h.executeGrpc.mock.invocationCallOrder[0]);
      const [place, sendId] = askFirst.mock.calls[0];
      const call = h.executeGrpc.mock.calls[0][0];
      expect(place).toEqual(result.current.executionPlace.target);
      expect(place).not.toBeNull();
      expect(call.executionPlace).toEqual(place);
      expect(sendId).toBeTypeOf('string');
      expect(call.sendId).toBe(sendId);
      expect(call.reflectedFiles).toEqual([GREETER_FILE]);
      expect(result.current.response).toBe(A_GRPC_ANSWER);
    });

    it('makes no call where the server gives no definition, and says why in the result', async () => {
      const askFirst = vi.fn<Ask>(async () => ({ kept: null, failure: { kind: 'unavailable' } }));
      const { result } = plane(undefined, { askFirst, draft: naming('SayHello') });

      await act(() => result.current.handleInvoke());

      expect(h.executeGrpc).not.toHaveBeenCalled();
      expect(result.current.invoking).toBe(false);
      expect(result.current.response?.error).toBe('Reflection failed: The server does not offer reflection.');
      expect(result.current.responseShape).toBe('unary');
    });

    it('ends in silence where nothing was asked — no workspace to keep an answer under', async () => {
      const askFirst = vi.fn<Ask>(async () => ({ kept: null, failure: null }));
      const { result } = plane(undefined, { askFirst, draft: naming('SayHello') });

      await act(() => result.current.handleInvoke());

      expect(h.executeGrpc).not.toHaveBeenCalled();
      expect(result.current.invoking).toBe(false);
      expect(result.current.response).toBeNull();
    });

    it('opens the result as a stream for a streaming method the answer declares', async () => {
      const { result } = plane(undefined, { askFirst: answering(), draft: naming('WatchHellos') });

      await act(() => result.current.handleInvoke());

      expect(result.current.responseShape).toBe('stream');
      expect(h.executeGrpc).toHaveBeenCalledTimes(1);
    });

    it('calls all the same where the answer still does not declare the method — the call’s own gate says so', async () => {
      const { result } = plane([GREETER_FILE], { askFirst: answering(), draft: naming('Vanished') });

      await act(() => result.current.handleInvoke());

      expect(h.executeGrpc).toHaveBeenCalledTimes(1);
      expect(h.executeGrpc.mock.calls[0][0].reflectedFiles).toEqual([GREETER_FILE]);
      expect(result.current.responseShape).toBe('unary');
    });

    it('waits for an address and nothing else', () => {
      const { result } = plane(undefined, { askFirst: answering(), draft: naming('SayHello', '  ') });

      expect(result.current.invokeDisabledReason).toBe('Enter a target host to invoke');
    });
  });
});
asksBeforeItSends(
  'a WebSocket session',
  { kind: 'websocket' },
  useWebSocketPlane,
  (plane) => plane.handleConnect(),
  h.executeWebSocket,
);
asksBeforeItSends('an MQTT session', { kind: 'mqtt' }, useMqttPlane, (plane) => plane.handleConnect(), h.executeMqtt);
