// @vitest-environment jsdom
/**
 * A GraphQL request's response says what its Query went without, and
 * offers the trust of the collection the request's tree places it in.
 * Pins:
 *   - the strip's tag counts the scripts the answer says did not run,
 *     and its box offers the collection this device holds;
 *   - once another collection is the one held the box offers nothing
 *     and the tag says the past.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The Query tab's editor row reads the editor and keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import { hostStorage, wsKeys } from '@openheaders/core/storage';
import type { Collection, CollectionTree, ExecutedRequestSnapshot, GraphqlRequest } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest, generateUid } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import GraphqlRequestEditor from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlRequestEditor';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, SHOWN_WORKSPACE, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

const uid = generateUid();
const ORDERS: GraphqlRequest = {
  ...buildEmptyGraphqlRequest({ uid, path: `requests/shop-col00001/orders-${uid}`, name: 'Orders' }),
  url: 'https://api.openheaders.io/graphql',
  query: 'query Orders { orders { id } }',
};

const SHOP: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  path: 'requests/shop-col00001',
  name: 'Shop',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};
const SHOP_TREE: CollectionTree = {
  ...SHOP,
  tree: [{ type: 'graphql-request', uid, name: ORDERS.name, path: ORDERS.path }],
};

/** The answer of a Query sent while its leaf was held: one script of the chain did not run. */
const A_HELD_ANSWER: ExecutedRequestSnapshot = {
  status: 200,
  statusText: 'OK',
  url: 'https://api.openheaders.io/graphql',
  headers: [],
  body: '{"data":{"orders":[]}}',
  bodyTruncated: false,
  bodyBytes: 22,
  durationMs: 42,
  error: null,
  heldBack: { scripts: [{ kind: 'pre-request', level: 'collection', uid: 'col00001', name: 'Shop' }] },
};

// The lists the page holds, each one list for the suite's life: the editor reads them by identity.
const host = vi.hoisted(() => ({
  none: [],
  collections: [] as Collection[],
  collectionTrees: [] as CollectionTree[],
  graphqlRequests: [] as GraphqlRequest[],
  executeGraphql: vi.fn(),
  updateGraphqlRequest: vi.fn(),
}));
host.collections.push(SHOP);
host.collectionTrees.push(SHOP_TREE);
host.graphqlRequests.push(ORDERS);

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    collections: host.collections,
    collectionTrees: host.collectionTrees,
    folders: host.none,
    requests: host.none,
    graphqlRequests: host.graphqlRequests,
    grpcRequests: host.none,
    websocketRequests: host.none,
    mqttRequests: host.none,
    updateGraphqlRequest: host.updateGraphqlRequest,
    executeGraphql: host.executeGraphql,
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => host.none }));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: host.none }),
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(() => {
  seatAPersonWhoMaySave();
  host.executeGraphql.mockResolvedValue(A_HELD_ANSWER);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
});

/** What this device holds back of the shown workspace, kept as the host keeps it. */
const holdCollection = (held: string): Promise<void> =>
  hostStorage.set(wsKeys(SHOWN_WORKSPACE).arrivalTrust, { workspaceHeld: false, heldCollections: [held] });

/** Mount the request's tab, run its query, and open the box of the tag its answer carries. */
async function boxAfterAQuery(): Promise<void> {
  render(
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <GraphqlRequestEditor
              entity={ORDERS}
              workspaceId={SHOWN_WORKSPACE}
              mayImportSpec
              maySaveResponse
              maySendAtServer
            />
          </InAShownWorkspace>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>,
  );
  fireEvent.click(screen.getByTestId('graphql-query-button'));
  const tag = await screen.findByTestId('oh-response-held-back');
  expect(tag.textContent).toBe('Not trusted · 1 script not run');
  fireEvent.mouseEnter(tag);
  await screen.findByTestId('oh-left-out-box');
}

describe("a GraphQL request's response, sent while its collection was held", () => {
  it('offers the trust of the collection its tree places it in', async () => {
    await holdCollection('col00001');
    await boxAfterAQuery();
    expect((await screen.findByTestId('oh-arrival-trust-grant')).textContent).toBe('Trust this collection');
    expect(screen.queryByTestId('oh-left-out-trusted')).toBeNull();
  });

  it('offers nothing once another collection is the one held, and its tag says the past', async () => {
    await holdCollection('col00001');
    await boxAfterAQuery();
    await screen.findByTestId('oh-arrival-trust-grant');
    await act(async () => holdCollection('col00002'));
    await waitFor(() => expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull());
    expect(screen.getByTestId('oh-left-out-trusted').textContent).toBe('Trusted now: try again.');
    expect(screen.getByTestId('oh-response-held-back').textContent).toBe('Sent before trust · 1 script not run');
  });
});
