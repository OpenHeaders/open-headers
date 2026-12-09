// @vitest-environment jsdom
/**
 * The node runtime's remedy under a verification failure: the error
 * state renders the TrustCertificateOffer for a `trust-certificate`
 * hint, which probes the endpoint, shows the presented leaf and the
 * code, pins the self-signed anchor on this device (then resends),
 * offers the workspace only for a CA anchor, says so when the server
 * presents no pinnable root, and lets a failed probe retry. Browser
 * hosts never see it (no probe, no gesture).
 *
 * The workspace is offered only to who may add to its trusted
 * certificates — the card asks for itself: a read-only member keeps
 * this device's gesture alone, who holds the one act the press asks is
 * offered the workspace, and it goes at once when the answer is lost.
 */

import { type HostBridge, type PresentedCertificateWire, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { TrustCertificateErrorHint } from '@openheaders/core/types';
import ResponseErrorState from '@openheaders/ui/workbench/components/request-editor/response/ResponseErrorState';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../helpers/held-acts';

const { mockAddRoot, mockHeldActs } = vi.hoisted(() => ({ mockAddRoot: vi.fn(), mockHeldActs: vi.fn() }));

// The device-trust client runs for real over a fake host bridge — the
// probe and the pin are the two routes the offer drives.
const mockProbe = vi.fn();
const mockAddDevice = vi.fn();
const bridge: HostBridge = {
  call: ((type: string, payload?: unknown) => {
    if (type === 'oh.deviceTrust.probe') return Promise.resolve(mockProbe(payload));
    if (type === 'oh.deviceTrust.add') return Promise.resolve(mockAddDevice(payload));
    return Promise.reject(new Error(`unexpected `));
  }) as HostBridge['call'],
  broadcast: () => {},
  subscribe: () => () => {},
  presence: () => () => {},
};

vi.mock('@openheaders/ui/shared/hooks/mutators/useTrustedRootsMutator', () => ({
  useTrustedRootsMutator: () => ({ addRoot: mockAddRoot, removeRoot: vi.fn(), replaceRoots: vi.fn() }),
}));

// The card's answers are handed in by the suite: the read off the
// page's mirror has suites of its own.
vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => mockHeldActs(workspaceId),
}));

const PEM = '-----BEGIN CERTIFICATE-----\nLEAF\n-----END CERTIFICATE-----\n';

/** A chain that closes on a CA the workspace could trust. */
const A_CHAIN_UNDER_A_TEAM_ROOT = {
  ok: true,
  chain: [
    link({ issuer: 'CN=Team Root' }, false),
    link({ subject: 'CN=Team Root', issuer: 'CN=Team Root', isCa: true }, true),
  ],
};

function link(overrides: Partial<PresentedCertificateWire['summary']>, selfSigned: boolean): PresentedCertificateWire {
  return {
    pem: PEM,
    selfSigned,
    summary: {
      subject: 'CN=localhost',
      issuer: 'CN=localhost',
      fingerprintSha256: 'ab'.repeat(32),
      notBefore: '2026-01-01T00:00:00.000Z',
      notAfter: '2036-01-01T00:00:00.000Z',
      isCa: false,
      chainLength: 1,
      ...overrides,
    },
  };
}

const hint: TrustCertificateErrorHint = {
  kind: 'trust-certificate',
  certificate: true,
  host: '127.0.0.1',
  port: 3443,
  code: 'DEPTH_ZERO_SELF_SIGNED_CERT',
  netError: 'DEPTH_ZERO_SELF_SIGNED_CERT',
};

beforeEach(() => {
  setHostBridge(bridge);
  registerCapability('requestRuntime', () => 'node');
  mockProbe.mockReset();
  mockAddDevice.mockReset();
  mockAddDevice.mockReturnValue({ ok: true, certificate: { uid: 'pin00001', name: 'localhost', certPem: PEM } });
  mockAddRoot.mockReset();
  mockAddRoot.mockResolvedValue({ ok: true, root: { uid: 'root0001', name: 'x', certPem: PEM } });
  mockHeldActs.mockReset();
  mockHeldActs.mockReturnValue(A_PERSON_WHO_HOLDS_EVERYTHING);
});

afterEach(() => {
  unregisterCapability('requestRuntime');
  cleanup();
});

function errorState(onResend: () => void, workspaceId: string | null) {
  return (
    <App>
      <EditingScopeWorkspaceProvider workspaceId={workspaceId}>
        <ResponseErrorState error="TLS certificate error" hint={hint} layout="vertical" onResend={onResend} />
      </EditingScopeWorkspaceProvider>
    </App>
  );
}

function renderError(onResend = vi.fn(), workspaceId: string | null = 'ws-1') {
  render(errorState(onResend, workspaceId));
  return onResend;
}

describe('TrustCertificateOffer', () => {
  it('probes the failed endpoint, shows the presented leaf and pins the self-signed anchor on this device, then resends', async () => {
    mockProbe.mockReturnValue({ ok: true, chain: [link({}, true)] });
    const onResend = renderError();
    expect(screen.getByText('Trust the certificate 127.0.0.1:3443 presented')).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('oh-trust-presented')).toBeTruthy());
    expect(mockProbe).toHaveBeenCalledWith({ host: '127.0.0.1', port: 3443 });
    expect(screen.getAllByText('CN=localhost')).toHaveLength(2);
    expect(screen.getByText('DEPTH_ZERO_SELF_SIGNED_CERT')).toBeTruthy();
    expect(screen.queryByTestId('oh-trust-add-workspace')).toBeNull();
    fireEvent.click(screen.getByTestId('oh-trust-on-device'));
    await waitFor(() => expect(mockAddDevice).toHaveBeenCalledTimes(1));
    expect(mockAddDevice.mock.calls[0]?.[0]).toEqual({ certPem: PEM, name: 'localhost', origin: '127.0.0.1:3443' });
    await waitFor(() => expect(onResend).toHaveBeenCalledTimes(1));
  });

  it('offers the workspace for a CA anchor and commits through the mutator', async () => {
    mockProbe.mockReturnValue(A_CHAIN_UNDER_A_TEAM_ROOT);
    const onResend = renderError();
    await waitFor(() => expect(screen.getByTestId('oh-trust-add-workspace')).toBeTruthy());
    fireEvent.click(screen.getByTestId('oh-trust-add-workspace'));
    await waitFor(() => expect(mockAddRoot).toHaveBeenCalledWith({ certPem: PEM, name: 'Team Root' }));
    await waitFor(() => expect(onResend).toHaveBeenCalledTimes(1));
    expect(mockAddDevice).not.toHaveBeenCalled();
  });

  it('asks about the shown workspace, and keeps this device alone for a read-only member', async () => {
    mockHeldActs.mockReturnValue(A_PERSON_WHO_ONLY_READS);
    mockProbe.mockReturnValue(A_CHAIN_UNDER_A_TEAM_ROOT);
    renderError();
    await waitFor(() => expect(screen.getByTestId('oh-trust-on-device')).toBeTruthy());
    expect(mockHeldActs).toHaveBeenCalledWith('ws-1');
    expect(screen.getByTestId('oh-trust-on-device').hasAttribute('disabled')).toBe(false);
    expect(screen.queryByTestId('oh-trust-add-workspace')).toBeNull();
  });

  it('offers the workspace to who holds the one act its press asks', async () => {
    mockHeldActs.mockReturnValue(aPersonWhoHolds(['workspace:read', 'certificate:update']));
    mockProbe.mockReturnValue(A_CHAIN_UNDER_A_TEAM_ROOT);
    renderError();
    await waitFor(() => expect(screen.getByTestId('oh-trust-add-workspace')).toBeTruthy());
  });

  it('takes the workspace away at once when the answer is lost, and leaves this device', async () => {
    mockProbe.mockReturnValue(A_CHAIN_UNDER_A_TEAM_ROOT);
    const onResend = vi.fn();
    const { rerender } = render(errorState(onResend, 'ws-1'));
    await waitFor(() => expect(screen.getByTestId('oh-trust-add-workspace')).toBeTruthy());
    mockHeldActs.mockReturnValue(A_PERSON_WHO_ONLY_READS);
    rerender(errorState(onResend, 'ws-1'));
    expect(screen.queryByTestId('oh-trust-add-workspace')).toBeNull();
    expect(screen.getByTestId('oh-trust-on-device')).toBeTruthy();
    expect(mockAddRoot).not.toHaveBeenCalled();
  });

  it('says so when the server presents no pinnable root and keeps the device gesture disabled', async () => {
    mockProbe.mockReturnValue({ ok: true, chain: [link({ issuer: 'CN=Missing Root' }, false)] });
    renderError();
    await waitFor(() => expect(screen.getByTestId('oh-trust-no-anchor')).toBeTruthy());
    expect(screen.getByTestId('oh-trust-on-device').hasAttribute('disabled')).toBe(true);
  });

  it('a failed probe reports and retries', async () => {
    mockProbe.mockReturnValueOnce({ ok: false, error: 'ECONNREFUSED' });
    mockProbe.mockReturnValueOnce({ ok: true, chain: [link({}, true)] });
    renderError();
    await waitFor(() => expect(screen.getByTestId('oh-trust-probe-failed')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByTestId('oh-trust-presented')).toBeTruthy());
    expect(mockProbe).toHaveBeenCalledTimes(2);
  });

  it('never probes on a browser host', () => {
    unregisterCapability('requestRuntime');
    registerCapability('requestRuntime', () => 'browser');
    renderError();
    expect(mockProbe).not.toHaveBeenCalled();
    expect(screen.queryByTestId('oh-trust-on-device')).toBeNull();
  });
});
