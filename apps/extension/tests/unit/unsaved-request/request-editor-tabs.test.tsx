/**
 * The four request tab bodies over a request no collection holds yet —
 * `GrpcRequestEditorTab`, `WebSocketRequestEditorTab`,
 * `MqttRequestEditorTab`, `GraphqlRequestEditorTab` — and what their
 * editors tell the shell meanwhile (`useUnsavedWork`).
 *
 * Pins, for each kind:
 *   - the tab's own request mounts the editor, with a Save that hands
 *     it over and no Save Response;
 *   - once the workspace holds the request the SAME editor goes on over
 *     the workspace's (it is not mounted again), Save writes and Save
 *     Response is the person's again, and the tab is told to let go of
 *     its own;
 *   - a saved request's tab is told nothing, and a tab with neither
 *     shows the not-found panel.
 */

import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyWebSocketRequest,
} from '@openheaders/core/utils';
import { useUnsavedWork } from '@openheaders/ui/workbench/components/shared/use-unsaved-work';
import { unsavedRequestPath } from '@openheaders/ui/workbench/unsaved-request';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { type ReactElement, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Named {
  uid: string;
  name: string;
}

interface EditorProps {
  entity: Named;
  maySaveResponse: boolean;
  onSaveUnsaved?: (request: Named) => void;
}

const seen = vi.hoisted(() => ({
  lists: { grpcRequests: [], websocketRequests: [], mqttRequests: [], graphqlRequests: [] } as Record<
    string,
    unknown[]
  >,
  props: null as unknown,
  mounts: 0,
}));

/** Stands in for a kind's editor: keeps what it was handed, and counts its mounts. */
function EditorStandIn(props: EditorProps): ReactElement {
  seen.props = props;
  useEffect(() => {
    seen.mounts += 1;
  }, []);
  return <div data-testid="editor">{props.entity.name}</div>;
}

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({ useRequests: () => seen.lists }));
vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/GrpcRequestEditor', () => ({
  default: EditorStandIn,
}));
vi.mock('@openheaders/ui/workbench/components/websocket-request-editor/WebSocketRequestEditor', () => ({
  default: EditorStandIn,
}));
vi.mock('@openheaders/ui/workbench/components/mqtt-request-editor/MqttRequestEditor', () => ({
  default: EditorStandIn,
}));
vi.mock('@openheaders/ui/workbench/components/graphql-request-editor/GraphqlRequestEditor', () => ({
  default: EditorStandIn,
}));

const { default: GrpcRequestEditorTab } = await import(
  '@openheaders/ui/workbench/components/grpc-request-editor/GrpcRequestEditorTab'
);
const { default: WebSocketRequestEditorTab } = await import(
  '@openheaders/ui/workbench/components/websocket-request-editor/WebSocketRequestEditorTab'
);
const { default: MqttRequestEditorTab } = await import(
  '@openheaders/ui/workbench/components/mqtt-request-editor/MqttRequestEditorTab'
);
const { default: GraphqlRequestEditorTab } = await import(
  '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlRequestEditorTab'
);

const UID = 'req00001';
const AT = { uid: UID, name: 'New Request', path: unsavedRequestPath('New Request', UID) };
const SHARED = { workspaceId: 'ws000001', maySaveResponse: true, maySendAtServer: true };

interface TabOptions {
  unsaved: boolean;
  onSaved?: () => void;
  onSaveUnsaved?: (request: Named) => void;
}

interface KindUnderTest {
  kind: string;
  list: string;
  held: Named;
  tab: (options: TabOptions) => ReactElement;
}

const GRPC = buildEmptyGrpcRequest(AT);
const WEBSOCKET = buildEmptyWebSocketRequest({ ...AT, flavor: 'raw' });
const MQTT = buildEmptyMqttRequest(AT);
const GRAPHQL = buildEmptyGraphqlRequest(AT);

const KINDS: readonly KindUnderTest[] = [
  {
    kind: 'a gRPC request',
    list: 'grpcRequests',
    held: GRPC,
    tab: ({ unsaved, onSaved, onSaveUnsaved }) => (
      <GrpcRequestEditorTab
        {...SHARED}
        mayImportSpec
        mayGenerateCollection
        grpcRequestUid={UID}
        {...(unsaved ? { unsavedRequest: GRPC } : {})}
        {...(onSaved ? { onSaved } : {})}
        {...(onSaveUnsaved ? { onSaveUnsaved } : {})}
      />
    ),
  },
  {
    kind: 'a WebSocket request',
    list: 'websocketRequests',
    held: WEBSOCKET,
    tab: ({ unsaved, onSaved, onSaveUnsaved }) => (
      <WebSocketRequestEditorTab
        {...SHARED}
        mayCreateSpec
        websocketRequestUid={UID}
        {...(unsaved ? { unsavedRequest: WEBSOCKET } : {})}
        {...(onSaved ? { onSaved } : {})}
        {...(onSaveUnsaved ? { onSaveUnsaved } : {})}
      />
    ),
  },
  {
    kind: 'an MQTT request',
    list: 'mqttRequests',
    held: MQTT,
    tab: ({ unsaved, onSaved, onSaveUnsaved }) => (
      <MqttRequestEditorTab
        {...SHARED}
        mayCreateSpec
        mqttRequestUid={UID}
        {...(unsaved ? { unsavedRequest: MQTT } : {})}
        {...(onSaved ? { onSaved } : {})}
        {...(onSaveUnsaved ? { onSaveUnsaved } : {})}
      />
    ),
  },
  {
    kind: 'a GraphQL request',
    list: 'graphqlRequests',
    held: GRAPHQL,
    tab: ({ unsaved, onSaved, onSaveUnsaved }) => (
      <GraphqlRequestEditorTab
        {...SHARED}
        mayImportSpec
        graphqlRequestUid={UID}
        {...(unsaved ? { unsavedRequest: GRAPHQL } : {})}
        {...(onSaved ? { onSaved } : {})}
        {...(onSaveUnsaved ? { onSaveUnsaved } : {})}
      />
    ),
  },
];

const handed = (): EditorProps => seen.props as EditorProps;

beforeEach(() => {
  seen.lists = { grpcRequests: [], websocketRequests: [], mqttRequests: [], graphqlRequests: [] };
  seen.props = null;
  seen.mounts = 0;
});

afterEach(cleanup);

describe.each(KINDS)('the tab of $kind', ({ list, held, tab }) => {
  it('mounts the editor over the tab’s own request, with a Save that hands it over and no Save Response', () => {
    const onSaveUnsaved = vi.fn();
    const onSaved = vi.fn();
    render(tab({ unsaved: true, onSaved, onSaveUnsaved }));

    expect(handed().entity).toBe(held);
    expect(handed().onSaveUnsaved).toBe(onSaveUnsaved);
    expect(handed().maySaveResponse).toBe(false);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('goes on over the workspace’s request once it is saved: the same editor, and the tab lets go of its own', () => {
    const onSaved = vi.fn();
    const onSaveUnsaved = vi.fn();
    const { rerender } = render(tab({ unsaved: true, onSaved, onSaveUnsaved }));
    const saved = { ...held, name: 'List orders', path: 'requests/checkout-col00001/list-orders-req00001' };

    seen.lists = { ...seen.lists, [list]: [saved] };
    rerender(tab({ unsaved: true, onSaved, onSaveUnsaved }));

    expect(seen.mounts).toBe(1);
    expect(handed().entity).toBe(saved);
    expect(handed().onSaveUnsaved).toBeUndefined();
    expect(handed().maySaveResponse).toBe(true);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('tells a saved request’s tab nothing', () => {
    const onSaved = vi.fn();
    seen.lists = { ...seen.lists, [list]: [held] };
    render(tab({ unsaved: false, onSaved, onSaveUnsaved: vi.fn() }));

    expect(handed().entity).toBe(held);
    expect(handed().onSaveUnsaved).toBeUndefined();
    expect(handed().maySaveResponse).toBe(true);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('shows the not-found panel where neither the workspace nor the tab holds the request', () => {
    render(tab({ unsaved: false }));

    expect(screen.queryByTestId('editor')).toBeNull();
    expect(seen.props).toBeNull();
  });
});

describe('what an editor tells its shell of a request no collection holds yet', () => {
  it('is unsaved and holds no work until something is typed', () => {
    const untouched = renderHook(() => useUnsavedWork(true, 'New Request', false)).result.current;
    const typed = renderHook(() => useUnsavedWork(true, 'New Request', true)).result.current;

    expect(untouched).toEqual({ isDirty: true, nothingTyped: true });
    expect(typed).toEqual({ isDirty: true, nothingTyped: false });
  });

  it('holds work once it is renamed', () => {
    const { result, rerender } = renderHook(({ name }) => useUnsavedWork(true, name, false), {
      initialProps: { name: 'New Request' },
    });

    rerender({ name: 'List orders' });

    expect(result.current).toEqual({ isDirty: true, nothingTyped: false });
  });

  it('is the form’s own answer once the request is saved', () => {
    expect(renderHook(() => useUnsavedWork(false, 'List orders', false)).result.current).toEqual({
      isDirty: false,
      nothingTyped: false,
    });
    expect(renderHook(() => useUnsavedWork(false, 'List orders', true)).result.current).toEqual({
      isDirty: true,
      nothingTyped: false,
    });
  });
});
