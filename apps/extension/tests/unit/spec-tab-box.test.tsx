// @vitest-environment jsdom
/**
 * The spec box on the HTTP, WebSocket, MQTT and GraphQL Spec tabs — the
 * one box every tab that links a spec has, in the one column. Pins, each
 * tab:
 *   - the linked spec is named in the box with its two presses, Open
 *     specification (asks for the spec's own tab) and Refresh (reads the
 *     spec again); an empty box has neither;
 *   - a pick links, the box's clear lets the link go — WebSocket and
 *     MQTT included;
 *   - a linked spec that is gone is the card on top with nothing to try,
 *     and its link can still be let go; a text that does not read is the
 *     card with its details, and Try again reads it again;
 *   - a GraphQL link inherited from the collection is named in the empty
 *     box, with the collection under a rule of its own;
 *   - the GraphQL tab stands on the Schema tab's column: the import and,
 *     past the rule, introspection.
 */

// The box's open list measures itself.
import '../helpers/resize-observer';

import { parseOpenApi } from '@openheaders/core/import';
import type { Collection, Spec } from '@openheaders/core/types';
import GraphqlSpecTab from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlSpecTab';
import type { GraphqlSchemaState } from '@openheaders/ui/workbench/components/graphql-request-editor/use-graphql-schema';
import type { GraphqlSpecBindingState } from '@openheaders/ui/workbench/components/graphql-request-editor/useGraphqlSpecBinding';
import MqttSpecTab from '@openheaders/ui/workbench/components/mqtt-request-editor/MqttSpecTab';
import type { MqttComposeAids } from '@openheaders/ui/workbench/components/mqtt-request-editor/useMqttComposeAids';
import { type Draft, emptyDraft } from '@openheaders/ui/workbench/components/request-editor/draft';
import SpecTab from '@openheaders/ui/workbench/components/request-editor/SpecTab';
import type { WsComposeAids } from '@openheaders/ui/workbench/components/websocket-request-editor/useWsComposeAids';
import WsSpecTab from '@openheaders/ui/workbench/components/websocket-request-editor/WsSpecTab';
import { subscribeSpecOpen } from '@openheaders/ui/workbench/data/spec-open';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockUseSpecs } = vi.hoisted(() => ({ mockUseSpecs: vi.fn<() => Spec[]>(() => []) }));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({
  useSpecs: () => mockUseSpecs(),
}));

// The HTTP tab's read of its document, counted.
vi.mock('@openheaders/core/import', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/import')>();
  return { ...actual, parseOpenApi: vi.fn(actual.parseOpenApi) };
});

afterEach(() => {
  cleanup();
  mockUseSpecs.mockReset();
  mockUseSpecs.mockReturnValue([]);
  vi.mocked(parseOpenApi).mockClear();
});

const GONE = 'The linked spec no longer exists in this workspace.';
const UNREADABLE = 'The spec’s text doesn’t read.';

function makeSpec(format: Spec['format'], over: Partial<Spec> = {}): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/books-spc00001',
    name: 'Books API',
    format,
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content: '' }],
    ...over,
  };
}

/** Open the list a test id names and hand back its entries. */
function entriesOf(testId: string): HTMLElement[] {
  const list = screen.getByTestId(testId);
  fireEvent.mouseDown(list.querySelector('.ant-select-selector') ?? list);
  return [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')];
}

/** Press the clear of the box a test id names. */
function emptyTheBox(testId: string): void {
  const clear = screen.getByTestId(`${testId}-box`).querySelector('.ant-select-clear');
  if (clear === null) throw new Error(`the box ${testId} has no clear`);
  fireEvent.click(clear);
}

const boxText = (testId: string): string => screen.getByTestId(`${testId}-box`).textContent ?? '';
const card = (tab: string, part: '' | '-sentence' | '-details' | '-retry'): HTMLElement | null =>
  screen.queryByTestId(`${tab}-fault${part}`);

describe("an HTTP request's Spec tab", () => {
  const OPENAPI = 'openapi: 3.1.0\ninfo:\n  title: Books\n  version: "1"\npaths: {}\n';
  const BOOKS = makeSpec('openapi-3.1', {
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content: OPENAPI }],
  });
  const linking = (specUid: string): Draft => ({ ...emptyDraft(), specLink: { specUid } });

  function renderTab(draft: Draft) {
    const setDraft = vi.fn<React.Dispatch<React.SetStateAction<Draft>>>();
    render(
      <SpecTab
        workspaceId="ws1"
        collection={undefined}
        requestName="Books"
        draft={draft}
        setDraft={setDraft}
        mayCreateSpec={false}
      />,
    );
    /** The draft the tab's last write makes of `from`. */
    const written = (from: Draft): Draft => {
      const action = setDraft.mock.lastCall?.[0];
      if (typeof action !== 'function') throw new Error('the tab wrote no draft');
      return action(from);
    };
    return { setDraft, written };
  }

  it('names the linked spec in the box with its two presses, and has neither beside an empty box', () => {
    mockUseSpecs.mockReturnValue([BOOKS]);
    const opened = vi.fn();
    const unsubscribe = subscribeSpecOpen(opened);
    renderTab(linking(BOOKS.uid));

    expect(boxText('request-spec-select')).toContain('Books API');
    expect(card('request-spec-tab', '')).toBeNull();
    fireEvent.click(screen.getByTestId('request-spec-select-open'));
    expect(opened).toHaveBeenCalledWith(BOOKS.uid, 'Books API');
    unsubscribe();
    cleanup();

    renderTab(emptyDraft());
    expect(boxText('request-spec-select')).toContain('Link an OpenAPI spec…');
    expect(screen.queryByTestId('request-spec-select-open')).toBeNull();
    expect(screen.queryByTestId('request-spec-select-refresh')).toBeNull();
  });

  it('links the spec picked in the box, each row saying what the spec is, and lets it go on the clear', () => {
    mockUseSpecs.mockReturnValue([BOOKS]);
    const unlinked = renderTab(emptyDraft());

    const entry = entriesOf('request-spec-select').find((row) => row.getAttribute('title') === 'Books API');
    expect(entry?.textContent).toBe('Books APIOpenAPI 3.1');
    fireEvent.click(entry ?? document.body);
    expect(unlinked.written(emptyDraft()).specLink).toEqual({ specUid: BOOKS.uid });
    cleanup();

    const linked = renderTab(linking(BOOKS.uid));
    emptyTheBox('request-spec-select');
    expect(linked.written(linking(BOOKS.uid)).specLink).toBeUndefined();
  });

  it('reads the document again on Refresh', () => {
    mockUseSpecs.mockReturnValue([BOOKS]);
    renderTab(linking(BOOKS.uid));
    const reads = vi.mocked(parseOpenApi).mock.calls.length;

    fireEvent.click(screen.getByTestId('request-spec-select-refresh'));
    expect(vi.mocked(parseOpenApi).mock.calls.length).toBe(reads + 1);
  });

  it('says a linked spec that is gone as the card, with nothing to try and its link still to let go', () => {
    mockUseSpecs.mockReturnValue([BOOKS]);
    const { written } = renderTab(linking('spcgone1'));

    expect(card('request-spec-tab', '-sentence')?.textContent).toBe(GONE);
    expect(card('request-spec-tab', '-details')).toBeNull();
    expect(card('request-spec-tab', '-retry')).toBeNull();
    expect(boxText('request-spec-select')).toContain('Link an OpenAPI spec…');
    expect(boxText('request-spec-select')).not.toContain('spcgone1');

    emptyTheBox('request-spec-select');
    expect(written(linking('spcgone1')).specLink).toBeUndefined();
  });

  it('says a text that does not read as the card with what the reader said, and reads it again on Try again', () => {
    mockUseSpecs.mockReturnValue([
      makeSpec('openapi-3.1', { files: [{ uid: 'fil00001', fileName: 'index.yaml', content: 'openapi: [3.1' }] }),
    ]);
    renderTab(linking('spc00001'));

    expect(card('request-spec-tab', '-sentence')?.textContent).toBe(UNREADABLE);
    expect(card('request-spec-tab', '-details')?.textContent).not.toBe('');
    const reads = vi.mocked(parseOpenApi).mock.calls.length;

    fireEvent.click(card('request-spec-tab', '-retry') ?? document.body);
    expect(vi.mocked(parseOpenApi).mock.calls.length).toBe(reads + 1);
  });
});

type Aids = WsComposeAids & MqttComposeAids;

function aids(over: Partial<Aids>): Aids {
  return {
    asyncapiSpecs: [],
    linkedSpecUid: null,
    linkedSpec: null,
    census: { census: null, parseError: null, readAt: 0 },
    refreshCensus: () => undefined,
    exampleMessages: [],
    applyExampleMessage: () => undefined,
    browserTree: [],
    handleBrowserSelect: () => undefined,
    ...over,
  };
}

describe.each([
  { kind: 'WebSocket', Tab: WsSpecTab, id: 'websocket' },
  { kind: 'MQTT', Tab: MqttSpecTab, id: 'mqtt' },
])("a $kind request's Spec tab", ({ Tab, id }) => {
  const EVENTS = makeSpec('asyncapi', { name: 'Events' });
  const select = `${id}-spec-select`;
  const LINKED = { asyncapiSpecs: [EVENTS], linkedSpecUid: EVENTS.uid, linkedSpec: EVENTS };

  function renderTab(over: Partial<Aids>) {
    const onLinkSpec = vi.fn();
    const onUnlinkSpec = vi.fn();
    render(
      <Tab
        aids={aids(over)}
        workspaceId="ws1"
        mayCreateSpec={false}
        onLinkSpec={onLinkSpec}
        onUnlinkSpec={onUnlinkSpec}
      />,
    );
    return { onLinkSpec, onUnlinkSpec };
  }

  it('names the linked spec in the box, opens its tab, and reads it again on Refresh', () => {
    const refreshCensus = vi.fn();
    const opened = vi.fn();
    const unsubscribe = subscribeSpecOpen(opened);
    renderTab({ ...LINKED, refreshCensus });

    expect(boxText(select)).toContain('Events');
    fireEvent.click(screen.getByTestId(`${select}-open`));
    expect(opened).toHaveBeenCalledWith(EVENTS.uid, 'Events');
    fireEvent.click(screen.getByTestId(`${select}-refresh`));
    expect(refreshCensus).toHaveBeenCalledTimes(1);
    expect(card(`${id}-spec-tab`, '')).toBeNull();
    unsubscribe();
  });

  it('links the spec picked in the box, and lets it go on the clear', () => {
    const unlinked = renderTab({ asyncapiSpecs: [EVENTS] });
    expect(screen.queryByTestId(`${select}-open`)).toBeNull();
    fireEvent.click(entriesOf(select).find((row) => row.getAttribute('title') === 'Events') ?? document.body);
    expect(unlinked.onLinkSpec).toHaveBeenCalledWith(EVENTS.uid);
    cleanup();

    const linked = renderTab(LINKED);
    emptyTheBox(select);
    expect(linked.onUnlinkSpec).toHaveBeenCalledTimes(1);
    expect(linked.onLinkSpec).not.toHaveBeenCalled();
  });

  it('says a linked spec that is gone as the card, with nothing to try and its link still to let go', () => {
    const { onUnlinkSpec } = renderTab({ asyncapiSpecs: [EVENTS], linkedSpecUid: 'spcgone1' });

    expect(card(`${id}-spec-tab`, '-sentence')?.textContent).toBe(GONE);
    expect(card(`${id}-spec-tab`, '-retry')).toBeNull();
    emptyTheBox(select);
    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
  });

  it('says a text that does not read as the card with what the reader said, and reads it again on Try again', () => {
    const refreshCensus = vi.fn();
    renderTab({
      ...LINKED,
      census: { census: null, parseError: 'bad indentation at line 3', readAt: 0 },
      refreshCensus,
    });

    expect(card(`${id}-spec-tab`, '-sentence')?.textContent).toBe(UNREADABLE);
    expect(card(`${id}-spec-tab`, '-details')?.textContent).toBe('bad indentation at line 3');
    fireEvent.click(card(`${id}-spec-tab`, '-retry') ?? document.body);
    expect(refreshCensus).toHaveBeenCalledTimes(1);
  });
});

describe("a GraphQL request's Spec tab", () => {
  const SHOP = makeSpec('graphql', { name: 'Shop schema' });
  const OWN: GraphqlSpecBindingState = {
    binding: { kind: 'linked', source: 'request', spec: SHOP, collection: null, drifted: false },
    graphqlSpecs: [SHOP],
  };

  /** The schema's reader while the linked spec stands. */
  const BY_THE_SPEC: GraphqlSchemaState = {
    choice: 'spec',
    schema: null,
    problems: [],
    kept: null,
    introspecting: false,
    failure: null,
    introspect: async () => null,
    refresh: () => undefined,
    readAt: 0,
  };

  interface Handed {
    specs: GraphqlSpecBindingState;
    own?: boolean;
    /** What the linked spec's text leaves unread. */
    problems?: string[];
  }

  function renderTab({ specs, own = true, problems = [] }: Handed) {
    const onLinkSpec = vi.fn();
    const onUnlinkSpec = vi.fn();
    const onRefresh = vi.fn();
    const onIntrospect = vi.fn();
    const onImportSchema = vi.fn();
    render(
      <GraphqlSpecTab
        state={{ ...BY_THE_SPEC, problems, refresh: onRefresh }}
        specs={specs}
        specLink={own ? { specUid: SHOP.uid } : undefined}
        url="https://api.openheaders.io/graphql"
        onIntrospect={onIntrospect}
        blockedReason={null}
        onLinkSpec={onLinkSpec}
        onUnlinkSpec={onUnlinkSpec}
        onImportSchema={onImportSchema}
      />,
    );
    return { onLinkSpec, onUnlinkSpec, onRefresh, onIntrospect, onImportSchema };
  }

  it('names the linked spec in the box, reads it again on Refresh, and lets it go on the clear', () => {
    const { onLinkSpec, onUnlinkSpec, onRefresh } = renderTab({ specs: OWN });

    expect(boxText('graphql-spec-select')).toContain('Shop schema');
    expect(screen.getByTestId('graphql-spec-select-open')).toBeTruthy();
    fireEvent.click(screen.getByTestId('graphql-spec-select-refresh'));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    emptyTheBox('graphql-spec-select');
    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
    expect(onLinkSpec).not.toHaveBeenCalled();
  });

  it('stands the import under the box and introspection past the rule, with no rule over nothing read from the spec', () => {
    const { onIntrospect, onImportSchema, onUnlinkSpec } = renderTab({ specs: OWN });

    const link = screen.getByTestId('graphql-spec-tab-import');
    expect(link.textContent).toBe('Import a GraphQL schema');
    fireEvent.click(link);
    expect(onImportSchema).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('graphql-spec-tab-second').textContent).toBe('Use GraphQL introspection');
    // The turn to the endpoint lets the request's own link go first.
    fireEvent.click(screen.getByTestId('graphql-spec-introspect'));
    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
    expect(onIntrospect).toHaveBeenCalledTimes(1);

    expect(screen.queryByTestId('graphql-spec-tab-from-spec')).toBeNull();
  });

  it('names a link inherited from the collection in the empty box, with the collection under it', () => {
    const collection: Collection = {
      schemaVersion: 5,
      uid: 'col00001',
      path: 'requests/shop-col00001',
      name: 'Shop',
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
      specLink: { specUid: SHOP.uid, sourceHash: 'hash' },
    };
    renderTab({
      specs: {
        binding: { kind: 'linked', source: 'collection', spec: SHOP, collection, drifted: false },
        graphqlSpecs: [SHOP],
      },
      own: false,
    });

    expect(boxText('graphql-spec-select')).toContain('Inherited from the collection: Shop schema');
    expect(screen.queryByTestId('graphql-spec-select-open')).toBeNull();
    expect(screen.getByTestId('graphql-spec-tab-from-spec').textContent).toBe('FROM THE SPEC');
    expect(screen.getByTestId('graphql-spec-from-collection').textContent).toBe('From collection Shop');
  });

  it('says what the linked spec leaves unread as the card, and reads it again on Try again', () => {
    const { onRefresh } = renderTab({
      specs: OWN,
      problems: ['Type "Order" is defined twice.'],
    });

    expect(card('graphql-spec-tab', '-sentence')?.textContent).toBe('Some of the schema couldn’t be read.');
    expect(card('graphql-spec-tab', '-details')?.textContent).toBe('Type "Order" is defined twice.');
    fireEvent.click(card('graphql-spec-tab', '-retry') ?? document.body);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('says a linked spec that is gone as the card, with nothing to try', () => {
    renderTab({
      specs: { binding: { kind: 'missing', source: 'request' }, graphqlSpecs: [] },
    });

    expect(card('graphql-spec-tab', '-sentence')?.textContent).toBe(GONE);
    expect(card('graphql-spec-tab', '-retry')).toBeNull();
  });
});
