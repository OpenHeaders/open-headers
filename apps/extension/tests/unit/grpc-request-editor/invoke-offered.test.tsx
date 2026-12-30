// @vitest-environment jsdom
/**
 * A gRPC request's Invoke where the workspace's server opens its socket
 * and judges the person — a tab that server serves. Pins:
 *   - a person the server would refuse has no Invoke, a chord that stays
 *     the focused field's own, and a result handed no Re-invoke, unary
 *     or stream; the place button stays;
 *   - a person the server answers has every road, and each invokes;
 *   - a role taken while the tab is open takes Invoke with it;
 *   - on a browser surface, which sends for whoever sits at it, the
 *     server's answer is not asked.
 *
 * The plane is a stand-in that holds the call and its result and keeps
 * the answer the editor hands it; the place it names is the real
 * reader's answer over each surface's facts.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The target's field reads the variable settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { ExecutionPlaceFacts } from '@openheaders/core/execution-place';
import type { ExecutedGrpcSnapshot } from '@openheaders/core/types';
import { buildEmptyGrpcRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import GrpcRequestEditor from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcRequestEditor';
import type { GrpcInvokePlane } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcInvokePlane';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted(
  (): {
    plane: GrpcInvokePlane | null;
    /** What the editor last handed its plane as the server's answer. */
    planeAnswer: boolean | null;
  } => ({ plane: null, planeAnswer: null }),
);

vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/useGrpcInvokePlane', () => ({
  useGrpcInvokePlane: (input: { maySendAtServer: boolean }) => {
    h.planeAnswer = input.maySendAtServer;
    return h.plane;
  },
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({ collections: [], collectionTrees: [], folders: [], updateGrpcRequest: vi.fn() }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => [] }));

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

// The two result panes stand as their one road each.
vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/GrpcResponsePane', () => ({
  default: ({ onReinvoke }: { onReinvoke?: () => void }) => (
    <button type="button" data-testid="unary-reinvoke" disabled={onReinvoke === undefined} onClick={onReinvoke} />
  ),
}));
vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/GrpcStreamPane', () => ({
  default: ({ onReinvoke }: { onReinvoke?: () => void }) => (
    <button type="button" data-testid="stream-reinvoke" disabled={onReinvoke === undefined} onClick={onReinvoke} />
  ),
}));

const testIdentity = resolveWorkbenchIdentity();
const invoke = vi.fn(async (): Promise<void> => undefined);

const SAY_HELLO = buildEmptyGrpcRequest({
  uid: 'grpc0001',
  path: 'requests/greeter-col00001/say-hello-grpc0001',
  name: 'Say hello',
});

const AN_ANSWER: ExecutedGrpcSnapshot = {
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

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
  h.plane = null;
  h.planeAnswer = null;
});

function planeOn(facts: ExecutionPlaceFacts, result: Partial<GrpcInvokePlane>): GrpcInvokePlane {
  return {
    invoking: false,
    response: null,
    responseShape: 'unary',
    streamSession: null,
    live: null,
    invokeDisabledReason: null,
    executionPlace: placeOver(facts, { kind: 'grpc' }),
    handleInvoke: invoke,
    handleCancelInvoke: () => undefined,
    handleClearResponse: () => undefined,
    handleSaveResponse: async () => undefined,
    canSaveResponse: false,
    clientStreamShape: false,
    clientStreamActive: false,
    handleSendStreamMessage: async () => undefined,
    handleEndStreaming: () => undefined,
    sending: false,
    sendFailures: 0,
    ...result,
  };
}

function tab(maySendAtServer: boolean) {
  return (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <GrpcRequestEditor
              entity={SAY_HELLO}
              workspaceId="ws-shown"
              mayImportSpec
              mayGenerateCollection
              maySaveResponse
              maySendAtServer={maySendAtServer}
            />
          </InAShownWorkspace>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>
  );
}

const A_UNARY_RESULT: Partial<GrpcInvokePlane> = { response: AN_ANSWER };
const A_STREAM_RESULT: Partial<GrpcInvokePlane> = { response: AN_ANSWER, responseShape: 'stream' };

function mount(facts: ExecutionPlaceFacts, maySendAtServer: boolean, result: Partial<GrpcInvokePlane> = {}) {
  h.plane = planeOn(facts, result);
  return render(tab(maySendAtServer));
}

const placeButton = (): HTMLElement | null => screen.queryByTestId('execution-place-chip');
const invokeButton = (): HTMLElement | null => screen.queryByTestId('grpc-invoke-button');

/** ⌘+Enter from inside the editor; whether the key was left to the focused field. */
function chordLeftToTheField(): boolean {
  const inside = placeButton();
  if (inside === null) throw new Error('the editor is not drawn');
  return fireEvent.keyDown(inside, { key: 'Enter', metaKey: true });
}

describe("a gRPC request's Invoke on a tab its server serves", () => {
  it('is on no road for a person the server would refuse, and the place button stays', () => {
    mount(aServedTab(false), false, A_UNARY_RESULT);

    expect(invokeButton()).toBeNull();
    expect(placeButton()).not.toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    expect(screen.getByTestId('unary-reinvoke')).toHaveProperty('disabled', true);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('hands a stream’s result no Re-invoke for a person the server would refuse', () => {
    mount(aServedTab(false), false, A_STREAM_RESULT);

    expect(screen.getByTestId('stream-reinvoke')).toHaveProperty('disabled', true);
  });

  it('hands its plane what the server answers the person', () => {
    mount(aServedTab(false), false);
    expect(h.planeAnswer).toBe(false);
    cleanup();

    mount(aServedTab(true), true);
    expect(h.planeAnswer).toBe(true);
  });

  it('is on every road for a person the server answers, and each invokes', () => {
    mount(aServedTab(true), true, A_UNARY_RESULT);

    fireEvent.click(invokeButton() ?? document.body);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(chordLeftToTheField()).toBe(false);
    expect(invoke).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTestId('unary-reinvoke'));
    expect(invoke).toHaveBeenCalledTimes(3);
  });

  it('hands a stream’s result a Re-invoke that invokes, for a person the server answers', () => {
    mount(aServedTab(true), true, A_STREAM_RESULT);

    fireEvent.click(screen.getByTestId('stream-reinvoke'));
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('goes with a role taken while the tab is open, and comes back with it', () => {
    const view = mount(aServedTab(true), true);
    expect(invokeButton()).not.toBeNull();

    view.rerender(tab(false));
    expect(invokeButton()).toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    expect(invoke).not.toHaveBeenCalled();

    view.rerender(tab(true));
    expect(invokeButton()).not.toBeNull();
  });
});

describe("a gRPC request's Invoke on a browser surface", () => {
  it('is there for a person the workspace’s server would refuse: the device sends for them', () => {
    mount(aBrowserWithAServer(false), false, A_UNARY_RESULT);

    fireEvent.click(invokeButton() ?? document.body);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(chordLeftToTheField()).toBe(false);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('unary-reinvoke')).toHaveProperty('disabled', false);
  });
});
