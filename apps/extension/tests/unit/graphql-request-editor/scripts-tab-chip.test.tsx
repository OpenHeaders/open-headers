// @vitest-environment jsdom
/**
 * A GraphQL request's Scripts tab carries the one chip every Scripts tab
 * does. Pins:
 *   - a request of a collection this device holds carries the grant's,
 *     read for the collection its tree places it in;
 *   - once another collection is the one held it carries none, and the
 *     label reads as it did.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The Query tab's editor row reads the editor and keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import { hostStorage, wsKeys } from '@openheaders/core/storage';
import type { Collection, CollectionTree, GraphqlRequest } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest, generateUid } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import GraphqlRequestEditor from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlRequestEditor';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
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

// The lists the page holds, each one list for the suite's life: the editor reads them by identity.
const host = vi.hoisted(() => ({
  none: [],
  collections: [] as Collection[],
  collectionTrees: [] as CollectionTree[],
  graphqlRequests: [] as GraphqlRequest[],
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
    updateGraphqlRequest: vi.fn(),
    executeGraphql: vi.fn(),
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => host.none }));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: host.none }),
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
});

/** What this device holds back of the shown workspace, kept as the host keeps it. */
const holdCollection = (held: string): Promise<void> =>
  hostStorage.set(wsKeys(SHOWN_WORKSPACE).arrivalTrust, { workspaceHeld: false, heldCollections: [held] });

const scriptsTab = (): HTMLElement => screen.getByRole('tab', { name: /^Scripts/ });

function renderEditor(): void {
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
}

describe("a GraphQL request's Scripts tab", () => {
  it("carries the grant's chip while this device holds the collection its tree places it in", async () => {
    await holdCollection('col00001');
    renderEditor();
    const chip = await within(scriptsTab()).findByTestId('oh-arrival-trust-tag');
    expect(chip.getAttribute('aria-label')).toBe('Not trusted on this device');
  });

  it('carries none once another collection is the one held, and the label reads as it did', async () => {
    await holdCollection('col00001');
    renderEditor();
    await within(scriptsTab()).findByTestId('oh-arrival-trust-tag');
    await act(async () => holdCollection('col00002'));
    await waitFor(() => expect(within(scriptsTab()).queryByTestId('oh-arrival-trust-tag')).toBeNull());
    expect(scriptsTab().textContent).toBe('Scripts');
  });
});
