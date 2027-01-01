// @vitest-environment jsdom
/**
 * The Spec tabs with no spec of their format in the workspace: the box
 * stands, and its open list says the fact plus one action — a jump to
 * the sidebar's SPECS section (posted through the specs-section-reveal
 * intent the shell subscribes to). Pins the fact on HTTP (OpenAPI), WS
 * and MQTT (AsyncAPI) and GraphQL, the post on click, and the specs in
 * the list the moment one of the format exists.
 */

// The box's open list measures itself.
import '../helpers/resize-observer';

import type { Spec } from '@openheaders/core/types';
import GraphqlSpecTab from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlSpecTab';
import type { GraphqlSchemaState } from '@openheaders/ui/workbench/components/graphql-request-editor/use-graphql-schema';
import MqttSpecTab from '@openheaders/ui/workbench/components/mqtt-request-editor/MqttSpecTab';
import type { MqttComposeAids } from '@openheaders/ui/workbench/components/mqtt-request-editor/useMqttComposeAids';
import { emptyDraft } from '@openheaders/ui/workbench/components/request-editor/draft';
import SpecTab from '@openheaders/ui/workbench/components/request-editor/SpecTab';
import type { WsComposeAids } from '@openheaders/ui/workbench/components/websocket-request-editor/useWsComposeAids';
import WsSpecTab from '@openheaders/ui/workbench/components/websocket-request-editor/WsSpecTab';
import {
  postSpecsSectionReveal,
  subscribeSpecsSectionReveal,
} from '@openheaders/ui/workbench/data/specs-section-reveal';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockUseSpecs } = vi.hoisted(() => ({ mockUseSpecs: vi.fn<() => Spec[]>(() => []) }));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({
  useSpecs: () => mockUseSpecs(),
}));

afterEach(() => {
  cleanup();
  mockUseSpecs.mockReset();
  mockUseSpecs.mockReturnValue([]);
});

function makeSpec(format: Spec['format']): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/books-spc00001',
    name: 'Books API',
    format,
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content: '' }],
  };
}

function aids(asyncapiSpecs: Spec[]): WsComposeAids & MqttComposeAids {
  return {
    asyncapiSpecs,
    linkedSpecUid: null,
    linkedSpec: null,
    census: { census: null, parseError: null, readAt: 0 },
    refreshCensus: () => undefined,
    exampleMessages: [],
    applyExampleMessage: () => undefined,
    browserTree: [],
    handleBrowserSelect: () => undefined,
  };
}

/** What a WebSocket or an MQTT tab is handed beside its aids. */
const HANDED = {
  workspaceId: 'ws1',
  mayCreateSpec: false,
  onLinkSpec: () => undefined,
  onUnlinkSpec: () => undefined,
};

/** A schema's reader before any fetch and with nothing linked. */
const NOTHING_YET: GraphqlSchemaState = {
  choice: 'introspection',
  schema: null,
  problems: [],
  kept: null,
  introspecting: false,
  failure: null,
  introspect: async () => null,
  refresh: () => undefined,
  readAt: 0,
};

/** Open the box a test id names and hand back its entries. */
function entriesOf(testId: string): HTMLElement[] {
  const list = screen.getByTestId(testId);
  fireEvent.mouseDown(list.querySelector('.ant-select-selector') ?? list);
  return [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')];
}

describe('specs-section reveal intent', () => {
  it('reaches every subscriber and stops after unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSpecsSectionReveal(listener);
    postSpecsSectionReveal();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    postSpecsSectionReveal();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('HTTP Spec tab with no OpenAPI spec in the workspace', () => {
  const tab = () => (
    <SpecTab
      workspaceId="ws1"
      collection={undefined}
      requestName="Books"
      draft={emptyDraft()}
      setDraft={() => undefined}
      mayCreateSpec={false}
    />
  );

  it('says the fact in the open box with a Go to Specs action, and posts the reveal', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSpecsSectionReveal(listener);
    render(tab());

    expect(entriesOf('request-spec-select')).toEqual([]);
    expect(screen.getByTestId('request-spec-select-empty').textContent).toContain(
      'No OpenAPI spec in this workspace yet.',
    );
    fireEvent.click(screen.getByTestId('request-spec-select-empty-go'));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('lists the spec once an OpenAPI spec exists (a protobuf spec does not count)', () => {
    mockUseSpecs.mockReturnValue([makeSpec('protobuf')]);
    const first = render(tab());
    expect(entriesOf('request-spec-select')).toEqual([]);
    expect(screen.getByTestId('request-spec-select-empty')).toBeTruthy();
    first.unmount();

    mockUseSpecs.mockReturnValue([makeSpec('openapi-3.1')]);
    render(tab());
    expect(entriesOf('request-spec-select').map((entry) => entry.getAttribute('title'))).toEqual(['Books API']);
    expect(screen.queryByTestId('request-spec-select-empty')).toBeNull();
  });
});

describe('WS and MQTT Spec tabs with no AsyncAPI spec in the workspace', () => {
  it('WS says the AsyncAPI fact in the open box, and lists the spec once one exists', () => {
    const empty = render(<WsSpecTab aids={aids([])} {...HANDED} />);
    expect(entriesOf('websocket-spec-select')).toEqual([]);
    expect(screen.getByTestId('websocket-spec-select-empty').textContent).toContain(
      'No AsyncAPI spec in this workspace yet.',
    );
    empty.unmount();

    render(<WsSpecTab aids={aids([makeSpec('asyncapi')])} {...HANDED} />);
    expect(entriesOf('websocket-spec-select')).toHaveLength(1);
  });

  it('MQTT says the AsyncAPI fact in the open box and posts the reveal on click', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSpecsSectionReveal(listener);
    render(<MqttSpecTab aids={aids([])} {...HANDED} />);

    expect(entriesOf('mqtt-spec-select')).toEqual([]);
    fireEvent.click(screen.getByTestId('mqtt-spec-select-empty-go'));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

describe('GraphQL Spec tab with no GraphQL spec in the workspace', () => {
  it('says the GraphQL fact in the open box', () => {
    render(
      <GraphqlSpecTab
        state={NOTHING_YET}
        specs={{ binding: { kind: 'unlinked' }, graphqlSpecs: [] }}
        specLink={undefined}
        url=""
        blockedReason={null}
        onLinkSpec={() => undefined}
        onUnlinkSpec={() => undefined}
      />,
    );

    expect(entriesOf('graphql-spec-select')).toEqual([]);
    expect(screen.getByTestId('graphql-spec-select-empty').textContent).toContain(
      'No GraphQL spec in this workspace yet.',
    );
  });
});
