// @vitest-environment jsdom
/**
 * Every place a response says what its send went without: the HTTP
 * strip, a failed send's header row, a workflow step's response, and
 * the WebSocket, MQTT and gRPC panes. Each draws the tag off its own
 * snapshot and none for a send that went without nothing; a workflow
 * step's response says and offers nothing. A failed send's panel is
 * handed the same facts and offers the trust where its request is
 * known. A session and a streaming call say it while still open too,
 * off the frame that opened them.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The session panes' timelines and the gRPC pane read their settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import { setHostStorage, wsKeys } from '@openheaders/core/storage';
import type {
  ExecutedGrpcSnapshot,
  ExecutedHeldBack,
  ExecutedMqttSnapshot,
  ExecutedRequestSnapshot,
  ExecutedWsSnapshot,
  LiveHeldBack,
  SentAsWrittenReference,
} from '@openheaders/core/types';
import GrpcResponsePane from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcResponsePane';
import GrpcStreamPane from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcStreamPane';
import type { LiveGrpcStream } from '@openheaders/ui/workbench/components/grpc-request-editor/useLiveGrpcStream';
import WorkflowRunResponse from '@openheaders/ui/workbench/components/live/WorkflowRunResponse';
import MqttSessionPane from '@openheaders/ui/workbench/components/mqtt-request-editor/MqttSessionPane';
import type { LiveMqttSession } from '@openheaders/ui/workbench/components/mqtt-request-editor/useLiveMqttSession';
import ResponseMetaStrip from '@openheaders/ui/workbench/components/request-editor/response/ResponseMetaStrip';
import ResponsePanel from '@openheaders/ui/workbench/components/request-editor/response/ResponsePanel';
import type { LiveWsSession } from '@openheaders/ui/workbench/components/websocket-request-editor/useLiveWsSession';
import WsSessionPane from '@openheaders/ui/workbench/components/websocket-request-editor/WsSessionPane';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { ResponseLeafProvider } from '@openheaders/ui/workbench/hooks/ResponseLeafContext';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../../helpers/memory-host-storage';

// A response's body view is Monaco; the tag under test sits in the strip beside its tabs.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [] }),
}));

const WS = 'wsshown1';
const TAG = 'oh-response-held-back';
const TWO_NOT_RUN = 'Not trusted · 2 scripts not run';

const HELD_BACK: ExecutedHeldBack = {
  scripts: [
    { kind: 'pre-request', level: 'collection', uid: 'col00001', name: 'Payments' },
    { kind: 'post-response', level: 'request', uid: 'req00001', name: 'Create charge' },
  ],
};
const HELD_REFERENCE: SentAsWrittenReference = {
  reference: 'vault.PAYMENTS_KEY',
  hint: 'Not read: this device has not trusted this request yet.',
  kind: 'held',
};

const ANSWERED: ExecutedRequestSnapshot = {
  status: 401,
  statusText: 'Unauthorized',
  url: 'https://api.openheaders.io/v1/charges',
  headers: [{ key: 'content-type', value: 'application/json' }],
  body: '{}',
  bodyTruncated: false,
  bodyBytes: 2,
  durationMs: 42,
  error: null,
};
const FAILED: ExecutedRequestSnapshot = {
  ...ANSWERED,
  status: 0,
  statusText: '',
  headers: [],
  body: '',
  bodyBytes: 0,
  error: 'Could not send request — api.openheaders.io could not be found.',
};

const WS_ENDED: ExecutedWsSnapshot = {
  outcome: { kind: 'connected' },
  protocol: '',
  extensions: '',
  messages: [],
  droppedMessages: 0,
  close: { code: 1000, reason: '', wasClean: true },
  durationMs: 42,
};
const MQTT_ENDED: ExecutedMqttSnapshot = {
  outcome: { kind: 'connected' },
  connack: null,
  clientId: 'oh-client',
  events: [],
  droppedMessages: 0,
  end: { by: 'client' },
  durationMs: 42,
};
const GRPC_ANSWERED: ExecutedGrpcSnapshot = {
  httpStatus: 200,
  headers: [],
  trailers: [],
  grpcStatus: 0,
  grpcStatusSource: 'trailers',
  messages: [],
  bodyTruncated: false,
  bodyBytes: 0,
  durationMs: 42,
  error: null,
};

let storage: MemoryHostStorage;

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
});

afterEach(cleanup);

const none = (): void => undefined;

function show(pane: React.ReactElement): void {
  render(
    <App>
      <EditingScopeWorkspaceProvider workspaceId={WS}>{pane}</EditingScopeWorkspaceProvider>
    </App>,
  );
}

const tagText = (): string | null => screen.getByTestId(TAG).textContent;
const noTag = (): boolean => screen.queryByTestId(TAG) === null;

function failedPanel(response: ExecutedRequestSnapshot, sending = false): React.ReactElement {
  return <ResponsePanel response={response} sending={sending} layout="vertical" onLayoutChange={none} onClear={none} />;
}

describe('where a response says what its send went without', () => {
  it("stands on the HTTP strip after the as-written tag, off the snapshot's own facts", () => {
    show(<ResponseMetaStrip response={{ ...ANSWERED, heldBack: HELD_BACK, sentAsWritten: [HELD_REFERENCE] }} />);
    expect(tagText()).toBe(TWO_NOT_RUN);
    const asWritten = screen.getByTestId('oh-response-sent-as-written');
    expect(asWritten.compareDocumentPosition(screen.getByTestId(TAG)) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    cleanup();
    show(<ResponseMetaStrip response={{ ...ANSWERED, sentAsWritten: [HELD_REFERENCE] }} />);
    expect(tagText()).toBe('Not trusted');
    cleanup();
    show(<ResponseMetaStrip response={ANSWERED} />);
    expect(noTag()).toBe(true);
  });

  it("stands in a failed send's header row, where no strip is drawn", () => {
    show(failedPanel({ ...FAILED, heldBack: HELD_BACK }));
    expect(screen.queryByTestId('oh-response-status')).toBeNull();
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(failedPanel({ ...FAILED, sentAsWritten: [HELD_REFERENCE] }));
    expect(tagText()).toBe('Not trusted');
    cleanup();
    show(failedPanel(FAILED));
    expect(noTag()).toBe(true);
  });

  it("hands a failed send's panel what the send went without: it offers the trust where the request is known", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, { workspaceHeld: false, heldCollections: ['col00001'] });
    const inEditor = (response: ExecutedRequestSnapshot): React.ReactElement => (
      <ResponseLeafProvider workspaceId={WS} collectionUid="col00001">
        {failedPanel(response)}
      </ResponseLeafProvider>
    );
    show(inEditor({ ...FAILED, heldBack: HELD_BACK }));
    expect((await screen.findByTestId('oh-arrival-trust-grant')).textContent).toBe('Trust this collection');
    expect(screen.getByTestId('oh-response-error-held')).toBeTruthy();
    cleanup();
    show(inEditor({ ...FAILED, sentAsWritten: [HELD_REFERENCE] }));
    expect(await screen.findByTestId('oh-arrival-trust-grant')).toBeTruthy();
    cleanup();
    show(inEditor(FAILED));
    await act(async () => {});
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(screen.queryByTestId('oh-response-error-held')).toBeNull();
  });

  it("leaves a failed send's header row while the next send is on its way", () => {
    show(failedPanel({ ...FAILED, heldBack: HELD_BACK }, true));
    expect(noTag()).toBe(true);
  });

  it("stands on a workflow step's response, where it says and offers nothing though the workspace is held", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, { workspaceHeld: true, heldCollections: [] });
    show(<WorkflowRunResponse snapshot={{ ...ANSWERED, heldBack: HELD_BACK }} />);
    expect(tagText()).toBe(TWO_NOT_RUN);
    fireEvent.mouseEnter(screen.getByTestId(TAG));
    await screen.findByTestId('oh-left-out-box');
    expect(screen.getAllByTestId('oh-left-out-script')).toHaveLength(2);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(storage.reads).not.toContain(wsKeys(WS).arrivalTrust.key);
  });

  it("stands on an ended WebSocket session's strip", () => {
    show(<WsSessionPane live={null} snapshot={{ ...WS_ENDED, heldBack: HELD_BACK }} timing={null} onClear={none} />);
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(
      <WsSessionPane
        live={null}
        snapshot={{ ...WS_ENDED, sentAsWritten: [HELD_REFERENCE] }}
        timing={null}
        onClear={none}
      />,
    );
    expect(tagText()).toBe('Not trusted');
    cleanup();
    show(<WsSessionPane live={null} snapshot={WS_ENDED} timing={null} onClear={none} />);
    expect(noTag()).toBe(true);
  });

  it("stands on an ended MQTT session's strip", () => {
    const pane = (snapshot: ExecutedMqttSnapshot): React.ReactElement => (
      <MqttSessionPane live={null} snapshot={snapshot} timing={null} protocolVersion="5.0" onClear={none} />
    );
    show(pane({ ...MQTT_ENDED, heldBack: HELD_BACK }));
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(pane({ ...MQTT_ENDED, sentAsWritten: [HELD_REFERENCE] }));
    expect(tagText()).toBe('Not trusted');
    cleanup();
    show(pane(MQTT_ENDED));
    expect(noTag()).toBe(true);
  });

  it("stands on a gRPC call's strip, unary and streamed", () => {
    const held: ExecutedGrpcSnapshot = { ...GRPC_ANSWERED, heldBack: HELD_BACK };
    show(<GrpcResponsePane snapshot={held} registry={null} method={undefined} onClear={none} />);
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(<GrpcResponsePane snapshot={GRPC_ANSWERED} registry={null} method={undefined} onClear={none} />);
    expect(noTag()).toBe(true);
    cleanup();
    show(
      <GrpcStreamPane live={null} snapshot={held} session={null} registry={null} method={undefined} onClear={none} />,
    );
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(
      <GrpcStreamPane
        live={null}
        snapshot={GRPC_ANSWERED}
        session={null}
        registry={null}
        method={undefined}
        onClear={none}
      />,
    );
    expect(noTag()).toBe(true);
  });
});

describe('where a session says what it went without while it is still open', () => {
  const STARTED = 1_765_100_000_000;
  const HELD: LiveHeldBack = { heldBack: HELD_BACK };
  const HELD_REFERENCE_ALONE: LiveHeldBack = { sentAsWritten: [HELD_REFERENCE] };

  const wsLive = (open: LiveWsSession['open']): LiveWsSession => ({
    open,
    startedAt: STARTED,
    items: [],
    count: 0,
    timestamps: [],
    lifecycle: [],
    lifecycleTimestamps: [],
  });
  const wsOpen = (held?: LiveHeldBack): LiveWsSession['open'] => ({
    protocol: '',
    extensions: '',
    ...(held !== undefined ? { held } : {}),
  });
  const wsPane = (live: LiveWsSession): React.ReactElement => (
    <WsSessionPane live={live} snapshot={null} timing={null} onClear={none} />
  );

  it("stands on a connected WebSocket session's strip, off the frame that opened it", () => {
    show(wsPane(wsLive(wsOpen(HELD))));
    expect(screen.getByTestId('ws-session-live-badge')).toBeTruthy();
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(wsPane(wsLive(wsOpen(HELD_REFERENCE_ALONE))));
    expect(tagText()).toBe('Not trusted');
    cleanup();
    show(wsPane(wsLive(wsOpen())));
    expect(noTag()).toBe(true);
    cleanup();
    // Connecting: no frame has opened the session yet.
    show(wsPane(wsLive(null)));
    expect(noTag()).toBe(true);
  });

  const mqttLive = (held?: LiveHeldBack): LiveMqttSession => ({
    open: { sessionPresent: false, reasonCode: 0, clientId: 'oh-client', ...(held !== undefined ? { held } : {}) },
    startedAt: STARTED,
    items: [],
    count: 0,
    timestamps: [],
  });
  const mqttPane = (live: LiveMqttSession): React.ReactElement => (
    <MqttSessionPane live={live} snapshot={null} timing={null} protocolVersion="5.0" onClear={none} />
  );

  it("stands on a connected MQTT session's strip, off the frame that opened it", () => {
    show(mqttPane(mqttLive(HELD)));
    expect(screen.getByTestId('mqtt-session-live-badge')).toBeTruthy();
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(mqttPane(mqttLive(HELD_REFERENCE_ALONE)));
    expect(tagText()).toBe('Not trusted');
    cleanup();
    show(mqttPane(mqttLive()));
    expect(noTag()).toBe(true);
  });

  const grpcLive = (held?: LiveHeldBack): LiveGrpcStream => ({
    head: null,
    startedAt: STARTED,
    items: [],
    count: 0,
    timestamps: [],
    scriptMarks: [],
    scriptMarkTimestamps: [],
    ...(held !== undefined ? { held } : {}),
  });
  const grpcPane = (live: LiveGrpcStream): React.ReactElement => (
    <GrpcStreamPane live={live} snapshot={null} session={null} registry={null} method={undefined} onClear={none} />
  );

  it("stands on a running gRPC stream's strip, off its sent frame and before any head", () => {
    show(grpcPane(grpcLive(HELD)));
    expect(screen.getByTestId('grpc-streaming-badge')).toBeTruthy();
    expect(tagText()).toBe(TWO_NOT_RUN);
    cleanup();
    show(grpcPane(grpcLive(HELD_REFERENCE_ALONE)));
    expect(tagText()).toBe('Not trusted');
    cleanup();
    show(grpcPane(grpcLive()));
    expect(noTag()).toBe(true);
  });

  const RUNNING = /^This request is running without its scripts/;
  const RAN = /^This request ran without its scripts/;

  async function sentenceOf(pane: React.ReactElement): Promise<string> {
    show(pane);
    fireEvent.mouseEnter(screen.getByTestId(TAG));
    await screen.findByTestId('oh-left-out-box');
    const sentence = screen.getByText(/^This request .* without its scripts/).textContent ?? '';
    cleanup();
    return sentence;
  }

  it('says on all three that the request is running without them, where an ended one says it ran', async () => {
    expect(await sentenceOf(wsPane(wsLive(wsOpen(HELD))))).toMatch(RUNNING);
    expect(await sentenceOf(mqttPane(mqttLive(HELD)))).toMatch(RUNNING);
    expect(await sentenceOf(grpcPane(grpcLive(HELD)))).toMatch(RUNNING);

    const wsEnded: ExecutedWsSnapshot = { ...WS_ENDED, heldBack: HELD_BACK };
    const mqttEnded: ExecutedMqttSnapshot = { ...MQTT_ENDED, heldBack: HELD_BACK };
    const grpcEnded: ExecutedGrpcSnapshot = { ...GRPC_ANSWERED, heldBack: HELD_BACK };
    expect(await sentenceOf(<WsSessionPane live={null} snapshot={wsEnded} timing={null} onClear={none} />)).toMatch(
      RAN,
    );
    expect(
      await sentenceOf(
        <MqttSessionPane live={null} snapshot={mqttEnded} timing={null} protocolVersion="5.0" onClear={none} />,
      ),
    ).toMatch(RAN);
    expect(
      await sentenceOf(
        <GrpcStreamPane
          live={null}
          snapshot={grpcEnded}
          session={null}
          registry={null}
          method={undefined}
          onClear={none}
        />,
      ),
    ).toMatch(RAN);
  });
});
