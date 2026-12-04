// @vitest-environment jsdom
/**
 * RequestEditor — what a saved HTTP request's tab holds that writes at
 * once, or leads to a tab that could not be saved. Pins:
 *   - the "⋯" menu holds Convert to GraphQL request, on a request whose
 *     body is GraphQL, only for who may convert; the copies stay for
 *     everyone;
 *   - the response's Create workflow offers Create new workflow only to
 *     who may make one — the editor hands the answer on to its response
 *     panel.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// EditorHeader reads `keyboard.save`, and the tabs their own knobs, off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { Request } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import RequestEditor from '@openheaders/ui/workbench/components/request-editor/RequestEditor';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

const VIEWER_QUERY: Request = {
  ...buildEmptyRequest({ uid: 'req00001', path: 'requests/shop-col00001/viewer-req00001', name: 'Viewer' }),
  method: 'POST',
  url: 'https://api.openheaders.io/graphql',
  body: { type: 'graphql', content: 'query { viewer { id } }' },
};

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    requests: [VIEWER_QUERY],
    collections: [],
    folders: [],
    collectionTrees: [],
    getRequest: async () => VIEWER_QUERY,
    updateRequest: vi.fn(),
    execute: vi.fn(),
    convertRequestToGraphql: vi.fn(),
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [] }),
}));

// The tabs' editors are Monaco; the controls under test sit in the two headers.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
});

type EditorProps = React.ComponentProps<typeof RequestEditor>;

function tab(answers: Pick<EditorProps, 'mayConvertToGraphql' | 'mayCreateWorkflow'>) {
  return (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <RequestEditor
              mode="request-edit"
              requestUid={VIEWER_QUERY.uid}
              onExtractToWorkflow={() => undefined}
              {...answers}
            />
          </InAShownWorkspace>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>
  );
}

/** Mount the request's tab and wait for its header: the request is read before the editor is drawn. */
async function mount(answers: Pick<EditorProps, 'mayConvertToGraphql' | 'mayCreateWorkflow'>): Promise<void> {
  render(tab(answers));
  await waitFor(() => expect(document.querySelector('[aria-label="More actions"]')).not.toBeNull());
}

/** The names in the menu the last press opened. */
function openMenuEntries(): string[] {
  return [...document.querySelectorAll('.ant-dropdown-menu-item')].map((item) => item.textContent ?? '');
}

async function moreActions(): Promise<string[]> {
  const opener = document.querySelector('[aria-label="More actions"]');
  if (opener === null) throw new Error('the header holds no "⋯"');
  fireEvent.click(opener);
  await waitFor(() => expect(openMenuEntries()).toContain('Copy as cURL'));
  return openMenuEntries();
}

async function createWorkflow(): Promise<string[]> {
  fireEvent.click(screen.getByText('Create workflow'));
  await waitFor(() => expect(openMenuEntries()).toContain('Attach to existing workflow'));
  return openMenuEntries();
}

describe("a saved HTTP request's tab", () => {
  it('holds Convert to GraphQL request in its "⋯" for who may convert', async () => {
    await mount({ mayConvertToGraphql: true, mayCreateWorkflow: true });

    expect(await moreActions()).toContain('Convert to GraphQL request');
  });

  it('keeps the copies and no Convert to GraphQL request for who may not convert', async () => {
    await mount({ mayConvertToGraphql: false, mayCreateWorkflow: true });

    expect(await moreActions()).not.toContain('Convert to GraphQL request');
  });

  it('offers Create new workflow on its response only to who may make a workflow', async () => {
    await mount({ mayConvertToGraphql: true, mayCreateWorkflow: false });
    expect(await createWorkflow()).not.toContain('Create new workflow');
    cleanup();

    await mount({ mayConvertToGraphql: true, mayCreateWorkflow: true });
    expect(await createWorkflow()).toContain('Create new workflow');
  });
});
