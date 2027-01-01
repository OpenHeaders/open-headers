// @vitest-environment jsdom
/**
 * An HTTP request's Send where the workspace's server opens its socket
 * and judges the person — a tab that server serves. Pins:
 *   - a person the server would refuse has no Send, a chord that stays
 *     the focused field's own, a URL bar whose Enter sends nothing and a
 *     response handed no Resend; the place button stays;
 *   - a person the server answers has all four roads, and each sends;
 *   - a role taken while the tab is open takes Send with it;
 *   - on a browser surface, which sends for whoever sits at it, the
 *     server's answer is not asked.
 *
 * The place is the real reader's answer over each surface's facts,
 * handed to the tab through the place hook.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// EditorHeader reads `keyboard.save`, and the tabs their own knobs, off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { ExecutionPlaceFacts, ResolvedExecutionPlace } from '@openheaders/core/execution-place';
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
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted((): { place: ResolvedExecutionPlace | null; execute: ReturnType<typeof vi.fn> } => ({
  place: null,
  execute: vi.fn(),
}));

// A request's editor also reads where mocks start, for the mock its address lands on: nowhere, here.
vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', async () => {
  const { NO_MOCK_PLACE_FACTS } = await import('../../helpers/place-facts');
  return { useExecutionPlace: () => h.place, useExecutionPlaceFacts: () => NO_MOCK_PLACE_FACTS };
});

const ORDERS: Request = {
  ...buildEmptyRequest({ uid: 'req00001', path: 'requests/shop-col00001/orders-req00001', name: 'Orders' }),
  method: 'GET',
  url: 'https://api.openheaders.io/orders',
};

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    requests: [ORDERS],
    collections: [],
    folders: [],
    collectionTrees: [],
    getRequest: async () => ORDERS,
    updateRequest: vi.fn(),
    execute: h.execute,
    convertRequestToGraphql: vi.fn(),
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [] }),
}));

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

// The two children a send is reached from stand as their one road each.
vi.mock('@openheaders/ui/workbench/components/request-editor/RequestUrlBar', () => ({
  default: ({ onSend }: { onSend: () => void }) => (
    <button type="button" data-testid="url-bar-enter" onClick={onSend} />
  ),
}));
vi.mock('@openheaders/ui/workbench/components/request-editor/response/ResponsePanel', () => ({
  default: ({ onResend }: { onResend?: () => void }) => (
    <button type="button" data-testid="response-resend" disabled={onResend === undefined} onClick={onResend} />
  ),
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(() => {
  seatAPersonWhoMaySave();
  h.execute.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
  h.place = null;
});

function tab(maySendAtServer: boolean) {
  return (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <RequestEditor
              mode="request-edit"
              requestUid={ORDERS.uid}
              mayConvertToGraphql
              mayCreateWorkflow
              mayCreateSpec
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
const sendButton = (): HTMLElement | null => screen.queryByRole('button', { name: /Send$/ });

/** Mount the request's tab on a surface and wait for its header: the request is read before the editor is drawn. */
async function mount(facts: ExecutionPlaceFacts, maySendAtServer: boolean) {
  h.place = placeOver(facts, { kind: 'http' });
  const view = render(tab(maySendAtServer));
  await waitFor(() => expect(placeButton()).not.toBeNull());
  return view;
}

/** ⌘+Enter from inside the editor; whether the key was left to the focused field. */
function chordLeftToTheField(): boolean {
  const inside = placeButton();
  if (inside === null) throw new Error('the editor is not drawn');
  return fireEvent.keyDown(inside, { key: 'Enter', metaKey: true });
}

/** One road pressed, and the send it fired settled: Send is back. */
async function sends(press: () => void, times: number): Promise<void> {
  press();
  await waitFor(() => expect(h.execute).toHaveBeenCalledTimes(times));
  await waitFor(() => expect(sendButton()).not.toBeNull());
}

describe("an HTTP request's Send on a tab its server serves", () => {
  it('is on no road for a person the server would refuse, and the place button stays', async () => {
    await mount(aServedTab(false), false);

    expect(sendButton()).toBeNull();
    expect(placeButton()).not.toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    fireEvent.click(screen.getByTestId('url-bar-enter'));
    expect(screen.getByTestId('response-resend')).toHaveProperty('disabled', true);
    expect(h.execute).not.toHaveBeenCalled();
  });

  it('is on all four roads for a person the server answers, and each sends', async () => {
    await mount(aServedTab(true), true);

    await sends(() => fireEvent.click(sendButton() ?? document.body), 1);
    await sends(() => expect(chordLeftToTheField()).toBe(false), 2);
    await sends(() => fireEvent.click(screen.getByTestId('url-bar-enter')), 3);
    await sends(() => fireEvent.click(screen.getByTestId('response-resend')), 4);
  });

  it('goes with a role taken while the tab is open, and comes back with it', async () => {
    const view = await mount(aServedTab(true), true);
    expect(sendButton()).not.toBeNull();

    view.rerender(tab(false));
    expect(sendButton()).toBeNull();
    expect(chordLeftToTheField()).toBe(true);
    expect(h.execute).not.toHaveBeenCalled();

    view.rerender(tab(true));
    expect(sendButton()).not.toBeNull();
  });
});

describe("an HTTP request's Send on a browser surface", () => {
  it('is there for a person the workspace’s server would refuse: the device sends for them', async () => {
    await mount(aBrowserWithAServer(false), false);

    await sends(() => fireEvent.click(sendButton() ?? document.body), 1);
    await sends(() => expect(chordLeftToTheField()).toBe(false), 2);
    expect(screen.getByTestId('response-resend')).toHaveProperty('disabled', false);
  });
});
