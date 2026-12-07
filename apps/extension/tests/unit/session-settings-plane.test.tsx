// @vitest-environment jsdom
/**
 * The three session Settings tabs (WebSocket · MQTT · gRPC) on the
 * ANCESTOR PLANE — and their Runs on row, the request-only second door
 * to this device's execution place (Automatic when unset, a pick a draft
 * edit, never a container's row) — the request rows of the settings-inheritance
 * cascade: an inherited knob reads as the placeholder (a switch as its
 * effective state) with the "Inherited from …" line and the Edit in
 * parent opener; an own value shadows it (explicit wins — whatever
 * the value); the reset arrow clears back to inherit; the tab's draft
 * seam passes the tri-state knobs straight through (a toggle writes the
 * explicit boolean, a reset writes `undefined`, the request-only
 * strings keep their '' ↔ absent mapping). The MQTT tab's saved-baseline
 * plane rides the same rows: the knobs the editor names as unsaved dot
 * salmon, the request-only rows included.
 *
 * The Runs on row lists no Server for a person who may not run a
 * request, unless the request is already set to it.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { GrpcRequest, InheritedSettingSource, MqttRequest, WebSocketRequest } from '@openheaders/core/types';
import { type HeldActs, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { draftFromGrpcRequest } from '@openheaders/ui/workbench/components/grpc-request-editor/draft';
import GrpcSettingsRows from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcSettingsRows';
import GrpcSettingsTab from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcSettingsTab';
import { draftFromMqttRequest } from '@openheaders/ui/workbench/components/mqtt-request-editor/draft';
import MqttSettingsRows from '@openheaders/ui/workbench/components/mqtt-request-editor/MqttSettingsRows';
import MqttSettingsTab from '@openheaders/ui/workbench/components/mqtt-request-editor/MqttSettingsTab';
import type { InheritedSettingsView } from '@openheaders/ui/workbench/components/shared/inherited-settings/inherited-settings';
import { draftFromWebSocketRequest } from '@openheaders/ui/workbench/components/websocket-request-editor/draft';
import WebSocketSettingsRows from '@openheaders/ui/workbench/components/websocket-request-editor/WebSocketSettingsRows';
import WebSocketSettingsTab from '@openheaders/ui/workbench/components/websocket-request-editor/WebSocketSettingsTab';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../helpers/held-acts';

const { mockUseTrustedRoots, mockUseDeviceTrust, mockHeldActs } = vi.hoisted(() => ({
  mockUseTrustedRoots: vi.fn(() => []),
  mockUseDeviceTrust: vi.fn(() => ({ certificates: [], ready: true })),
  mockHeldActs: vi.fn<(workspaceId: string | null) => HeldActs>(),
}));

// The person's answers are handed in by the suite: the read off the
// page's mirror has suites of its own.
vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => mockHeldActs(workspaceId),
}));

vi.mock('@openheaders/ui/shared/device-trust', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/shared/device-trust')>()),
  useDeviceTrust: () => mockUseDeviceTrust(),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useTrustedRoots', () => ({
  useTrustedRoots: mockUseTrustedRoots,
}));

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

beforeEach(() => {
  mockHeldActs.mockReset();
  mockHeldActs.mockReturnValue(A_PERSON_WHO_HOLDS_EVERYTHING);
});

afterEach(() => {
  unregisterCapability('requestRuntime');
  cleanup();
});

const websocketRequest = (overrides: Partial<WebSocketRequest> = {}): WebSocketRequest => ({
  schemaVersion: 5,
  uid: 'wsrq0001',
  path: 'requests/live-events-wsrq0001',
  name: 'Live Events',
  url: 'wss://events.openheaders.io/live',
  flavor: 'socketio',
  subprotocols: [],
  headers: [],
  params: [],
  message: '',
  ...overrides,
});

const mqttRequest = (overrides: Partial<MqttRequest> = {}): MqttRequest => ({
  schemaVersion: 5,
  uid: 'mqrq0001',
  path: 'requests/telemetry-mqrq0001',
  name: 'Telemetry',
  url: 'mqtts://broker.openheaders.io:8883',
  topic: 'devices/1/telemetry',
  payload: '{}',
  topics: [],
  savedMessages: [],
  userProperties: [],
  ...overrides,
});

const grpcRequest = (overrides: Partial<GrpcRequest> = {}): GrpcRequest => ({
  schemaVersion: 5,
  uid: 'grpc0001',
  path: 'requests/library-grpc0001',
  name: 'Create Book',
  url: 'grpc.openheaders.io:443',
  tls: true,
  method: { service: 'library.v1.Library', rpc: 'CreateBook' },
  message: '{}',
  metadata: [],
  ...overrides,
});

/** A collection ‘Payments’ supplying `settings` — the view the editors
 *  derive off the request's ancestry. */
function collectionView(
  settings: InheritedSettingsView['settings'],
  onOpenSource?: InheritedSettingsView['onOpenSource'],
): InheritedSettingsView {
  const sources: InheritedSettingSource[] = (Object.keys(settings) as InheritedSettingSource['key'][]).map((key) => ({
    key,
    level: 'collection',
    uid: 'col00001',
    name: 'Payments',
  }));
  return { settings, sources, onOpenSource };
}

function scoped(node: React.ReactElement): React.ReactElement {
  return <EditingScopeWorkspaceProvider workspaceId="ws-1">{node}</EditingScopeWorkspaceProvider>;
}

/** The draft the tab's `setDraft` updater produces from `draft`. */
function nextDraft<D>(setDraft: ReturnType<typeof vi.fn>, draft: D): D {
  const updater = setDraft.mock.calls.at(-1)?.[0] as (d: D) => D;
  return updater(draft);
}

describe('WebSocket Settings tab on the ancestor plane', () => {
  it('inherited knobs read as placeholders / effective switches with the line and the opener; nothing dots', () => {
    registerCapability('requestRuntime', () => 'node');
    const onOpenSource = vi.fn();
    const draft = draftFromWebSocketRequest(websocketRequest());
    render(
      scoped(
        <WebSocketSettingsTab
          draft={draft}
          setDraft={vi.fn()}
          place={{ own: undefined, pick: () => {} }}
          socketioFlavor
          inherited={collectionView(
            { timeoutMs: 30_000, sslVerification: false, autoReconnect: true, handshakePath: '/ws/' },
            onOpenSource,
          )}
        />,
      ),
    );
    expect(screen.getByText('30 s')).toBeTruthy();
    expect((screen.getByTestId('websocket-handshake-path') as HTMLInputElement).placeholder).toBe('/ws/');
    expect(screen.getByRole('switch', { name: 'SSL certificate verification' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    // The dependent reconnect rows follow the EFFECTIVE switch — on.
    expect(screen.getByRole('switch', { name: 'Reconnect automatically' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('websocket-reconnect-period')).toBeTruthy();
    const notes = screen.getAllByTestId('oh-inherited-setting-note');
    // DOM order — the groups' order (Connection · resilience · Socket.IO · TLS).
    expect(notes.map((n) => n.getAttribute('data-key'))).toEqual([
      'timeoutMs',
      'autoReconnect',
      'handshakePath',
      'sslVerification',
    ]);
    fireEvent.click(within(notes[0]).getByTestId('oh-inherited-setting-edit-in-parent'));
    expect(onOpenSource).toHaveBeenCalledWith('collection', 'col00001', 'Payments');
    // Nothing inherited is the request's own — no reset on those rows
    // (the namespace, request-only, is the URL's own path and does reset).
    for (const label of [
      'Connect timeout',
      'SSL certificate verification',
      'Handshake path',
      'Reconnect automatically',
    ]) {
      expect(screen.queryByRole('button', { name: `Reset ${label} to default` })).toBeNull();
    }
  });

  it('a toggle on the plane writes the explicit boolean into the draft; reset writes undefined (inherit)', () => {
    registerCapability('requestRuntime', () => 'node');
    const setDraft = vi.fn();
    const draft = draftFromWebSocketRequest(websocketRequest({ flavor: 'raw' }));
    render(
      scoped(
        <WebSocketSettingsTab
          draft={draft}
          setDraft={setDraft}
          place={{ own: undefined, pick: () => {} }}
          socketioFlavor={false}
          inherited={collectionView({ sslVerification: false })}
        />,
      ),
    );
    fireEvent.click(screen.getByRole('switch', { name: 'SSL certificate verification' }));
    // Explicit wins: the request now pins verification ON over the
    // collection's off — an explicit `true`, never a "default" absence.
    expect(nextDraft(setDraft, draft).sslVerification).toBe(true);
    cleanup();
    const own = draftFromWebSocketRequest(websocketRequest({ flavor: 'raw', sslVerification: true, timeoutMs: 5_000 }));
    render(
      scoped(
        <WebSocketSettingsTab
          draft={own}
          setDraft={setDraft}
          place={{ own: undefined, pick: () => {} }}
          socketioFlavor={false}
          inherited={collectionView({ sslVerification: false, timeoutMs: 30_000 })}
        />,
      ),
    );
    // Own values over the collection's — the lines turn into the
    // overrides reading, naming the shadowed value the row's way.
    const notes = screen.getAllByTestId('oh-inherited-setting-note');
    expect(notes.map((n) => `${n.getAttribute('data-key')}:${n.getAttribute('data-reading')}`)).toEqual([
      'timeoutMs:overrides',
      'sslVerification:overrides',
    ]);
    expect(notes[0].textContent).toContain('Overrides Collection ‘Payments’ (30 s)');
    expect(notes[1].textContent).toContain('Overrides Collection ‘Payments’ (Disabled)');
    fireEvent.click(screen.getByRole('button', { name: 'Reset SSL certificate verification to default' }));
    expect(nextDraft(setDraft, own).sslVerification).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Connect timeout to default' }));
    const cleared = nextDraft(setDraft, own);
    expect(cleared.timeoutMs).toBeUndefined();
    // The request-only namespace keeps its concrete '' spelling.
    expect(cleared.namespace).toBe('');
    expect(cleared.subprotocols).toEqual([]);
  });
});

describe('MQTT Settings tab on the ancestor plane', () => {
  it('an inherited Clean Start off reads as the effective switch with the line; a toggle writes explicit on; reset clears', () => {
    const setDraft = vi.fn();
    const draft = draftFromMqttRequest(mqttRequest());
    render(
      scoped(
        <MqttSettingsTab
          draft={draft}
          setDraft={setDraft}
          place={{ own: undefined, pick: () => {} }}
          v5
          inherited={collectionView({ cleanStart: false, keepAlive: 30 })}
        />,
      ),
    );
    const cleanStart = screen.getByRole('switch', { name: 'Clean Start' });
    expect(cleanStart.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('30 s')).toBeTruthy();
    expect(screen.getAllByTestId('oh-inherited-setting-note').map((n) => n.getAttribute('data-key'))).toEqual([
      'cleanStart',
      'keepAlive',
    ]);
    fireEvent.click(cleanStart);
    const toggled = nextDraft(setDraft, draft);
    expect(toggled.cleanStart).toBe(true);
    expect(toggled.clientId).toBe('');
    cleanup();
    const own = draftFromMqttRequest(mqttRequest({ cleanStart: true }));
    render(
      scoped(
        <MqttSettingsTab
          draft={own}
          setDraft={setDraft}
          place={{ own: undefined, pick: () => {} }}
          v5
          inherited={collectionView({ cleanStart: false })}
        />,
      ),
    );
    expect(screen.getByTestId('oh-inherited-setting-note').textContent).toContain(
      'Overrides Collection ‘Payments’ (Disabled)',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset Clean Start to default' }));
    expect(nextDraft(setDraft, own).cleanStart).toBeUndefined();
  });
});

describe('gRPC Settings tab on the ancestor plane', () => {
  it('inherited transport knobs read as placeholders with the line; an own timeout shadows and resets to inherit', () => {
    registerCapability('requestRuntime', () => 'node');
    const setDraft = vi.fn();
    const draft = draftFromGrpcRequest(grpcRequest());
    render(
      scoped(
        <GrpcSettingsTab
          draft={draft}
          setDraft={setDraft}
          place={{ own: undefined, pick: () => {} }}
          sendInvalidMessage={false}
          onSendInvalidMessageChange={() => {}}
          inherited={collectionView({ timeoutMs: 30_000, keepaliveIntervalMs: 10_000, sslVerification: false })}
        />,
      ),
    );
    expect(screen.getByText('30 s')).toBeTruthy();
    // The keepalive timeout row rides the EFFECTIVE interval — inherited, so it renders.
    expect(screen.getByTestId('grpc-keepalive-timeout')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'SSL certificate verification' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    // DOM order — Connection, then TLS & trust.
    expect(screen.getAllByTestId('oh-inherited-setting-note').map((n) => n.getAttribute('data-key'))).toEqual([
      'timeoutMs',
      'keepaliveIntervalMs',
      'sslVerification',
    ]);
    cleanup();
    const own = draftFromGrpcRequest(grpcRequest({ timeoutMs: 5_000 }));
    render(
      scoped(
        <GrpcSettingsTab
          draft={own}
          setDraft={setDraft}
          place={{ own: undefined, pick: () => {} }}
          sendInvalidMessage={false}
          onSendInvalidMessageChange={() => {}}
          inherited={collectionView({ timeoutMs: 30_000 })}
        />,
      ),
    );
    expect((screen.getByRole('combobox', { name: 'Call timeout' }) as HTMLInputElement).value).toBe('5 s');
    expect(screen.getByTestId('oh-inherited-setting-note').textContent).toContain(
      'Overrides Collection ‘Payments’ (30 s)',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset Call timeout to default' }));
    const cleared = nextDraft(setDraft, own);
    expect(cleared.timeoutMs).toBeUndefined();
    expect(cleared.sslVerification).toBeUndefined();
  });
});

describe('the Runs on row on the three session Settings tabs', () => {
  /** Open the antd select by its accessible name and pick the option. */
  function pick(option: string): void {
    const select = screen.getByRole('combobox', { name: 'Runs on' });
    fireEvent.mouseDown(select);
    fireEvent.click(select);
    fireEvent.click(screen.getByText(option));
  }

  it("WebSocket: renders in Connection reading Automatic when unset; a pick names the host's places and is handed to the place, never the draft", () => {
    const setDraft = vi.fn();
    const pickPlace = vi.fn();
    const draft = draftFromWebSocketRequest(websocketRequest());
    render(
      scoped(
        <WebSocketSettingsTab
          draft={draft}
          setDraft={setDraft}
          place={{ own: undefined, pick: pickPlace }}
          socketioFlavor={false}
        />,
      ),
    );
    const row = screen.getByTestId('websocket-execution-place');
    expect(row.textContent).toContain('Automatic');
    pick('Desktop app');
    expect(pickPlace).toHaveBeenCalledWith('desktop-app');
    expect(setDraft).not.toHaveBeenCalled();
  });

  it('MQTT: renders reading Automatic when unset; a pick is handed to the place, never the draft', () => {
    const setDraft = vi.fn();
    const pickPlace = vi.fn();
    const draft = draftFromMqttRequest(mqttRequest());
    render(
      scoped(<MqttSettingsTab draft={draft} setDraft={setDraft} place={{ own: undefined, pick: pickPlace }} v5 />),
    );
    expect(screen.getByTestId('mqtt-execution-place').textContent).toContain('Automatic');
    expect(screen.queryByRole('button', { name: 'Reset Runs on to default' })).toBeNull();
    pick('Server');
    expect(pickPlace).toHaveBeenCalledWith('workspace-server');
    expect(setDraft).not.toHaveBeenCalled();
  });

  it("gRPC: renders this device's place and a pick is handed to it; Automatic, the first option, hands unset", () => {
    const setDraft = vi.fn();
    const pickPlace = vi.fn();
    const draft = draftFromGrpcRequest(grpcRequest());
    render(
      scoped(
        <GrpcSettingsTab
          draft={draft}
          setDraft={setDraft}
          place={{ own: 'workspace-server', pick: pickPlace }}
          sendInvalidMessage={false}
          onSendInvalidMessageChange={vi.fn()}
        />,
      ),
    );
    expect(screen.getByTestId('grpc-execution-place').textContent).toContain('Server');
    // A role wears the reset arrow; Automatic (unset) does not — the always-set knob shape.
    expect(screen.getByRole('button', { name: 'Reset Runs on to default' })).toBeTruthy();
    pick('Browser extension');
    expect(pickPlace).toHaveBeenLastCalledWith('here');
    pick('Automatic');
    expect(pickPlace).toHaveBeenLastCalledWith(undefined);
    expect(setDraft).not.toHaveBeenCalled();
  });

  it("a container's section renders no Runs on row on any kind — the place is the request's, on this device", () => {
    render(
      scoped(
        <>
          <WebSocketSettingsRows scope="container" flavor="raw" value={{}} onChange={vi.fn()} />
          <MqttSettingsRows scope="container" v5 value={{}} onChange={vi.fn()} />
          <GrpcSettingsRows scope="container" value={{}} onChange={vi.fn()} />
        </>,
      ),
    );
    expect(screen.queryByRole('combobox', { name: 'Runs on' })).toBeNull();
  });

  /** The options of the open Runs on select, as their titles. */
  function listed(): string[] {
    const select = screen.getByRole('combobox', { name: 'Runs on' });
    fireEvent.mouseDown(select);
    fireEvent.click(select);
    return Array.from(document.querySelectorAll<HTMLElement>('.ant-select-item-option')).map(
      (option) => option.getAttribute('title') ?? '',
    );
  }

  const TABS: ReadonlyArray<
    [string, (own: 'workspace-server' | undefined, pickPlace: () => void) => React.ReactElement]
  > = [
    [
      'WebSocket',
      (own, pickPlace) => (
        <WebSocketSettingsTab
          draft={draftFromWebSocketRequest(websocketRequest())}
          setDraft={vi.fn()}
          place={{ own, pick: pickPlace }}
          socketioFlavor={false}
        />
      ),
    ],
    [
      'MQTT',
      (own, pickPlace) => (
        <MqttSettingsTab
          draft={draftFromMqttRequest(mqttRequest())}
          setDraft={vi.fn()}
          place={{ own, pick: pickPlace }}
          v5
        />
      ),
    ],
    [
      'gRPC',
      (own, pickPlace) => (
        <GrpcSettingsTab
          draft={draftFromGrpcRequest(grpcRequest())}
          setDraft={vi.fn()}
          place={{ own, pick: pickPlace }}
          sendInvalidMessage={false}
          onSendInvalidMessageChange={vi.fn()}
        />
      ),
    ],
  ];

  it.each(TABS)(
    '%s: who holds every act is listed the server, asked of the workspace the tab sits in',
    (_kind, tab) => {
      render(scoped(tab(undefined, vi.fn())));
      expect(listed()).toEqual(['Automatic', 'Browser extension', 'Desktop app', 'Server']);
      expect(mockHeldActs).toHaveBeenCalledWith('ws-1');
    },
  );

  it.each(TABS)('%s: a read-only member is listed no Server, and the other places stay', (_kind, tab) => {
    mockHeldActs.mockReturnValue(A_PERSON_WHO_ONLY_READS);
    const pickPlace = vi.fn();
    render(scoped(tab(undefined, pickPlace)));
    expect(listed()).toEqual(['Automatic', 'Browser extension', 'Desktop app']);
    fireEvent.click(screen.getByText('Desktop app'));
    expect(pickPlace).toHaveBeenCalledWith('desktop-app');
  });

  it.each(TABS)('%s: nobody is listed the Server before the page knows what they hold', (_kind, tab) => {
    mockHeldActs.mockReturnValue(heldActsOfKey(''));
    render(scoped(tab(undefined, vi.fn())));
    expect(listed()).toEqual(['Automatic', 'Browser extension', 'Desktop app']);
  });

  it.each(TABS)('%s: a Server the request is already set to stays shown, and can be moved off', (_kind, tab) => {
    mockHeldActs.mockReturnValue(A_PERSON_WHO_ONLY_READS);
    const pickPlace = vi.fn();
    render(scoped(tab('workspace-server', pickPlace)));
    expect(listed()).toEqual(['Automatic', 'Browser extension', 'Desktop app', 'Server']);
    fireEvent.click(screen.getByText('Browser extension'));
    expect(pickPlace).toHaveBeenCalledWith('here');
  });
});

describe('MQTT Settings tab on the saved-baseline plane', () => {
  /** The knob row around a control's test id — the dot sits beside the label. */
  function rowOf(testId: string): HTMLElement {
    const row = screen.getByTestId(testId).closest<HTMLElement>('.rules-settings-row');
    if (row === null) throw new Error(`no knob row around ${testId}`);
    return row;
  }

  it("the request-only row dots salmon with the knobs, this device's place never; an own value that is saved keeps its blue dot", () => {
    const draft = draftFromMqttRequest(mqttRequest({ clientId: 'lamp-1', keepAlive: 30 }));
    render(
      scoped(
        <MqttSettingsTab
          draft={draft}
          setDraft={vi.fn()}
          place={{ own: 'here', pick: vi.fn() }}
          v5
          unsaved={new Set(['clientId'])}
        />,
      ),
    );
    expect(within(rowOf('mqtt-client-id')).getByTestId('oh-setting-unsaved-dot')).toBeTruthy();
    const place = rowOf('mqtt-execution-place');
    expect(within(place).getByTestId('oh-setting-modified-dot')).toBeTruthy();
    expect(within(place).queryByTestId('oh-setting-unsaved-dot')).toBeNull();
    const keepAlive = rowOf('mqtt-keep-alive');
    expect(within(keepAlive).getByTestId('oh-setting-modified-dot')).toBeTruthy();
    expect(within(keepAlive).queryByTestId('oh-setting-unsaved-dot')).toBeNull();
  });

  it('without the plane the same rows read as their blue own-value dots alone', () => {
    const draft = draftFromMqttRequest(mqttRequest({ clientId: 'lamp-1' }));
    render(scoped(<MqttSettingsTab draft={draft} setDraft={vi.fn()} place={{ own: 'here', pick: vi.fn() }} v5 />));
    expect(screen.queryAllByTestId('oh-setting-unsaved-dot')).toHaveLength(0);
    expect(within(rowOf('mqtt-client-id')).getByTestId('oh-setting-modified-dot')).toBeTruthy();
  });
});
