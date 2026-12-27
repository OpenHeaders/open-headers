// @vitest-environment jsdom
/**
 * ResponseErrorState — the HTTP response pane's failure: the fact in the
 * text tone, the classified advice (what to check) under it in the
 * secondary tone, both under the one test id a reader of the error
 * state gets. A send that went without something because its leaf was
 * held says the hold's sentence in the advice's place and offers the
 * trust; once trusted, a checked line and a press that sends again.
 */

import '../helpers/resize-observer';
import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { OH, setHostStorage, wsKeys } from '@openheaders/core/storage';
import type { ExecutedHeldBack } from '@openheaders/core/types';
import ResponseErrorState from '@openheaders/ui/workbench/components/request-editor/response/ResponseErrorState';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { ResponseLeafProvider } from '@openheaders/ui/workbench/hooks/ResponseLeafContext';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../helpers/memory-host-storage';

afterEach(cleanup);

describe('ResponseErrorState', () => {
  it('paints the fact and the advice as two lines under one test id', () => {
    render(
      <ResponseErrorState
        error="127.0.0.1 refused the connection on port 59117 (net::ERR_CONNECTION_REFUSED). Nothing is listening there."
        advice="Is the service running, and on this port?"
        layout="vertical"
      />,
    );
    const state = screen.getByTestId('oh-response-error');
    expect(state.textContent).toContain('Nothing is listening there.');
    expect(state.textContent).toContain('Is the service running, and on this port?');
    const advice = screen.getByTestId('oh-response-error-advice');
    expect(advice.textContent).toBe('Is the service running, and on this port?');
    expect(advice.classList.contains('ant-typography-secondary')).toBe(true);
  });

  it('shows the fact alone when the failure carries no advice', () => {
    render(<ResponseErrorState error="Request timed out after 5000 ms." layout="vertical" />);
    expect(screen.getByTestId('oh-response-error').textContent).toBe('Request timed out after 5000 ms.');
    expect(screen.queryByTestId('oh-response-error-advice')).toBeNull();
  });

  it('says what the editor knows of the failure under the fact, the fact and its advice as they are', () => {
    render(
      <ResponseErrorState
        error="127.0.0.1 refused the connection on port 8141 (net::ERR_CONNECTION_REFUSED). Nothing is listening there."
        advice="Is the service running, and on this port?"
        layout="vertical"
        note={<div data-testid="editor-note">The mock "Notes" is not running.</div>}
      />,
    );
    const state = screen.getByTestId('oh-response-error');
    expect(state.textContent).toContain('Is the service running, and on this port?');
    const note = screen.getByTestId('editor-note');
    expect(state.contains(note)).toBe(false);
    expect(state.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('ResponseErrorState for a send that went without', () => {
  const WS = 'wsshown1';
  const HELD_COLLECTION: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00001'] };
  const HELD_WORKSPACE: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
  const TRUSTED: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };
  const NO_CREDENTIAL: ExecutedHeldBack = { scripts: [], proxyCredential: 'corp-proxy' };

  const FACT = 'The proxy at 127.0.0.1:8080 requires authentication (407).';
  const ADVICE = "Set the request's proxy-credentials setting to a vault string entry holding user:password.";
  const SENTENCE =
    "This request ran without its scripts and without this device's secrets: it was not trusted on this device.";

  let storage: MemoryHostStorage;
  let trustCalls: Mock<(type: string, payload: unknown) => void>;
  let keeps: boolean;

  beforeEach(async () => {
    storage = createMemoryHostStorage();
    setHostStorage(storage);
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    keeps = true;
    trustCalls = vi.fn();
    const bridge: HostBridge = {
      call: async (type, ...args) => {
        // A mount's own bootstrap calls are answered with nothing: this host keeps a trust only when asked for one.
        if (!String(type).startsWith('oh.arrivalTrust.')) return undefined as never;
        trustCalls(String(type), args[0]);
        if (!keeps) return { success: false, error: 'this host keeps no trust at arrival' } as never;
        await storage.set(wsKeys(WS).arrivalTrust, TRUSTED);
        return { success: true } as never;
      },
      broadcast: () => {},
      subscribe: () => () => {},
      presence: () => () => {},
    };
    setHostBridge(bridge);
    registerCapability('scriptRuntime', () => ['safe', 'developer']);
  });

  afterEach(() => {
    unregisterCapability('scriptRuntime');
  });

  interface Mounted {
    heldBack?: ExecutedHeldBack;
    collectionUid?: string;
    onResend?: () => void;
  }

  /** The panel as a request editor mounts it, around the request the response answers for. */
  function renderInEditor({ heldBack = NO_CREDENTIAL, collectionUid = 'col00001', onResend }: Mounted = {}): void {
    render(
      <EditingScopeWorkspaceProvider workspaceId={WS}>
        <ResponseLeafProvider workspaceId={WS} collectionUid={collectionUid}>
          <ResponseErrorState error={FACT} advice={ADVICE} heldBack={heldBack} layout="vertical" onResend={onResend} />
        </ResponseLeafProvider>
      </EditingScopeWorkspaceProvider>,
    );
  }

  const linesUnderTheFact = (): Array<string | null> =>
    Array.from(screen.getByTestId('oh-response-error').children, (line) => line.textContent);

  it("says the hold's sentence in the advice's place and offers the collection's trust", async () => {
    renderInEditor();
    const press = await screen.findByTestId('oh-arrival-trust-grant');
    expect(linesUnderTheFact()).toEqual([FACT, SENTENCE]);
    expect(screen.getByTestId('oh-response-error-held').classList.contains('ant-typography-secondary')).toBe(true);
    expect(screen.queryByTestId('oh-response-error-advice')).toBeNull();
    expect(press.textContent).toBe('Trust this collection');
    expect(screen.queryByTestId('oh-response-error-send-again')).toBeNull();
    fireEvent.click(press);
    await waitFor(() => expect(trustCalls).toHaveBeenCalledTimes(1));
    expect(trustCalls.mock.calls[0]).toEqual(['oh.arrivalTrust.trustCollection', { workspaceId: WS, uid: 'col00001' }]);
  });

  it("offers the workspace's trust while the workspace is held whole", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    renderInEditor();
    expect((await screen.findByTestId('oh-arrival-trust-grant')).textContent).toBe('Trust this workspace');
  });

  it('once the host keeps the trust says so with a check, and its press sends again', async () => {
    const onResend = vi.fn();
    renderInEditor({ onResend });
    fireEvent.click(await screen.findByTestId('oh-arrival-trust-grant'));
    const trusted = await screen.findByTestId('oh-response-error-trusted');
    expect(linesUnderTheFact()).toEqual([FACT, 'Trusted now: try again.']);
    expect(trusted.querySelector('.anticon-check-circle')).not.toBeNull();
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(screen.queryByTestId('oh-response-error-held')).toBeNull();
    expect(screen.queryByTestId('oh-response-error-advice')).toBeNull();
    const again = screen.getByTestId('oh-response-error-send-again');
    expect(again.textContent).toBe('Send again');
    expect(onResend).not.toHaveBeenCalled();
    fireEvent.click(again);
    expect(onResend).toHaveBeenCalledTimes(1);
  });

  it('says it is trusted with no press where the person may not send', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, TRUSTED);
    renderInEditor();
    await screen.findByTestId('oh-response-error-trusted');
    expect(screen.queryByTestId('oh-response-error-send-again')).toBeNull();
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
  });

  it("says Developer mode's line above the press where the workspace rides it", async () => {
    renderInEditor();
    await screen.findByTestId('oh-arrival-trust-grant');
    expect(screen.queryByTestId('oh-arrival-trust-developer')).toBeNull();
    cleanup();
    await storage.set(OH.scriptExecutionModes, { [WS]: 'developer' });
    renderInEditor();
    expect(await screen.findByTestId('oh-arrival-trust-developer')).toBeTruthy();
    expect(screen.getByTestId('oh-arrival-trust-grant')).toBeTruthy();
  });

  it("says the press's own sentence where the host does not keep the trust, and keeps the press", async () => {
    keeps = false;
    renderInEditor();
    fireEvent.click(await screen.findByTestId('oh-arrival-trust-grant'));
    expect((await screen.findByRole('alert')).textContent).toBe('The choice could not be kept. Try again.');
    expect(screen.getByTestId('oh-arrival-trust-grant')).toBeTruthy();
    expect(linesUnderTheFact()).toEqual([FACT, SENTENCE]);
  });

  it('draws as any failure does until the record is read', async () => {
    storage.holdReads();
    renderInEditor();
    expect(linesUnderTheFact()).toEqual([FACT, ADVICE]);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    await act(async () => storage.releaseReads());
    expect(await screen.findByTestId('oh-arrival-trust-grant')).toBeTruthy();
    expect(linesUnderTheFact()).toEqual([FACT, SENTENCE]);
  });

  it('keeps the advice, and reads no record, for a send that went without nothing', () => {
    renderInEditor({ heldBack: { scripts: [] } });
    expect(linesUnderTheFact()).toEqual([FACT, ADVICE]);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(storage.reads).not.toContain(wsKeys(WS).arrivalTrust.key);
  });

  it('keeps the advice, and reads no record, on a surface that knows no request', () => {
    render(
      <EditingScopeWorkspaceProvider workspaceId={WS}>
        <ResponseErrorState error={FACT} advice={ADVICE} heldBack={NO_CREDENTIAL} layout="vertical" />
      </EditingScopeWorkspaceProvider>,
    );
    expect(linesUnderTheFact()).toEqual([FACT, ADVICE]);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(storage.reads).not.toContain(wsKeys(WS).arrivalTrust.key);
  });

  it('keeps the certificate remedy of a held send whose failure is a certificate', async () => {
    render(
      <EditingScopeWorkspaceProvider workspaceId={WS}>
        <ResponseLeafProvider workspaceId={WS} collectionUid="col00001">
          <ResponseErrorState
            error="TLS certificate error reaching localhost (DEPTH_ZERO_SELF_SIGNED_CERT)."
            hint={{ kind: 'open-in-tab', url: 'https://localhost:8443/', certificate: true }}
            heldBack={NO_CREDENTIAL}
            layout="vertical"
          />
        </ResponseLeafProvider>
      </EditingScopeWorkspaceProvider>,
    );
    // Past the moment a record would be read: the certificate's remedy stands alone and none was.
    await act(async () => {});
    expect(screen.getByTestId('oh-response-error-open-tab')).toBeTruthy();
    expect(screen.queryByTestId('oh-response-error-held')).toBeNull();
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(storage.reads).not.toContain(wsKeys(WS).arrivalTrust.key);
  });
});
