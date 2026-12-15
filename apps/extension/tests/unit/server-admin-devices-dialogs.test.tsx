/**
 * The two dialogs of the Paired devices page, driven as a person drives
 * them. Each asks first who the device is for, with nothing picked, and
 * its name, and makes nothing until both are given. Generate token then
 * shows the token once with the steps that put it to use: on a device
 * for a person, one command for a service account or for nobody. Pair a
 * device then asks the server for a code that carries the user and the
 * name, shows three steps with one address, keeps the other addresses
 * and the link behind Advanced, and says how the pairing ended.
 */

import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { ownersOf } from '@openheaders/ui/workbench/components/server-admin/devices/device-owner';
import GenerateTokenDialog from '@openheaders/ui/workbench/components/server-admin/devices/GenerateTokenDialog';
import PairDeviceDialog from '@openheaders/ui/workbench/components/server-admin/devices/PairDeviceDialog';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';
import { fieldAt, openSelectAt, optionsOffered, pickOptionAt } from '../helpers/form-fields';
import '../helpers/resize-observer';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return { ...actual, hostBridge: { call: mockCall, subscribe: vi.fn(), broadcast: vi.fn(), presence: vi.fn() } };
});

const OWNERS = ownersOf([
  makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe' }),
  makeDirectoryUser({ userId: 'u-ci', displayName: 'CI deploy', kind: 'service', email: null }),
  makeDirectoryUser({ userId: 'u-gone', displayName: 'Mary Major', deactivatedAt: 900 }),
]);
const NO_DIRECTORY = ownersOf([]);

type PairStatus = 'pending' | 'confirmed' | 'expired' | 'consumed';

/** What the stand-in server says of the code it gave; `null` is a code it no longer holds. */
let pairStatus: PairStatus | null;
let startRefused: boolean;
let codes: number;

function calls(channel: string): unknown[] {
  return mockCall.mock.calls.filter(([called]) => called === channel).map(([, message]) => message);
}

beforeEach(() => {
  setCurrentHost('desktop');
  pairStatus = 'pending';
  startRefused = false;
  codes = 0;
  mockCall.mockReset();
  mockCall.mockImplementation((channel: string) => {
    switch (channel) {
      case 'oh.daemon.pairing.start':
        if (startRefused) return Promise.resolve({ ok: false, error: 'too many codes are waiting' });
        codes += 1;
        return Promise.resolve({
          ok: true,
          code: `12345${codes}`,
          expiresAt: Date.now() + 5 * 60_000,
          port: 8137,
          pairingUrls: [
            { host: '127.0.0.1', url: `http://127.0.0.1:8137/pair/12345${codes}` },
            { host: '192.168.1.20', iface: 'en0', url: `http://192.168.1.20:8137/pair/12345${codes}` },
          ],
        });
      case 'oh.daemon.pairing.list':
        return Promise.resolve({
          pairs:
            pairStatus === null
              ? []
              : [{ code: `12345${codes}`, createdAt: 1, expiresAt: Date.now() + 60_000, status: pairStatus }],
        });
      default:
        return Promise.resolve({ ok: true });
    }
  });
});

afterEach(() => {
  setCurrentHost('extension');
  cleanup();
  vi.restoreAllMocks();
});

describe('Generate token', () => {
  const onGenerate = vi.fn<(input: { label: string; userId?: string }) => Promise<string | null>>();
  const onClose = vi.fn();

  function renderDialog(owners = OWNERS): void {
    onGenerate.mockReset();
    onGenerate.mockResolvedValue('oh_secret_1');
    onClose.mockReset();
    render(
      <AntApp>
        <GenerateTokenDialog open owners={owners} onGenerate={onGenerate} onClose={onClose} />
      </AntApp>,
    );
  }

  it('opens with nobody picked and makes nothing until it is told who and under what name', async () => {
    renderDialog();
    expect(screen.queryByTestId('server-admin-generate-owner-says')).toBeNull();
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));

    expect(await screen.findByText('Pick who it is for.')).toBeTruthy();
    expect(screen.getByText('Give it a name.')).toBeTruthy();
    expect(onGenerate).not.toHaveBeenCalled();
  });

  it('offers the active people, the service accounts and nobody, and no user who was deactivated', async () => {
    renderDialog();
    await openSelectAt('server-admin-generate-owner', 'Nobody — the server itself');
    expect(optionsOffered()).toEqual(['Jane Doe', 'CI deploy', 'Nobody — the server itself']);
  });

  it('says under the pick what the device will be able to do', async () => {
    renderDialog();
    await pickOptionAt('server-admin-generate-owner', 'Jane Doe');
    expect((await screen.findByTestId('server-admin-generate-owner-says')).textContent).toBe(
      'It connects as Jane Doe and can do what Jane Doe can.',
    );
    await pickOptionAt('server-admin-generate-owner', 'Nobody — the server itself');
    await waitFor(() =>
      expect(screen.getByTestId('server-admin-generate-owner-says').textContent).toBe(
        'It connects as the server itself and can do everything an administrator can.',
      ),
    );
  });

  it('makes a person’s token under the name typed, trimmed, and shows it once with the steps for their device', async () => {
    setCurrentHost('web');
    renderDialog();
    await pickOptionAt('server-admin-generate-owner', 'Jane Doe');
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: "  Jane's laptop  " } });
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));

    expect((await screen.findByTestId('server-admin-made-secret')).textContent).toBe('oh_secret_1');
    expect(onGenerate).toHaveBeenCalledWith({ label: "Jane's laptop", userId: 'u-jane' });
    expect(screen.getByText('Copy this token now')).toBeTruthy();
    expect(screen.getByText("The token for Jane's laptop")).toBeTruthy();
    expect(screen.getByText('Settings › Backup and Sync › Sync')).toBeTruthy();
    expect(screen.getByTestId('server-admin-step-address').textContent).toBe(window.location.host);
    expect(screen.getByText('Have a pairing code or token?')).toBeTruthy();
    expect(screen.queryByTestId('server-admin-made-command')).toBeNull();
    expect(screen.queryByTestId('server-admin-generate-name')).toBeNull();
  });

  it('gives a service account’s token, and nobody’s, one command for a script in place of the steps for a device', async () => {
    setCurrentHost('web');
    renderDialog();
    await pickOptionAt('server-admin-generate-owner', 'CI deploy');
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: 'Nightly deploy' } });
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));

    expect((await screen.findByTestId('server-admin-made-command')).textContent).toBe(
      `oh connect --daemon ${window.location.origin} --token oh_secret_1`,
    );
    expect(onGenerate).toHaveBeenCalledWith({ label: 'Nightly deploy', userId: 'u-ci' });
    expect(screen.getByText('Or keep the token in OH_TOKEN where the script runs.')).toBeTruthy();
    expect(screen.queryByTestId('server-admin-step-address')).toBeNull();
    cleanup();

    renderDialog();
    await pickOptionAt('server-admin-generate-owner', 'Nobody — the server itself');
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: 'Lab bench' } });
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));
    expect(await screen.findByTestId('server-admin-made-command')).toBeTruthy();
    expect(onGenerate).toHaveBeenCalledWith({ label: 'Lab bench', userId: undefined });
  });

  it('closes a shown token by its own button alone: it is not shown again', async () => {
    renderDialog();
    await pickOptionAt('server-admin-generate-owner', 'Jane Doe');
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: "Jane's laptop" } });
    expect(document.querySelector('.ant-modal-close')).not.toBeNull();
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));
    await screen.findByTestId('server-admin-made-secret');

    expect(document.querySelector('.ant-modal-close')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('server-admin-generate-saved'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays, with what was typed, on a token the server refused', async () => {
    renderDialog();
    onGenerate.mockResolvedValue(null);
    await pickOptionAt('server-admin-generate-owner', 'Jane Doe');
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: "Jane's laptop" } });
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));

    await waitFor(() => expect(onGenerate).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('server-admin-made-secret')).toBeNull();
    expect(fieldAt('server-admin-generate-name').value).toBe("Jane's laptop");
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks only the name on a server with no directory, and binds the token to no user', async () => {
    renderDialog(NO_DIRECTORY);
    expect(screen.queryByTestId('server-admin-generate-owner')).toBeNull();
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: 'Office iMac' } });
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));

    await screen.findByTestId('server-admin-made-secret');
    expect(onGenerate).toHaveBeenCalledWith({ label: 'Office iMac', userId: undefined });
    expect(screen.getByText("type this server's address.", { exact: false })).toBeTruthy();
  });
});

describe('Pair a device', () => {
  const onClose = vi.fn();

  function renderDialog(owners = OWNERS): void {
    onClose.mockReset();
    render(
      <AntApp>
        <PairDeviceDialog open owners={owners} onClose={onClose} />
      </AntApp>,
    );
  }

  async function startFor(owner: string, name: string): Promise<void> {
    await pickOptionAt('server-admin-pair-owner', owner);
    fireEvent.change(fieldAt('server-admin-pair-name'), { target: { value: name } });
    fireEvent.click(screen.getByTestId('server-admin-pair-start'));
    await screen.findByTestId('server-admin-pair-code');
  }

  it('asks the server for no code until it is told who the device is for and its name', async () => {
    renderDialog();
    fireEvent.click(screen.getByTestId('server-admin-pair-start'));

    expect(await screen.findByText('Pick who it is for.')).toBeTruthy();
    expect(screen.getByText('Give it a name.')).toBeTruthy();
    expect(calls('oh.daemon.pairing.start')).toEqual([]);
  });

  it('asks for a code that carries the user picked and the name typed, trimmed', async () => {
    renderDialog();
    await startFor('Jane Doe', "  Jane's laptop  ");
    expect(calls('oh.daemon.pairing.start')).toEqual([{ deviceLabel: "Jane's laptop", userId: 'u-jane' }]);
  });

  it('asks for a code bound to no user for nobody, having said what that lets the device do', async () => {
    renderDialog();
    await pickOptionAt('server-admin-pair-owner', 'Nobody — the server itself');
    expect((await screen.findByTestId('server-admin-pair-owner-says')).textContent).toBe(
      'It connects as the server itself and can do everything an administrator can.',
    );
    fireEvent.change(fieldAt('server-admin-pair-name'), { target: { value: 'Lab bench' } });
    fireEvent.click(screen.getByTestId('server-admin-pair-start'));
    await screen.findByTestId('server-admin-pair-code');
    expect(calls('oh.daemon.pairing.start')).toEqual([{ deviceLabel: 'Lab bench', userId: undefined }]);
  });

  it('shows three steps for the device by its name: where to go, one address, and the code in two halves', async () => {
    renderDialog();
    await startFor('Jane Doe', "Jane's laptop");

    expect(screen.getByText("On Jane's laptop")).toBeTruthy();
    expect(screen.getByTestId('server-admin-pair-steps').querySelectorAll('ol > li')).toHaveLength(3);
    expect(screen.getByText('Settings › Backup and Sync › Sync')).toBeTruthy();
    expect(screen.getByTestId('server-admin-step-address').textContent).toBe('192.168.1.20:8137');
    expect(screen.getByText('Have a pairing code or token?')).toBeTruthy();
    expect(screen.getByTestId('server-admin-pair-code').textContent).toBe('123 451');
    expect(screen.getByText('Waiting for the device to take the code…')).toBeTruthy();
  });

  it('shows the address in the bar on a served tab', async () => {
    setCurrentHost('web');
    renderDialog();
    await startFor('Jane Doe', "Jane's laptop");
    expect(screen.getByTestId('server-admin-step-address').textContent).toBe(window.location.host);
  });

  it('keeps the other addresses and the link for a device with no box for a code closed until Advanced is pressed', async () => {
    renderDialog();
    await startFor('Jane Doe', "Jane's laptop");
    expect(screen.queryByText('Other addresses of this server')).toBeNull();
    expect(screen.queryByTestId('server-admin-pair-link')).toBeNull();
    expect(screen.queryByText('127.0.0.1:8137')).toBeNull();

    fireEvent.click(screen.getByTestId('server-admin-pair-advanced'));
    expect(screen.getByText('Other addresses of this server')).toBeTruthy();
    expect(screen.getByText('127.0.0.1:8137')).toBeTruthy();
    expect(screen.getByTestId('server-admin-pair-link').textContent).toBe('http://192.168.1.20:8137/pair/123451');
    expect(screen.getByTestId('server-admin-pair-advanced').getAttribute('aria-expanded')).toBe('true');
  });

  it('says the device is paired, by its name, once the device took the code', async () => {
    renderDialog();
    await startFor('Jane Doe', "Jane's laptop");
    pairStatus = 'consumed';

    expect(await screen.findByText("Jane's laptop is paired", {}, { timeout: 3_000 })).toBeTruthy();
    expect(screen.queryByTestId('server-admin-pair-code')).toBeNull();
    fireEvent.click(screen.getByTestId('server-admin-pair-done'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(calls('oh.daemon.pairing.cancel')).toEqual([]);
  });

  it('says the code ran out, of one the server no longer holds too, and gets a new one for the same device', async () => {
    renderDialog();
    await startFor('Jane Doe', "Jane's laptop");
    pairStatus = null;

    expect(await screen.findByText('The code ran out', {}, { timeout: 3_000 })).toBeTruthy();
    pairStatus = 'pending';
    fireEvent.click(screen.getByTestId('server-admin-pair-again'));
    await waitFor(() => expect(screen.getByTestId('server-admin-pair-code').textContent).toBe('123 452'));
    expect(calls('oh.daemon.pairing.start')).toEqual([
      { deviceLabel: "Jane's laptop", userId: 'u-jane' },
      { deviceLabel: "Jane's laptop", userId: 'u-jane' },
    ]);
  });

  it('gives a waiting code back to the server when it is cancelled', async () => {
    renderDialog();
    await startFor('Jane Doe', "Jane's laptop");
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(calls('oh.daemon.pairing.cancel')).toEqual([{ code: '123451' }]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not lose a waiting code to Escape', async () => {
    renderDialog();
    await startFor('Jane Doe', "Jane's laptop");
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('server-admin-pair-code')).toBeTruthy();
  });

  it('says why the server gave no code, and tries again for the same device', async () => {
    startRefused = true;
    renderDialog();
    await pickOptionAt('server-admin-pair-owner', 'Jane Doe');
    fireEvent.change(fieldAt('server-admin-pair-name'), { target: { value: "Jane's laptop" } });
    fireEvent.click(screen.getByTestId('server-admin-pair-start'));

    expect(await screen.findByText('too many codes are waiting')).toBeTruthy();
    startRefused = false;
    fireEvent.click(screen.getByTestId('server-admin-pair-again'));
    expect(await screen.findByTestId('server-admin-pair-code')).toBeTruthy();
  });

  it('asks only the name on a server with no directory, and the code binds to no user', async () => {
    renderDialog(NO_DIRECTORY);
    expect(screen.queryByTestId('server-admin-pair-owner')).toBeNull();
    fireEvent.change(fieldAt('server-admin-pair-name'), { target: { value: 'Office iMac' } });
    fireEvent.click(screen.getByTestId('server-admin-pair-start'));

    await screen.findByTestId('server-admin-pair-code');
    expect(calls('oh.daemon.pairing.start')).toEqual([{ deviceLabel: 'Office iMac', userId: undefined }]);
  });
});
