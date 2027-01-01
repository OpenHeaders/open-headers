// @vitest-environment jsdom
/**
 * RequestEditor — what a saved HTTP request's tab holds that writes at
 * once, or leads to a tab that could not be saved. Pins:
 *   - the "⋯" menu holds Convert to GraphQL request, on a request whose
 *     body is GraphQL, only for who may convert; the copies stay for
 *     everyone;
 *   - the response's Create workflow offers Create new workflow only to
 *     who may make one — the editor hands the answer on to its response
 *     panel;
 *   - the response's "⋯" holds Save Response only for who may save one;
 *     Copy body stays for everyone;
 *   - the Spec tab holds the import and the spec made there only for
 *     who may make a spec.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// EditorHeader reads `keyboard.save`, and the tabs their own knobs, off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { ExecutedRequestSnapshot, Request } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import RequestEditor from '@openheaders/ui/workbench/components/request-editor/RequestEditor';
import { stashHandoffResponse } from '@openheaders/ui/workbench/components/request-editor/response-handoff';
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

/** An answer the tab opens with, as a tab does that was saved to a collection after a send. */
const AN_ANSWER: ExecutedRequestSnapshot = {
  status: 200,
  statusText: 'OK',
  url: 'https://api.openheaders.io/graphql',
  headers: [],
  body: '{"data":{"viewer":{"id":"1"}}}',
  bodyTruncated: false,
  bodyBytes: 30,
  durationMs: 42,
  error: null,
};

type EditorProps = React.ComponentProps<typeof RequestEditor>;
type Answers = Pick<
  EditorProps,
  'mayConvertToGraphql' | 'mayCreateWorkflow' | 'mayCreateSpec' | 'maySaveResponse' | 'maySendAtServer'
>;

const EVERY_ANSWER_YES: Answers = {
  mayConvertToGraphql: true,
  mayCreateWorkflow: true,
  mayCreateSpec: true,
  maySaveResponse: true,
  maySendAtServer: true,
};

function tab(answers: Answers) {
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
async function mount(answers: Answers): Promise<void> {
  render(tab(answers));
  await waitFor(() => expect(document.querySelector('[aria-label="More actions"]')).not.toBeNull());
}

/** The names in the menu the last press opened — an entry's label, without its icon. */
function openMenuEntries(): string[] {
  return [...document.querySelectorAll('.ant-dropdown-menu-item .ant-dropdown-menu-title-content')].map(
    (label) => label.textContent ?? '',
  );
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

/** The response's own "⋯", on a tab that opened with an answer. */
async function responseActions(): Promise<string[]> {
  const opener = document.querySelector('[aria-label="More response actions"]');
  if (opener === null) throw new Error('the response holds no "⋯"');
  fireEvent.click(opener);
  await waitFor(() => expect(openMenuEntries()).toContain('Copy body'));
  return openMenuEntries();
}

describe("a saved HTTP request's tab", () => {
  it('holds Convert to GraphQL request in its "⋯" for who may convert', async () => {
    await mount(EVERY_ANSWER_YES);

    expect(await moreActions()).toContain('Convert to GraphQL request');
  });

  it('keeps the copies and no Convert to GraphQL request for who may not convert', async () => {
    await mount({ ...EVERY_ANSWER_YES, mayConvertToGraphql: false });

    expect(await moreActions()).not.toContain('Convert to GraphQL request');
  });

  it('offers Create new workflow on its response only to who may make a workflow', async () => {
    await mount({ ...EVERY_ANSWER_YES, mayCreateWorkflow: false });
    expect(await createWorkflow()).not.toContain('Create new workflow');
    cleanup();

    await mount(EVERY_ANSWER_YES);
    expect(await createWorkflow()).toContain('Create new workflow');
  });

  it('holds Save Response in its response\'s "⋯" only for who may save one', async () => {
    stashHandoffResponse(VIEWER_QUERY.uid, AN_ANSWER);
    await mount({ ...EVERY_ANSWER_YES, maySaveResponse: false });
    expect(await responseActions()).not.toContain('Save Response');
    cleanup();

    stashHandoffResponse(VIEWER_QUERY.uid, AN_ANSWER);
    await mount(EVERY_ANSWER_YES);
    expect(await responseActions()).toContain('Save Response');
  });

  it('holds the import and the spec made there on its Spec tab only for who may make a spec', async () => {
    await mount({ ...EVERY_ANSWER_YES, mayCreateSpec: false });
    fireEvent.click(screen.getByText('Spec'));
    await waitFor(() => expect(screen.getByTestId('request-spec-tab')).toBeTruthy());
    expect(screen.queryByTestId('request-spec-tab-import')).toBeNull();
    expect(screen.queryByTestId('request-spec-tab-create')).toBeNull();
    cleanup();

    await mount(EVERY_ANSWER_YES);
    fireEvent.click(screen.getByText('Spec'));
    await waitFor(() => expect(screen.getByTestId('request-spec-tab-import')).toBeTruthy());
    expect(screen.getByTestId('request-spec-tab-create')).toBeTruthy();
  });
});
