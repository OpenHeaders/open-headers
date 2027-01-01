// @vitest-environment jsdom
/**
 * A GraphQL request's Query where the workspace's server opens its
 * socket and judges the person — a tab that server serves. Pins:
 *   - a person the server would refuse has no Query, a chord that stays
 *     the focused field's own, a response handed no Resend, a
 *     subscription's pane handed no Reconnect, and an explorer and a
 *     Schema tab with no Introspect and no line about one; the place
 *     button stays;
 *   - a person the server answers has every road, and each sends;
 *   - a role taken while the tab is open takes Query and Introspect
 *     with it;
 *   - on a browser surface, which sends for whoever sits at it, the
 *     server's answer is not asked;
 *   - the schema's fetch is a send by the query's road: where the chosen
 *     place cannot take one, its presses stand greyed and none sends from
 *     here instead; a fetch that gives no schema marks the Schema tab.
 *
 * The place is the real reader's answer over each surface's facts,
 * handed to the tab through the place hook; the subscription's plane is
 * a stand-in that says whether a session stands in the pane and keeps
 * the answer the editor hands it.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The Query tab's editor row reads the editor and keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type {
  ExecutionPlaceFacts,
  ExecutionPlacePreference,
  ResolvedExecutionPlace,
} from '@openheaders/core/execution-place';
import type { ExecutedWsSnapshot } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import GraphqlRequestEditor from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlRequestEditor';
import type { GraphqlSubscriptionPlane } from '@openheaders/ui/workbench/components/graphql-request-editor/useGraphqlSubscriptionPlane';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted(
  (): {
    place: ResolvedExecutionPlace | null;
    subscription: GraphqlSubscriptionPlane | null;
    /** What the editor last handed its subscription plane as the server's answer. */
    planeAnswer: boolean | null;
    executeGraphql: ReturnType<typeof vi.fn>;
    none: never[];
  } => ({ place: null, subscription: null, planeAnswer: null, executeGraphql: vi.fn(), none: [] }),
);

// A request's editor also reads where mocks start, for the mock its address lands on: nowhere, here.
vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', async () => {
  const { NO_MOCK_PLACE_FACTS } = await import('../../helpers/place-facts');
  return { useExecutionPlace: () => h.place, useExecutionPlaceFacts: () => NO_MOCK_PLACE_FACTS };
});

vi.mock('@openheaders/ui/workbench/components/graphql-request-editor/useGraphqlSubscriptionPlane', () => ({
  useGraphqlSubscriptionPlane: (input: { maySendAtServer: boolean }) => {
    h.planeAnswer = input.maySendAtServer;
    return h.subscription;
  },
}));

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    collections: h.none,
    collectionTrees: h.none,
    folders: h.none,
    updateGraphqlRequest: vi.fn(),
    executeGraphql: h.executeGraphql,
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => h.none }));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: h.none }),
}));

// The two panes a query is reached from stand as their one road each.
vi.mock('@openheaders/ui/workbench/components/request-editor/response/ResponsePanel', () => ({
  default: ({ onResend }: { onResend?: () => void }) => (
    <button type="button" data-testid="response-resend" disabled={onResend === undefined} onClick={onResend} />
  ),
}));
vi.mock('@openheaders/ui/workbench/components/websocket-request-editor/WsSessionPane', () => ({
  default: ({ onReconnect }: { onReconnect?: () => void }) => (
    <button type="button" data-testid="session-reconnect" disabled={onReconnect === undefined} onClick={onReconnect} />
  ),
}));

const testIdentity = resolveWorkbenchIdentity();

const ORDERS = {
  ...buildEmptyGraphqlRequest({ uid: 'gql00001', path: 'requests/shop-col00001/orders-gql00001', name: 'Orders' }),
  url: 'https://api.openheaders.io/graphql',
  query: 'query Orders { orders { id } }',
};

const A_SETTLED_SESSION: ExecutedWsSnapshot = {
  outcome: { kind: 'connected' },
  protocol: '',
  extensions: '',
  messages: [],
  droppedMessages: 0,
  close: { code: 1000, reason: '', wasClean: true },
  durationMs: 1200,
};

beforeEach(() => {
  seatAPersonWhoMaySave();
  h.executeGraphql.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
  h.place = null;
  h.subscription = null;
  h.planeAnswer = null;
});

function tab(maySendAtServer: boolean) {
  return (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <GraphqlRequestEditor
              entity={ORDERS}
              workspaceId="ws-shown"
              mayImportSpec
              maySaveResponse
              maySendAtServer={maySendAtServer}
            />
          </InAShownWorkspace>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>
  );
}

const placeButton = (): HTMLElement | null => screen.queryByTestId('execution-place-chip');
const queryButton = (): HTMLElement | null => screen.queryByTestId('graphql-query-button');
const introspect = (): HTMLElement | null => screen.queryByTestId('graphql-explorer-introspect');

/** Mount the request's tab on a surface, with a settled subscription in its pane or none. */
function mount(
  facts: ExecutionPlaceFacts,
  maySendAtServer: boolean,
  snapshot: ExecutedWsSnapshot | null = null,
  preference?: ExecutionPlacePreference,
) {
  const place = placeOver(facts, { kind: 'graphql-query', ...(preference !== undefined ? { preference } : {}) });
  h.place = place;
  h.subscription = {
    inFlight: false,
    snapshot,
    timing: null,
    live: null,
    hostNotice: null,
    disabledReason: null,
    executionPlace: place,
    handleSubscribe: async () => undefined,
    handleStop: () => undefined,
    handleClear: () => undefined,
  };
  return render(tab(maySendAtServer));
}

/** ⌘+Enter from inside the editor; whether the key was left to the focused field. */
function chordLeftToTheField(): boolean {
  const inside = placeButton();
  if (inside === null) throw new Error('the editor is not drawn');
  return fireEvent.keyDown(inside, { key: 'Enter', metaKey: true });
}

/** One road pressed, and the query it fired settled: Query is back. */
async function sends(press: () => void, times: number): Promise<void> {
  press();
  await waitFor(() => expect(h.executeGraphql).toHaveBeenCalledTimes(times));
  await waitFor(() => expect(queryButton()).not.toBeNull());
}

describe("a GraphQL request's Query on a tab its server serves", () => {
  it('is on no road for a person the server would refuse, and the place button stays', () => {
    mount(aServedTab(false), false);

    expect(queryButton()).toBeNull();
    expect(placeButton()).not.toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    expect(screen.getByTestId('response-resend')).toHaveProperty('disabled', true);
    expect(h.executeGraphql).not.toHaveBeenCalled();
  });

  it('hands a settled subscription’s pane no Reconnect for a person the server would refuse', () => {
    mount(aServedTab(false), false, A_SETTLED_SESSION);

    expect(screen.getByTestId('session-reconnect')).toHaveProperty('disabled', true);
  });

  it('hands the subscription’s plane what the server answers the person', () => {
    mount(aServedTab(false), false);
    expect(h.planeAnswer).toBe(false);
    cleanup();

    mount(aServedTab(true), true);
    expect(h.planeAnswer).toBe(true);
  });

  it('draws the explorer with no Introspect and no line about one for a person the server would refuse', () => {
    mount(aServedTab(false), false);

    expect(screen.getByTestId('graphql-explorer-empty')).toBeTruthy();
    expect(introspect()).toBeNull();
    expect(screen.queryByTestId('graphql-explorer-hint')).toBeNull();
    expect(screen.getByTestId('graphql-explorer-spec')).toBeTruthy();
  });

  it('draws the Schema tab with no Introspect for a person the server would refuse, and with one for who it answers', () => {
    mount(aServedTab(false), false);
    fireEvent.click(screen.getByRole('tab', { name: 'Schema' }));
    expect(screen.getByTestId('graphql-schema-tab')).toBeTruthy();
    expect(screen.queryByTestId('graphql-schema-introspect')).toBeNull();
    cleanup();

    mount(aServedTab(true), true);
    fireEvent.click(screen.getByRole('tab', { name: 'Schema' }));
    expect(screen.getByTestId('graphql-schema-introspect')).toBeTruthy();
  });

  it('is on every road for a person the server answers, and each sends', async () => {
    mount(aServedTab(true), true);

    expect(introspect()).not.toBeNull();
    await sends(() => fireEvent.click(queryButton() ?? document.body), 1);
    await sends(() => expect(chordLeftToTheField()).toBe(false), 2);
    await sends(() => fireEvent.click(screen.getByTestId('response-resend')), 3);
  });

  it('hands a settled subscription’s pane a Reconnect that sends, for a person the server answers', async () => {
    mount(aServedTab(true), true, A_SETTLED_SESSION);

    await sends(() => fireEvent.click(screen.getByTestId('session-reconnect')), 1);
  });

  it('goes with a role taken while the tab is open, and Introspect with it', () => {
    const view = mount(aServedTab(true), true);
    expect(queryButton()).not.toBeNull();

    view.rerender(tab(false));
    expect(queryButton()).toBeNull();
    expect(introspect()).toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    expect(h.executeGraphql).not.toHaveBeenCalled();

    view.rerender(tab(true));
    expect(queryButton()).not.toBeNull();
    expect(introspect()).not.toBeNull();
  });
});

describe("a GraphQL request's Query on a browser surface", () => {
  it('is there for a person the workspace’s server would refuse: the device sends for them', async () => {
    mount(aBrowserWithAServer(false), false);

    expect(introspect()).not.toBeNull();
    await sends(() => fireEvent.click(queryButton() ?? document.body), 1);
    await sends(() => expect(chordLeftToTheField()).toBe(false), 2);
    expect(screen.getByTestId('response-resend')).toHaveProperty('disabled', false);
  });
});

describe("a GraphQL request's schema fetch, a send by the query's road", () => {
  it('stands greyed where the chosen place cannot take a send, the Schema tab saying why, and no press sends from here', () => {
    // The desktop app is picked and is not connected.
    mount(aBrowserWithAServer(true), true, null, 'desktop-app');
    expect(h.place?.state).not.toBe('ready');

    expect(introspect()).toHaveProperty('disabled', true);
    fireEvent.click(introspect() ?? document.body);

    fireEvent.click(screen.getByRole('tab', { name: 'Schema' }));
    const fetch = screen.getByTestId('graphql-schema-introspect');
    expect(fetch).toHaveProperty('disabled', true);
    expect(screen.getByTestId('graphql-schema-blocked').textContent).not.toBe('');
    fireEvent.click(fetch);
    expect(h.executeGraphql).not.toHaveBeenCalled();
  });

  it('marks the Schema tab and says why in it when the endpoint gives no schema', async () => {
    mount(aBrowserWithAServer(true), true);
    const schemaTab = screen.getByRole('tab', { name: 'Schema' });
    expect(schemaTab.querySelector('[data-testid="oh-section-unresolved"]')).toBeNull();

    fireEvent.click(introspect() ?? document.body);
    await waitFor(() => expect(schemaTab.querySelector('[data-testid="oh-section-unresolved"]')).not.toBeNull());
    expect(screen.getByTestId('graphql-explorer-error').textContent).toContain('The host did not answer.');

    fireEvent.click(schemaTab);
    expect(screen.getByTestId('graphql-schema-tab-fault-sentence').textContent).toBe(
      'Could not load the GraphQL schema.',
    );
    expect(screen.getByTestId('graphql-schema-tab-fault-details').textContent).toBe('The host did not answer.');
  });
});
