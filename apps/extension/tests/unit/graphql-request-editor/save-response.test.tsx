// @vitest-environment jsdom
/**
 * A GraphQL request's Save Response — in the "⋯" of the response its
 * Query brought back. Pins:
 *   - the menu holds Save Response for who may save one;
 *   - for who may not it holds none, and Copy body stays.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The Query tab's editor row reads the editor and keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { ExecutedRequestSnapshot } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest, generateUid } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import GraphqlRequestEditor from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlRequestEditor';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

const host = vi.hoisted(() => ({ executeGraphql: vi.fn(), none: [] }));

// The document's editor is Monaco; the control under test sits in the response's header.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    collections: host.none,
    collectionTrees: host.none,
    folders: host.none,
    updateGraphqlRequest: vi.fn(),
    executeGraphql: host.executeGraphql,
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => host.none }));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: host.none }),
}));

const testIdentity = resolveWorkbenchIdentity();

const uid = generateUid();
const ORDERS = {
  ...buildEmptyGraphqlRequest({ uid, path: `requests/shop/orders-${uid}`, name: 'Orders' }),
  url: 'https://api.openheaders.io/graphql',
  query: 'query Orders { orders { id } }',
};

const AN_ANSWER: ExecutedRequestSnapshot = {
  status: 200,
  statusText: 'OK',
  url: 'https://api.openheaders.io/graphql',
  headers: [],
  body: '{"data":{"orders":[]}}',
  bodyTruncated: false,
  bodyBytes: 22,
  durationMs: 42,
  error: null,
};

beforeEach(() => {
  seatAPersonWhoMaySave();
  host.executeGraphql.mockResolvedValue(AN_ANSWER);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
});

/** The names in the menu the last press opened — an entry's label, without its icon. */
function openMenuEntries(): string[] {
  return [...document.querySelectorAll('.ant-dropdown-menu-item .ant-dropdown-menu-title-content')].map(
    (label) => label.textContent ?? '',
  );
}

/** Mount the request's tab, run its query, and open the "⋯" of the response that came back. */
async function responseActionsAfterAQuery(maySaveResponse: boolean): Promise<string[]> {
  render(
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <GraphqlRequestEditor
              entity={ORDERS}
              workspaceId="ws-shown"
              mayImportSpec
              maySaveResponse={maySaveResponse}
              maySendAtServer
            />
          </InAShownWorkspace>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>,
  );
  fireEvent.click(screen.getByTestId('graphql-query-button'));
  // The answer's tabs replace the empty pane, whose own "⋯" holds the layout alone.
  await waitFor(() => expect(document.querySelector('.rules-response-tabs')).not.toBeNull());
  const opener = document.querySelector('[aria-label="More response actions"]');
  if (opener === null) throw new Error('the response holds no "⋯"');
  fireEvent.click(opener);
  await waitFor(() => expect(openMenuEntries()).toContain('Copy body'));
  return openMenuEntries();
}

describe("a GraphQL request's Save Response", () => {
  it('is in the "⋯" of its response for who may save one', async () => {
    expect(await responseActionsAfterAQuery(true)).toContain('Save Response');
  });

  it('is not there for who may not, and Copy body stays', async () => {
    const entries = await responseActionsAfterAQuery(false);

    expect(entries).toContain('Copy body');
    expect(entries).not.toContain('Save Response');
  });
});
