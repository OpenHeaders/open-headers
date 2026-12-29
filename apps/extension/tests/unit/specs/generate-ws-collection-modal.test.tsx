/**
 * GenerateWsCollectionModal — the AsyncAPI spec editor's Generate
 * Collection action. Pins:
 *   - the modal pre-fills the name from the spec entity and counts
 *     each family it will make;
 *   - the tree beside the name is the collection that will be made:
 *     flat, the WebSocket rows and then the MQTT rows;
 *   - Generate lands in that order and records `specLink`
 *     {specUid, sourceHash};
 *   - the operations left out are named on one line that gives the
 *     reason in words;
 *   - a document with no server the app can dial shows that alone and
 *     disables Generate.
 */

import { hashImportSource } from '@openheaders/core/import';
import type { Spec } from '@openheaders/core/types';
import { RequestsContext, type RequestsContextValue } from '@openheaders/ui/context';
import GenerateWsCollectionModal from '@openheaders/ui/workbench/components/specs/GenerateWsCollectionModal';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

afterEach(cleanup);

const WS_SERVER = '  live:\n    host: ws.openheaders.io\n    protocol: wss';
const MQTT_SERVER = '  broker:\n    host: broker.openheaders.io:1883\n    protocol: mqtt';

function doc(servers: string, operations: string[] = []): string {
  return [
    'asyncapi: 3.0.0',
    'info:',
    '  title: Sensors API',
    '  version: 1.0.0',
    'servers:',
    ...servers.split('\n'),
    'channels:',
    '  temperature:',
    '    address: sensors/temperature',
    'operations:',
    '  sendReading:',
    '    action: send',
    '    channel:',
    '      $ref: "#/channels/temperature"',
    '  onReading:',
    '    action: receive',
    '    channel:',
    '      $ref: "#/channels/temperature"',
    ...operations,
    '',
  ].join('\n');
}

const BOTH = doc(`${WS_SERVER}\n${MQTT_SERVER}`);

function makeSpec(content: string): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/sensors-spc00001',
    name: 'Sensors API',
    format: 'asyncapi',
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content }],
  };
}

/** The tree's rows as drawn: a row's id, its kind's tag where it has one, its name. */
function drawn(): string[] {
  return [...document.querySelectorAll('[data-testid="planned-collection-tree"] [data-item-id]')].map((row) => {
    const name = row.querySelector('.rules-sidebar-item-label')?.textContent ?? '';
    const tag = (row.textContent ?? '').slice(0, -name.length || undefined);
    return [row.getAttribute('data-item-id'), tag, name].filter((part) => part !== '').join(' ');
  });
}

function makeRequestsValue(overrides: Partial<RequestsContextValue> = {}): RequestsContextValue {
  return {
    requests: [],
    collections: [],
    folders: [],
    collectionTrees: [],
    isReady: true,
    getRequest: vi.fn(async () => null),
    createRequest: vi.fn(async () => null),
    updateRequest: vi.fn(async () => ({ ok: false as const, reason: 'other' as const, message: 'not wired' })),
    deleteRequest: vi.fn(async () => false),
    grpcRequests: [],
    createGrpcRequest: vi.fn(async () => null),
    updateGrpcRequest: vi.fn(async () => ({ ok: false as const, reason: 'other' as const, message: 'not wired' })),
    deleteGrpcRequest: vi.fn(async () => false),
    websocketRequests: [],
    createWebSocketRequest: vi.fn(async () => null),
    updateWebSocketRequest: vi.fn(async () => ({
      ok: false as const,
      reason: 'other' as const,
      message: 'not wired',
    })),
    deleteWebSocketRequest: vi.fn(async () => false),
    mqttRequests: [],
    createMqttRequest: vi.fn(async () => null),
    updateMqttRequest: vi.fn(async () => ({
      ok: false as const,
      reason: 'other' as const,
      message: 'not wired',
    })),
    deleteMqttRequest: vi.fn(async () => false),
    graphqlRequests: [],
    createGraphqlRequest: vi.fn(async () => null),
    updateGraphqlRequest: vi.fn(async () => ({
      ok: false as const,
      reason: 'other' as const,
      message: 'not wired',
    })),
    deleteGraphqlRequest: vi.fn(async () => false),
    createCollection: vi.fn(async () => null),
    renameCollection: vi.fn(async () => false),
    deleteCollection: vi.fn(async () => false),
    createFolder: vi.fn(async () => null),
    renameFolder: vi.fn(async () => false),
    deleteFolder: vi.fn(async () => false),
    setCollectionScripts: vi.fn(async () => false),
    setFolderScripts: vi.fn(async () => false),
    setCollectionAuth: vi.fn(async () => true),
    setFolderAuth: vi.fn(async () => false),
    setCollectionVariables: vi.fn(async () => true),
    setCollectionSpecLink: vi.fn(async () => true),
    execute: vi.fn(async () => null),
    executeGrpc: vi.fn(async () => null),
    reflectGrpc: vi.fn(async () => null),
    executeWebSocket: vi.fn(async () => null),
    executeMqtt: vi.fn(async () => null),
    executeGraphql: vi.fn(async () => null),
    executeGraphqlSubscription: vi.fn(async () => null),
    convertRequestToGraphql: vi.fn(async () => null),
    ...overrides,
  };
}

function renderModal(
  value: RequestsContextValue,
  content: string,
  props: Partial<React.ComponentProps<typeof GenerateWsCollectionModal>> = {},
): { onCancel: ReturnType<typeof vi.fn> } {
  const onCancel = vi.fn();
  render(
    <App>
      <RequestsContext.Provider value={value}>
        <GenerateWsCollectionModal
          open
          spec={makeSpec(content)}
          content={content}
          editorDirty={false}
          mayGenerate
          onCancel={onCancel}
          {...props}
        />
      </RequestsContext.Provider>
    </App>,
  );
  return { onCancel };
}

describe('GenerateWsCollectionModal', () => {
  it('pre-fills the name from the spec and counts each family', () => {
    renderModal(makeRequestsValue(), BOTH);
    expect((screen.getByTestId('spec-generate-name') as HTMLInputElement).value).toBe('Sensors API');
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe('2 WebSocket requests · 2 MQTT requests');
  });

  it('draws the collection it will make flat, the WebSocket rows and then the MQTT rows', () => {
    renderModal(makeRequestsValue(), BOTH);
    expect(drawn()).toEqual([
      'planned:collection Sensors API',
      'planned:request:0 WS sendReading',
      'planned:request:1 WS onReading',
      'planned:request:2 MQTT sendReading',
      'planned:request:3 MQTT onReading',
    ]);

    fireEvent.change(screen.getByTestId('spec-generate-name'), { target: { value: 'Sensors' } });
    expect(drawn()[0]).toBe('planned:collection Sensors');
  });

  it('draws one family alone for a document that names one server', () => {
    renderModal(makeRequestsValue(), doc(MQTT_SERVER));
    expect(drawn()).toEqual([
      'planned:collection Sensors API',
      'planned:request:0 MQTT sendReading',
      'planned:request:1 MQTT onReading',
    ]);
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe('2 MQTT requests');
  });

  it('lands the requests in the order drawn, then records the specLink', async () => {
    const landed: string[] = [];
    const createCollection = vi.fn(async (name: string) => ({
      schemaVersion: 5 as const,
      uid: 'col00001',
      path: `requests/${name}`,
      name,
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    }));
    const createWebSocketRequest = vi.fn<RequestsContextValue['createWebSocketRequest']>(async (input) => {
      landed.push(`WS ${input.name} ${input.parentPath}`);
      return null;
    });
    const createMqttRequest = vi.fn<RequestsContextValue['createMqttRequest']>(async (input) => {
      landed.push(`MQTT ${input.name} ${input.parentPath}`);
      return null;
    });
    const setCollectionSpecLink = vi.fn(async () => true);
    const { onCancel } = renderModal(
      makeRequestsValue({ createCollection, createWebSocketRequest, createMqttRequest, setCollectionSpecLink }),
      BOTH,
    );

    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    const expectedHash = await hashImportSource(BOTH);
    await waitFor(() => {
      expect(setCollectionSpecLink).toHaveBeenCalledWith('col00001', {
        specUid: 'spc00001',
        sourceHash: expectedHash,
      });
    });
    expect(landed).toEqual([
      'WS sendReading requests/Sensors API',
      'WS onReading requests/Sensors API',
      'MQTT sendReading requests/Sensors API',
      'MQTT onReading requests/Sensors API',
    ]);
    // A spec brings the collection in: it is made with the word of arrival.
    expect(createCollection).toHaveBeenCalledWith('Sensors API', { arrival: true });
    expect(onCancel).toHaveBeenCalled();
  });

  it('names the operations left out on one line, with the reason in words', () => {
    renderModal(
      makeRequestsValue(),
      doc(WS_SERVER, [
        '  sendAlert:',
        '    action: send',
        '    channel:',
        '      $ref: "#/channels/alerts"',
        '  onAlert:',
        '    action: receive',
        '    channel:',
        '      $ref: "#/channels/alerts"',
      ]),
    );
    expect(screen.getByTestId('spec-generate-ws-skipped').textContent).toBe(
      '2 operations left out (sendAlert, onAlert) — the document has no such channel.',
    );
    expect(drawn()).toEqual([
      'planned:collection Sensors API',
      'planned:request:0 WS sendReading',
      'planned:request:1 WS onReading',
    ]);
  });

  it('shows a document with no server the app can dial alone, and disables Generate', () => {
    renderModal(makeRequestsValue(), doc('  stream:\n    host: broker.openheaders.io:9092\n    protocol: kafka'));
    expect(screen.getByTestId('spec-generate-ws-no-server')).toBeTruthy();
    expect(screen.queryByTestId('planned-collection-tree')).toBeNull();
    expect(screen.queryByTestId('spec-generate-name')).toBeNull();
    expect((screen.getByTestId('spec-generate-confirm') as HTMLButtonElement).disabled).toBe(true);
  });

  it('starts no run and writes nothing once the answer is lost', () => {
    const createCollection = vi.fn(async () => null);
    renderModal(makeRequestsValue({ createCollection }), BOTH, { mayGenerate: false });

    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    // A run would have the button turning at once.
    expect(screen.getByTestId('spec-generate-confirm').className).not.toContain('ant-btn-loading');
    expect(createCollection).not.toHaveBeenCalled();
  });
});
