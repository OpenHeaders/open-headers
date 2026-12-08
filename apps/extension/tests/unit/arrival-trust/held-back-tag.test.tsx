// @vitest-environment jsdom
/**
 * HeldBackTag — the strip's tag for what a send went without and the
 * box it opens. The tag and its rows are the snapshot's alone, so they
 * stay on a response sent before its leaf was trusted; what is read
 * live, for the request the response answers for, is the leaf's
 * standing: the press while it is held; once it is trusted a checked
 * line, with the tag and the title turned to the past in the neutral
 * tone ("sent before" for an ended send, "started before" for a session
 * still open); nothing until the record is read and nothing on a
 * surface that knows no request.
 */

import '../../helpers/resize-observer';
import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { OH, setHostStorage, wsKeys } from '@openheaders/core/storage';
import type { ExecutedHeldBack, SentAsWrittenReference } from '@openheaders/core/types';
import GrpcMetaStrip from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcMetaStrip';
import HeldBackTag, {
  heldBackHasBadge,
} from '@openheaders/ui/workbench/components/request-editor/response/HeldBackTag';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { ResponseLeafProvider } from '@openheaders/ui/workbench/hooks/ResponseLeafContext';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../../helpers/memory-host-storage';

const WS = 'wsshown1';
const OTHER = 'wsother1';
const HELD_WORKSPACE: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
const HELD_COLLECTION: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00001'] };
const TRUSTED: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };

const TWO_SCRIPTS: ExecutedHeldBack = {
  scripts: [
    { kind: 'pre-request', level: 'collection', uid: 'col00001', name: 'Payments' },
    { kind: 'post-response', level: 'request', uid: 'req00001', name: 'Create charge' },
  ],
};
const HELD_REFERENCE: SentAsWrittenReference = {
  reference: 'vault.PAYMENTS_KEY',
  hint: 'Not read: this device has not trusted this request yet.',
  kind: 'held',
};
const MISSED: SentAsWrittenReference = { reference: 'env.HOST', hint: 'No active environment is selected.' };

const SENTENCE =
  "This request ran without its scripts and without this device's secrets: it was not trusted on this device.";
const TRUST_THEN_TRY = 'Trust it, then try again.';
const TRUSTED_NOW = 'Trusted now: try again.';
const TITLE = 'Not trusted on this device';
const TITLE_SENT_BEFORE = 'Sent before it was trusted';

let storage: MemoryHostStorage;
let trustCalls: Mock<(type: string, payload: unknown) => void>;
let keeps: boolean;

/** A host that keeps the trust it is asked for, as the answerer does — or refuses it. */
function installBridge(): void {
  trustCalls = vi.fn();
  const bridge: HostBridge = {
    call: async (type, ...args) => {
      trustCalls(String(type), args[0]);
      if (!keeps) return { success: false, error: 'this host keeps no trust at arrival' } as never;
      const { workspaceId } = args[0] as { workspaceId: string };
      await storage.set(wsKeys(workspaceId).arrivalTrust, TRUSTED);
      return { success: true } as never;
    },
    broadcast: () => {},
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
}

interface Sent {
  heldBack?: ExecutedHeldBack;
  sentAsWritten?: SentAsWrittenReference[];
}

/** The tag as a request editor's strip mounts it: the leaf's collection, and the workspace its script mode is read for. */
function renderInEditor(sent: Sent, collectionUid: string | undefined, modeWorkspaceId: string | null = WS): void {
  render(
    <EditingScopeWorkspaceProvider workspaceId={WS}>
      <ResponseLeafProvider workspaceId={modeWorkspaceId} collectionUid={collectionUid}>
        <HeldBackTag heldBack={sent.heldBack} sentAsWritten={sent.sentAsWritten} />
      </ResponseLeafProvider>
    </EditingScopeWorkspaceProvider>,
  );
}

const tag = (): HTMLElement => screen.getByTestId('oh-response-held-back');

async function openBox(): Promise<HTMLElement> {
  fireEvent.mouseEnter(tag());
  return screen.findByTestId('oh-left-out-box');
}

/** The trusted line carries the success check ahead of its sentence. */
const trustedLineIsChecked = (): boolean =>
  screen.getByTestId('oh-left-out-trusted').querySelector('.anticon-check-circle') !== null;

const rowsOf = (testId: string): string[] =>
  screen.getAllByTestId(testId).map((row) => Array.from(row.children, (cell) => cell.textContent).join(' | '));

/** A vault entry's row: its lead, then the setting's name and the entry's, each its own text. */
function entryRowOf(testId: string): Array<string | null> {
  const [lead, named] = Array.from(screen.getByTestId(testId).children);
  return [lead?.textContent ?? null, ...Array.from(named?.children ?? [], (part) => part.textContent)];
}

const BOTH_ENTRIES = { clientCertificate: 'dev-cert', proxyCredential: 'corp-proxy' };

beforeEach(async () => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
  // A send that went without something was sent held: the record says so unless a case writes another.
  await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
  keeps = true;
  installBridge();
  registerCapability('scriptRuntime', () => ['safe', 'developer']);
});

afterEach(() => {
  unregisterCapability('scriptRuntime');
  cleanup();
});

describe('HeldBackTag', () => {
  it('stays quiet for a send that went without nothing, a plain miss included', () => {
    expect(heldBackHasBadge(undefined, undefined)).toBe(false);
    expect(heldBackHasBadge(undefined, [MISSED])).toBe(false);
    renderInEditor({ sentAsWritten: [MISSED] }, 'col00001');
    expect(screen.queryByTestId('oh-response-held-back')).toBeNull();
  });

  it("counts the scripts of the send's own chain that did not run, in the warning tone", () => {
    expect(heldBackHasBadge(TWO_SCRIPTS, undefined)).toBe(true);
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    expect(tag().className).toContain('ant-tag-warning');
    cleanup();
    renderInEditor({ heldBack: { scripts: TWO_SCRIPTS.scripts.slice(0, 1) } }, 'col00001');
    expect(tag().textContent).toBe('Not trusted · 1 script not run');
  });

  it('says "Not trusted" alone where the send carried no script, for a held reference and for a token', () => {
    expect(heldBackHasBadge(undefined, [HELD_REFERENCE])).toBe(true);
    renderInEditor({ sentAsWritten: [HELD_REFERENCE] }, 'col00001');
    expect(tag().textContent).toBe('Not trusted');
    cleanup();
    renderInEditor({ heldBack: { scripts: [], oauthToken: true } }, 'col00001');
    expect(tag().textContent).toBe('Not trusted');
  });

  it('opens on hover and lists each script by its slot and its level, then every secret not read', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderInEditor(
      { heldBack: { ...TWO_SCRIPTS, oauthToken: true }, sentAsWritten: [MISSED, HELD_REFERENCE] },
      'col00001',
    );
    await openBox();
    expect(screen.getByText('Not trusted on this device')).toBeTruthy();
    expect(screen.getByText(SENTENCE)).toBeTruthy();
    expect(rowsOf('oh-left-out-script')).toEqual([
      'Not run | Before request · Collection ‘Payments’',
      'Not run | After response · Request',
    ]);
    expect(rowsOf('oh-left-out-reference')).toEqual(['Not read | {{vault.PAYMENTS_KEY}}']);
    expect(rowsOf('oh-left-out-token')).toEqual(['Not read | OAuth 2.0 token']);
  });

  it('says "Not trusted" alone for a send that went without a vault entry its setting named, and lists each', async () => {
    expect(heldBackHasBadge({ scripts: [], clientCertificate: 'dev-cert' }, undefined)).toBe(true);
    expect(heldBackHasBadge({ scripts: [], proxyCredential: 'corp-proxy' }, undefined)).toBe(true);
    renderInEditor({ heldBack: { scripts: [], ...BOTH_ENTRIES } }, 'col00001');
    expect(tag().textContent).toBe('Not trusted');
    await openBox();
    expect(entryRowOf('oh-left-out-certificate')).toEqual(['Not read', 'Client certificate', 'dev-cert']);
    expect(entryRowOf('oh-left-out-proxy-credential')).toEqual(['Not read', 'Proxy credentials', 'corp-proxy']);
    expect(screen.queryByTestId('oh-left-out-script')).toBeNull();
    expect(screen.queryByTestId('oh-left-out-token')).toBeNull();
  });

  it('draws one entry’s row without the other’s, and neither for a send that named none', async () => {
    renderInEditor({ heldBack: { scripts: [], proxyCredential: 'corp-proxy' } }, 'col00001');
    await openBox();
    expect(entryRowOf('oh-left-out-proxy-credential')).toEqual(['Not read', 'Proxy credentials', 'corp-proxy']);
    expect(screen.queryByTestId('oh-left-out-certificate')).toBeNull();
    cleanup();
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    await openBox();
    expect(screen.queryByTestId('oh-left-out-certificate')).toBeNull();
    expect(screen.queryByTestId('oh-left-out-proxy-credential')).toBeNull();
  });

  it('keeps the tag’s count the count of scripts not run, whatever else the send went without', async () => {
    renderInEditor({ heldBack: { ...TWO_SCRIPTS, oauthToken: true, ...BOTH_ENTRIES } }, 'col00001');
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    await openBox();
    expect(rowsOf('oh-left-out-script')).toHaveLength(2);
    expect(rowsOf('oh-left-out-token')).toEqual(['Not read | OAuth 2.0 token']);
    expect(entryRowOf('oh-left-out-certificate')).toEqual(['Not read', 'Client certificate', 'dev-cert']);
    expect(entryRowOf('oh-left-out-proxy-credential')).toEqual(['Not read', 'Proxy credentials', 'corp-proxy']);
  });

  it("names a session's hook by its own slot, and a folder by its name", async () => {
    renderInEditor(
      {
        heldBack: {
          scripts: [
            { kind: 'ws-before-connect', level: 'folder', uid: 'fol00001', name: 'Streams' },
            { kind: 'mqtt-on-message', level: 'request', uid: 'req00002', name: 'Telemetry' },
            { kind: 'grpc-before-invoke', level: 'request', uid: 'req00003', name: 'Watch' },
          ],
        },
      },
      'col00001',
    );
    await openBox();
    expect(rowsOf('oh-left-out-script')).toEqual([
      'Not run | Before connect · Folder ‘Streams’',
      'Not run | On message · Request',
      'Not run | Before invoke · Request',
    ]);
  });

  it('offers the trust of the collection the response answers for, and asks it with the workspace the page shows', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001', OTHER);
    await openBox();
    expect(await screen.findByText(TRUST_THEN_TRY)).toBeTruthy();
    const press = screen.getByTestId('oh-arrival-trust-grant');
    expect(press.textContent).toBe('Trust this collection');
    fireEvent.click(press);
    await waitFor(() => expect(trustCalls).toHaveBeenCalledTimes(1));
    expect(trustCalls.mock.calls[0]).toEqual(['oh.arrivalTrust.trustCollection', { workspaceId: WS, uid: 'col00001' }]);
    expect(storage.reads).not.toContain(wsKeys(OTHER).arrivalTrust.key);
  });

  it('once the host keeps the trust says so with a check in place of the press, and the tag and the title turn to the past in the neutral tone, the rows kept', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    await openBox();
    expect(screen.getByText(TITLE)).toBeTruthy();
    fireEvent.click(await screen.findByTestId('oh-arrival-trust-grant'));
    expect((await screen.findByTestId('oh-left-out-trusted')).textContent).toBe(TRUSTED_NOW);
    expect(trustedLineIsChecked()).toBe(true);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(screen.queryByText(TRUST_THEN_TRY)).toBeNull();
    expect(tag().textContent).toBe('Sent before trust · 2 scripts not run');
    expect(tag().className).not.toContain('ant-tag-warning');
    expect(screen.getByText(TITLE_SENT_BEFORE)).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(screen.getByText(SENTENCE)).toBeTruthy();
    expect(rowsOf('oh-left-out-script')).toHaveLength(2);
  });

  it('says the leaf is trusted now for a response read after its trust, with no press, its tag and title in the past', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, TRUSTED);
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    await waitFor(() => expect(tag().textContent).toBe('Sent before trust · 2 scripts not run'));
    expect(tag().className).not.toContain('ant-tag-warning');
    await openBox();
    expect((await screen.findByTestId('oh-left-out-trusted')).textContent).toBe(TRUSTED_NOW);
    expect(trustedLineIsChecked()).toBe(true);
    expect(screen.getByText(TITLE_SENT_BEFORE)).toBeTruthy();
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(trustCalls).not.toHaveBeenCalled();
  });

  it('says "Sent before trust" alone, once trusted, where the send carried no script', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, TRUSTED);
    renderInEditor({ heldBack: { scripts: [], ...BOTH_ENTRIES } }, 'col00001');
    await waitFor(() => expect(tag().textContent).toBe('Sent before trust'));
    cleanup();
    renderInEditor({ heldBack: { scripts: TWO_SCRIPTS.scripts.slice(0, 1) } }, 'col00001');
    await waitFor(() => expect(tag().textContent).toBe('Sent before trust · 1 script not run'));
  });

  it("offers the workspace's trust while the workspace is held, for a scratch draft too", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    renderInEditor({ heldBack: TWO_SCRIPTS }, undefined);
    await openBox();
    const press = await screen.findByTestId('oh-arrival-trust-grant');
    expect(press.textContent).toBe('Trust this workspace');
    fireEvent.click(press);
    await waitFor(() => expect(trustCalls).toHaveBeenCalledTimes(1));
    expect(trustCalls.mock.calls[0]).toEqual(['oh.arrivalTrust.trustWorkspace', { workspaceId: WS }]);
  });

  it('offers nothing for the leaf of a collection that is not the one held', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00002');
    await openBox();
    expect(await screen.findByTestId('oh-left-out-trusted')).toBeTruthy();
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
  });

  it('draws the rows alone until the record is read', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    storage.holdReads();
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    await openBox();
    expect(rowsOf('oh-left-out-script')).toHaveLength(2);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(screen.queryByTestId('oh-left-out-trusted')).toBeNull();
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    expect(tag().className).toContain('ant-tag-warning');
    expect(screen.getByText(TITLE)).toBeTruthy();
    await act(async () => storage.releaseReads());
    expect(await screen.findByTestId('oh-arrival-trust-grant')).toBeTruthy();
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
  });

  it('draws the rows alone, and reads no record, on a surface that knows no request', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_WORKSPACE);
    render(
      <EditingScopeWorkspaceProvider workspaceId={WS}>
        <HeldBackTag heldBack={TWO_SCRIPTS} sentAsWritten={[HELD_REFERENCE]} />
      </EditingScopeWorkspaceProvider>,
    );
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    await openBox();
    expect(screen.getByText(SENTENCE)).toBeTruthy();
    expect(rowsOf('oh-left-out-script')).toHaveLength(2);
    expect(rowsOf('oh-left-out-reference')).toHaveLength(1);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    expect(screen.queryByTestId('oh-left-out-trusted')).toBeNull();
    expect(storage.reads).not.toContain(wsKeys(WS).arrivalTrust.key);
  });

  it("says Developer mode's line beside the press where the workspace rides it, and not once trusted", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    await openBox();
    await screen.findByTestId('oh-arrival-trust-grant');
    expect(screen.queryByTestId('oh-arrival-trust-developer')).toBeNull();
    cleanup();
    await storage.set(OH.scriptExecutionModes, { [WS]: 'developer' });
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    await openBox();
    expect(await screen.findByTestId('oh-arrival-trust-developer')).toBeTruthy();
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    await screen.findByTestId('oh-left-out-trusted');
    expect(screen.queryByTestId('oh-arrival-trust-developer')).toBeNull();
  });

  it("says the press's own sentence where the host does not keep the trust, and keeps the press", async () => {
    keeps = false;
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderInEditor({ heldBack: TWO_SCRIPTS }, 'col00001');
    await openBox();
    fireEvent.click(await screen.findByTestId('oh-arrival-trust-grant'));
    expect((await screen.findByRole('alert')).textContent).toBe('The choice could not be kept. Try again.');
    expect(screen.getByTestId('oh-arrival-trust-grant')).toBeTruthy();
    expect(screen.queryByTestId('oh-left-out-trusted')).toBeNull();
  });

  it('rides the gRPC strip off the call’s own facts, and not a call that went without nothing', () => {
    render(<GrpcMetaStrip status={0} heldBack={TWO_SCRIPTS} sentAsWritten={[HELD_REFERENCE]} />);
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    cleanup();
    render(<GrpcMetaStrip status={0} sentAsWritten={[HELD_REFERENCE]} />);
    expect(tag().textContent).toBe('Not trusted');
    cleanup();
    render(<GrpcMetaStrip status={0} sentAsWritten={[MISSED]} />);
    expect(screen.queryByTestId('oh-response-held-back')).toBeNull();
  });
});

describe('HeldBackTag under a session that is still open', () => {
  const SENTENCE_OPEN =
    "This request is running without its scripts and without this device's secrets: it was not trusted on this device when it started.";
  const TRUST_THEN_START = 'Trust it, then start it again.';
  const TRUSTED_NOW_START = 'Trusted now: start it again.';
  const TITLE_STARTED_BEFORE = 'Started before it was trusted';

  function renderOpen(sent: Sent, collectionUid: string | undefined): void {
    render(
      <EditingScopeWorkspaceProvider workspaceId={WS}>
        <ResponseLeafProvider workspaceId={WS} collectionUid={collectionUid}>
          <HeldBackTag heldBack={sent.heldBack} sentAsWritten={sent.sentAsWritten} stillOpen />
        </ResponseLeafProvider>
      </EditingScopeWorkspaceProvider>,
    );
  }

  it('says the session is running without them, and to start it again beside the same press', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderOpen({ heldBack: TWO_SCRIPTS, sentAsWritten: [HELD_REFERENCE] }, 'col00001');
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    await openBox();
    expect(screen.getByText(SENTENCE_OPEN)).toBeTruthy();
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(rowsOf('oh-left-out-script')).toHaveLength(2);
    expect(rowsOf('oh-left-out-reference')).toEqual(['Not read | {{vault.PAYMENTS_KEY}}']);
    expect(await screen.findByText(TRUST_THEN_START)).toBeTruthy();
    expect(screen.queryByText(TRUST_THEN_TRY)).toBeNull();
    expect(screen.getByTestId('oh-arrival-trust-grant').textContent).toBe('Trust this collection');
  });

  it('once trusted says to start it again with a check, and its tag and title say it started before the trust, in the neutral tone', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    renderOpen({ heldBack: TWO_SCRIPTS }, 'col00001');
    expect(tag().className).toContain('ant-tag-warning');
    await openBox();
    expect(screen.getByText(TITLE)).toBeTruthy();
    fireEvent.click(await screen.findByTestId('oh-arrival-trust-grant'));
    expect((await screen.findByTestId('oh-left-out-trusted')).textContent).toBe(TRUSTED_NOW_START);
    expect(trustedLineIsChecked()).toBe(true);
    expect(screen.queryByTestId('oh-arrival-trust-grant')).toBeNull();
    // It still runs as it started: the tag says when, not that it was sent.
    expect(tag().textContent).toBe('Started before trust · 2 scripts not run');
    expect(tag().className).not.toContain('ant-tag-warning');
    expect(screen.getByText(TITLE_STARTED_BEFORE)).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(screen.queryByText(TITLE_SENT_BEFORE)).toBeNull();
    expect(screen.getByText(SENTENCE_OPEN)).toBeTruthy();
    expect(rowsOf('oh-left-out-script')).toHaveLength(2);
  });

  it('says "Started before trust" alone, once trusted, where the open session carried no script', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, TRUSTED);
    renderOpen({ heldBack: { scripts: [], ...BOTH_ENTRIES } }, 'col00001');
    await waitFor(() => expect(tag().textContent).toBe('Started before trust'));
    expect(tag().className).not.toContain('ant-tag-warning');
    cleanup();
    renderOpen({ heldBack: { scripts: TWO_SCRIPTS.scripts.slice(0, 1) } }, 'col00001');
    await waitFor(() => expect(tag().textContent).toBe('Started before trust · 1 script not run'));
  });

  it('keeps "Not trusted" in the warning tone on an open session until the record is read, and where no request is known', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, TRUSTED);
    storage.holdReads();
    renderOpen({ heldBack: TWO_SCRIPTS }, 'col00001');
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    expect(tag().className).toContain('ant-tag-warning');
    await act(async () => storage.releaseReads());
    await waitFor(() => expect(tag().textContent).toBe('Started before trust · 2 scripts not run'));
    cleanup();
    render(
      <EditingScopeWorkspaceProvider workspaceId={WS}>
        <HeldBackTag heldBack={TWO_SCRIPTS} sentAsWritten={undefined} stillOpen />
      </EditingScopeWorkspaceProvider>,
    );
    expect(tag().textContent).toBe('Not trusted · 2 scripts not run');
    expect(tag().className).toContain('ant-tag-warning');
  });

  it('lists the entries a connected session dialed without, off the frame that opened it', async () => {
    renderOpen({ heldBack: { scripts: [], ...BOTH_ENTRIES } }, 'col00001');
    expect(tag().textContent).toBe('Not trusted');
    await openBox();
    expect(screen.getByText(SENTENCE_OPEN)).toBeTruthy();
    expect(entryRowOf('oh-left-out-certificate')).toEqual(['Not read', 'Client certificate', 'dev-cert']);
    expect(entryRowOf('oh-left-out-proxy-credential')).toEqual(['Not read', 'Proxy credentials', 'corp-proxy']);
  });
});
