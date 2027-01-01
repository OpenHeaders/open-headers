// @vitest-environment jsdom
/**
 * A WebSocket request's Connect where the workspace's server opens its
 * socket and judges the person — a tab that server serves. Pins:
 *   - a person the server would refuse has no Connect, a chord that
 *     stays the focused field's own, and a settled session handed no
 *     Reconnect; the place button stays;
 *   - a person the server answers has every road, and each connects;
 *   - a role taken while the tab is open takes Connect with it;
 *   - on a browser surface, which sends for whoever sits at it, the
 *     server's answer is not asked.
 *
 * The plane is a stand-in that holds the session and keeps the answer
 * the editor hands it; the place it names is the real reader's answer
 * over each surface's facts.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The target's field reads the variable settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { ExecutionPlaceFacts } from '@openheaders/core/execution-place';
import type { ExecutedWsSnapshot } from '@openheaders/core/types';
import { buildEmptyWebSocketRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import type { WsSessionPlane } from '@openheaders/ui/workbench/components/websocket-request-editor/useWsSessionPlane';
import WebSocketRequestEditor from '@openheaders/ui/workbench/components/websocket-request-editor/WebSocketRequestEditor';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted(
  (): {
    plane: WsSessionPlane | null;
    /** What the editor last handed its plane as the server's answer. */
    planeAnswer: boolean | null;
  } => ({ plane: null, planeAnswer: null }),
);

vi.mock('@openheaders/ui/workbench/components/websocket-request-editor/useWsSessionPlane', () => ({
  useWsSessionPlane: (input: { maySendAtServer: boolean }) => {
    h.planeAnswer = input.maySendAtServer;
    return h.plane;
  },
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({ collections: [], collectionTrees: [], folders: [], updateWebSocketRequest: vi.fn() }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => [] }));

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

// The session's pane stands as its one road.
vi.mock('@openheaders/ui/workbench/components/websocket-request-editor/WsSessionPane', () => ({
  default: ({ onReconnect }: { onReconnect?: () => void }) => (
    <button type="button" data-testid="session-reconnect" disabled={onReconnect === undefined} onClick={onReconnect} />
  ),
}));

const testIdentity = resolveWorkbenchIdentity();
const connect = vi.fn(async (): Promise<void> => undefined);

const TICKER = buildEmptyWebSocketRequest({
  uid: 'wsrq0001',
  path: 'requests/feeds-col00001/ticker-wsrq0001',
  name: 'Ticker',
  flavor: 'raw',
});

const A_SETTLED_SESSION: ExecutedWsSnapshot = {
  outcome: { kind: 'connected' },
  protocol: '',
  extensions: '',
  messages: [],
  droppedMessages: 0,
  close: { code: 1000, reason: '', wasClean: true },
  durationMs: 1200,
};

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
  h.plane = null;
  h.planeAnswer = null;
});

function planeOn(facts: ExecutionPlaceFacts, snapshot: ExecutedWsSnapshot | null): WsSessionPlane {
  return {
    inFlight: false,
    sessionOpen: false,
    reconnecting: false,
    snapshot,
    timing: null,
    live: null,
    sending: false,
    sendFailures: 0,
    hostNotice: null,
    connectDisabledReason: null,
    executionPlace: placeOver(facts, { kind: 'websocket' }),
    handleConnect: connect,
    handleDisconnect: () => undefined,
    handleReconnectNow: () => undefined,
    handleSendMessage: async () => undefined,
    handleClearSession: () => undefined,
    handleSaveResponse: async () => undefined,
    canSaveResponse: false,
  };
}

function tab(maySendAtServer: boolean) {
  return (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <WebSocketRequestEditor
              entity={TICKER}
              workspaceId="ws-shown"
              mayCreateSpec
              maySaveResponse
              maySendAtServer={maySendAtServer}
            />
          </InAShownWorkspace>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>
  );
}

/** Mount the request's tab on a surface, a settled session in its pane. */
function mount(facts: ExecutionPlaceFacts, maySendAtServer: boolean) {
  h.plane = planeOn(facts, A_SETTLED_SESSION);
  return render(tab(maySendAtServer));
}

const placeButton = (): HTMLElement | null => screen.queryByTestId('execution-place-chip');
const connectButton = (): HTMLElement | null => screen.queryByTestId('websocket-connect-button');

/** ⌘+Enter from inside the editor; whether the key was left to the focused field. */
function chordLeftToTheField(): boolean {
  const inside = placeButton();
  if (inside === null) throw new Error('the editor is not drawn');
  return fireEvent.keyDown(inside, { key: 'Enter', metaKey: true });
}

describe("a WebSocket request's Connect on a tab its server serves", () => {
  it('is on no road for a person the server would refuse, and the place button stays', () => {
    mount(aServedTab(false), false);

    expect(connectButton()).toBeNull();
    expect(placeButton()).not.toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    expect(screen.getByTestId('session-reconnect')).toHaveProperty('disabled', true);
    expect(connect).not.toHaveBeenCalled();
  });

  it('hands its plane what the server answers the person', () => {
    mount(aServedTab(false), false);
    expect(h.planeAnswer).toBe(false);
    cleanup();

    mount(aServedTab(true), true);
    expect(h.planeAnswer).toBe(true);
  });

  it('is on every road for a person the server answers, and each connects', () => {
    mount(aServedTab(true), true);

    fireEvent.click(connectButton() ?? document.body);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(chordLeftToTheField()).toBe(false);
    expect(connect).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTestId('session-reconnect'));
    expect(connect).toHaveBeenCalledTimes(3);
  });

  it('goes with a role taken while the tab is open, and comes back with it', () => {
    const view = mount(aServedTab(true), true);
    expect(connectButton()).not.toBeNull();

    view.rerender(tab(false));
    expect(connectButton()).toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    expect(connect).not.toHaveBeenCalled();

    view.rerender(tab(true));
    expect(connectButton()).not.toBeNull();
  });
});

describe("a WebSocket request's Connect on a browser surface", () => {
  it('is there for a person the workspace’s server would refuse: the device sends for them', () => {
    mount(aBrowserWithAServer(false), false);

    fireEvent.click(connectButton() ?? document.body);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(chordLeftToTheField()).toBe(false);
    expect(connect).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('session-reconnect')).toHaveProperty('disabled', false);
  });
});
