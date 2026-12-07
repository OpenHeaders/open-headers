// @vitest-environment jsdom
/**
 * Every place a response says what its send went without: the HTTP
 * strip, a failed send's header row, a workflow step's response, and
 * the WebSocket, MQTT and gRPC panes. Each draws the tag off its own
 * snapshot and none for a send that went without nothing; a workflow
 * step's response says and offers nothing.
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
  SentAsWrittenReference,
} from '@openheaders/core/types';
import GrpcResponsePane from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcResponsePane';
import GrpcStreamPane from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcStreamPane';
import WorkflowRunResponse from '@openheaders/ui/workbench/components/live/WorkflowRunResponse';
import MqttSessionPane from '@openheaders/ui/workbench/components/mqtt-request-editor/MqttSessionPane';
import ResponseMetaStrip from '@openheaders/ui/workbench/components/request-editor/response/ResponseMetaStrip';
import ResponsePanel from '@openheaders/ui/workbench/components/request-editor/response/ResponsePanel';
import WsSessionPane from '@openheaders/ui/workbench/components/websocket-request-editor/WsSessionPane';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
