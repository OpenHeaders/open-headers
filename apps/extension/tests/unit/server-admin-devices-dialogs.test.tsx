/**
 * The two dialogs of the Paired devices page, driven as a person drives
 * them. Each asks first what is being connected, then who the device is
 * for — from a list that says each person's email, workspace and role,
 * with nothing picked — and its name, and makes nothing until all three
 * are given. Generate token then shows the token once in a box of its
 * own with what puts it to use: three cards for an app on a device, one
 * command for a command line. Pair a device then asks the server for a
 * code that carries the user and the name, shows three cards with one
 * address and the code, keeps the other addresses and the link behind
 * Advanced, and ends on the line the list now holds for the device.
 */

import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { type DeviceEntry, entriesOf } from '@openheaders/ui/workbench/components/server-admin/devices/device-entry';
import { NOBODY, ownersOf } from '@openheaders/ui/workbench/components/server-admin/devices/device-owner';
import GenerateTokenDialog from '@openheaders/ui/workbench/components/server-admin/devices/GenerateTokenDialog';
import PairDeviceDialog from '@openheaders/ui/workbench/components/server-admin/devices/PairDeviceDialog';
import type { ServerWorkspace } from '@openheaders/ui/workbench/components/server-admin/use-server-directory';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';
import { fieldAt } from '../helpers/form-fields';
import { kindsOffered, ownersOffered, pickKind, pickOwner } from '../helpers/new-device-form';
import { makeTokenRow } from '../helpers/token-row';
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

const workspaceOf = (id: string): ServerWorkspace => ({ id, name: id === 'ws-main' ? 'Workspace' : id });
const OWNERS = ownersOf(
  [
    makeDirectoryUser({
      userId: 'u-jane',
      displayName: 'Jane Doe',
      email: 'jane.doe@openheaders.io',
      grants: [
        { workspaceId: 'ws-main', role: 'editor' },
        { workspaceId: 'ws-lab', role: 'viewer' },
      ],
    }),
    makeDirectoryUser({
      userId: 'u-richard',
      displayName: 'Richard Roe',
      email: 'richard.roe@openheaders.io',
      grants: [{ workspaceId: 'ws-main', role: 'viewer' }],
    }),
    makeDirectoryUser({ userId: 'u-ci', displayName: 'CI deploy', kind: 'service', email: null }),
    makeDirectoryUser({ userId: 'u-gone', displayName: 'Mary Major', deactivatedAt: 900 }),
  ],
  workspaceOf,
);
const NO_DIRECTORY = ownersOf([], workspaceOf);

type PairStatus = 'pending' | 'confirmed' | 'expired' | 'consumed';

/** What the stand-in server says of the code it gave; `null` is a code it no longer holds. */
let pairStatus: PairStatus | null;
/** The token the stand-in server says a taken code made; none from a server that does not say it. */
let pairedTokenId: string | undefined;
let startRefused: boolean;
let codes: number;
const copied = vi.fn<(text: string) => Promise<void>>();

function calls(channel: string): unknown[] {
  return mockCall.mock.calls.filter(([called]) => called === channel).map(([, message]) => message);
}

beforeEach(() => {
  setCurrentHost('desktop');
  pairStatus = 'pending';
  pairedTokenId = 'tok-paired';
  startRefused = false;
  codes = 0;
  copied.mockReset();
  copied.mockResolvedValue();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: copied }, configurable: true });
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
              : [
                  {
                    code: `12345${codes}`,
                    createdAt: 1,
                    expiresAt: Date.now() + 60_000,
                    status: pairStatus,
                    ...(pairStatus === 'consumed' && pairedTokenId !== undefined ? { tokenId: pairedTokenId } : {}),
                  },
                ],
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
  const ID = 'server-admin-generate';
  const onGenerate = vi.fn<(input: { label: string; userId?: string }) => Promise<string | null>>();
  const onClose = vi.fn();

  function renderDialog(owners = OWNERS): void {
    onGenerate.mockReset();
    onGenerate.mockResolvedValue('oh_secret_token_0123456789');
    onClose.mockReset();
    render(
      <AntApp>
        <GenerateTokenDialog open owners={owners} onGenerate={onGenerate} onClose={onClose} />
      </AntApp>,
    );
  }

  function make(kind: 'extension' | 'desktop' | 'cli', owner: string, name: string): void {
    pickKind(ID, kind);
    pickOwner(ID, owner);
    fireEvent.change(fieldAt(`${ID}-name`), { target: { value: name } });
    fireEvent.click(screen.getByTestId(`${ID}-submit`));
  }

  it('opens with nothing picked and makes nothing until it is told what, who and under what name', async () => {
    renderDialog();
    expect(screen.queryByTestId(`${ID}-owner-says`)).toBeNull();
    expect(screen.queryByTestId(`${ID}-owner-picked`)).toBeNull();
    fireEvent.click(screen.getByTestId(`${ID}-submit`));

    expect(await screen.findByText('Pick what you are connecting.')).toBeTruthy();
    expect(screen.getByText('Pick who it is for.')).toBeTruthy();
    expect(screen.getByText('Give it a name.')).toBeTruthy();
    expect(onGenerate).not.toHaveBeenCalled();
  });

  it('asks what is being connected first, of three kinds, and the rest waits for it', async () => {
    renderDialog();
    expect(kindsOffered(ID)).toEqual(['desktop', 'extension', 'cli']);
    const rest = screen.getByTestId(`${ID}-rest`);
    expect(rest.getAttribute('data-waits')).toBe('true');
    expect(rest.hasAttribute('inert')).toBe(true);

    pickKind(ID, 'desktop');
    await waitFor(() => expect(rest.getAttribute('data-waits')).toBe('false'));
    expect(rest.hasAttribute('inert')).toBe(false);
    expect(screen.getByTestId(`${ID}-kind-desktop`).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId(`${ID}-kind-cli`).getAttribute('aria-checked')).toBe('false');
  });

  it('shows a name’s example by what is being connected', async () => {
    renderDialog();
    expect(fieldAt(`${ID}-name`).placeholder).toBe("e.g. Jane's laptop");
    pickKind(ID, 'cli');
    await waitFor(() => expect(fieldAt(`${ID}-name`).placeholder).toBe('e.g. CI deploy'));
  });

  it('lists the active people, the service accounts and nobody, and no user who was deactivated', () => {
    renderDialog();
    expect(ownersOffered(ID)).toEqual(['u-jane', 'u-richard', 'u-ci', NOBODY]);
  });

  it('says on each line the email and the first workspace and role, with how many more there are', () => {
    renderDialog();
    const jane = within(screen.getByTestId(`${ID}-owner-option-u-jane`));
    expect(jane.getByText('Jane Doe')).toBeTruthy();
    expect(jane.getByText('jane.doe@openheaders.io')).toBeTruthy();
    expect(jane.getByText('Workspace · Editor')).toBeTruthy();
    expect(jane.getByText('+1')).toBeTruthy();
    const richard = within(screen.getByTestId(`${ID}-owner-option-u-richard`));
    expect(richard.getByText('Workspace · Viewer')).toBeTruthy();
    expect(richard.queryByText('+1')).toBeNull();
    const service = within(screen.getByTestId(`${ID}-owner-option-u-ci`));
    expect(service.getByText('Signs in with a token')).toBeTruthy();
    expect(
      within(screen.getByTestId(`${ID}-owner-option-${NOBODY}`)).getByText(/everything an administrator can/),
    ).toBeTruthy();
  });

  it('narrows the list by a name or an email typed, and says when nobody matches', () => {
    renderDialog();
    fireEvent.change(fieldAt(`${ID}-owner-search`), { target: { value: 'ROE' } });
    expect(ownersOffered(ID)).toEqual(['u-richard']);
    fireEvent.change(fieldAt(`${ID}-owner-search`), { target: { value: 'jane.doe@' } });
    expect(ownersOffered(ID)).toEqual(['u-jane']);
    fireEvent.change(fieldAt(`${ID}-owner-search`), { target: { value: 'nobody here' } });
    expect(ownersOffered(ID)).toEqual([]);
    expect(screen.getByTestId(`${ID}-owner-none`).textContent).toBe('Nobody matches.');
  });

  it('folds the list to the line picked, says what the device will be able to do, and opens it again on Change', async () => {
    renderDialog();
    pickKind(ID, 'desktop');
    pickOwner(ID, 'u-jane');

    const picked = await screen.findByTestId(`${ID}-owner-picked`);
    expect(within(picked).getByText('Jane Doe')).toBeTruthy();
    expect(within(picked).getByText('Workspace · Editor')).toBeTruthy();
    expect(ownersOffered(ID)).toEqual([]);
    expect((await screen.findByTestId(`${ID}-owner-says`)).textContent).toBe(
      'It connects as Jane Doe and can do what Jane Doe can.',
    );

    fireEvent.click(screen.getByTestId(`${ID}-owner-change`));
    expect(ownersOffered(ID)).toEqual(['u-jane', 'u-richard', 'u-ci', NOBODY]);
    expect(screen.getByTestId(`${ID}-owner-option-u-jane`).getAttribute('aria-checked')).toBe('true');
    pickOwner(ID, NOBODY);
    await waitFor(() =>
      expect(screen.getByTestId(`${ID}-owner-says`).textContent).toBe(
        'It connects as the server itself and can do everything an administrator can.',
      ),
    );
  });

  it('picks a line by the keyboard too', async () => {
    renderDialog();
    pickKind(ID, 'desktop');
    fireEvent.keyDown(screen.getByTestId(`${ID}-owner-option-u-richard`), { key: 'Enter' });
    expect(within(await screen.findByTestId(`${ID}-owner-picked`)).getByText('Richard Roe')).toBeTruthy();
  });

  it('makes an app’s token under the name typed, trimmed, and shows it once over three cards for the device', async () => {
    setCurrentHost('web');
    renderDialog();
    make('desktop', 'u-jane', "  Jane's laptop  ");

    expect((await screen.findByTestId('server-admin-made-secret')).textContent).toBe('oh_secret_token_0123456789');
    expect(onGenerate).toHaveBeenCalledWith({ label: "Jane's laptop", userId: 'u-jane' });
    expect(screen.getByText('Copy this token now')).toBeTruthy();
    const summary = within(screen.getByTestId('server-admin-new-device'));
    expect(summary.getByText("Jane's laptop")).toBeTruthy();
    expect(summary.getByText('Desktop app · for Jane Doe')).toBeTruthy();
    expect(summary.getByText('Workspace · Editor')).toBeTruthy();
    expect(screen.getByText('shown once')).toBeTruthy();

    expect(screen.getByTestId('server-admin-made-steps').querySelectorAll('ol > li')).toHaveLength(3);
    expect(within(screen.getByTestId('server-admin-card-open')).getByText('Open Sync')).toBeTruthy();
    expect(within(screen.getByTestId('server-admin-card-open')).getByText('Backup and Sync › Sync')).toBeTruthy();
    expect(screen.getByTestId('server-admin-step-address').textContent).toBe(window.location.host);
    const paste = within(screen.getByTestId('server-admin-card-paste'));
    expect(paste.getByText('Paste the token')).toBeTruthy();
    expect(paste.getByText('Have a pairing code or token?')).toBeTruthy();
    expect(paste.getByText('oh_secre…56789')).toBeTruthy();
    expect(screen.queryByTestId('server-admin-made-command')).toBeNull();
    expect(screen.queryByTestId(`${ID}-name`)).toBeNull();
  });

  it('puts the whole token on the clipboard from its own button', async () => {
    renderDialog();
    make('extension', 'u-jane', "Jane's browser");
    fireEvent.click(await screen.findByTestId('server-admin-made-copy'));
    expect(copied).toHaveBeenCalledWith('oh_secret_token_0123456789');
  });

  it('gives a command line’s token one command in place of the cards, whoever it is for', async () => {
    setCurrentHost('web');
    renderDialog();
    make('cli', 'u-ci', 'Nightly deploy');

    expect((await screen.findByTestId('server-admin-made-command')).textContent).toBe(
      `oh connect --daemon ${window.location.origin} --token oh_secret_token_0123456789`,
    );
    expect(onGenerate).toHaveBeenCalledWith({ label: 'Nightly deploy', userId: 'u-ci' });
    expect(screen.getByText('Command line or script · for CI deploy')).toBeTruthy();
    expect(screen.getByText('Or keep the token in OH_TOKEN where the script runs.')).toBeTruthy();
    expect(screen.queryByTestId('server-admin-step-address')).toBeNull();
    cleanup();

    renderDialog();
    make('cli', 'u-jane', "Jane's terminal");
    expect(await screen.findByTestId('server-admin-made-command')).toBeTruthy();
    expect(onGenerate).toHaveBeenCalledWith({ label: "Jane's terminal", userId: 'u-jane' });
  });

  it('gives an app’s token its cards for a service account and for nobody too: the kind decides, not who it is for', async () => {
    renderDialog();
    make('desktop', 'u-ci', 'Build box');
    await screen.findByTestId('server-admin-card-paste');
    expect(screen.queryByTestId('server-admin-made-command')).toBeNull();
    cleanup();

    renderDialog();
    make('extension', NOBODY, 'Lab bench');
    await screen.findByTestId('server-admin-card-paste');
    expect(onGenerate).toHaveBeenCalledWith({ label: 'Lab bench', userId: undefined });
    expect(screen.getByText('Browser extension · for the server itself')).toBeTruthy();
  });

  it('closes a shown token by its own button alone: it is not shown again', async () => {
    renderDialog();
    expect(document.querySelector('.ant-modal-close')).not.toBeNull();
    make('desktop', 'u-jane', "Jane's laptop");
    await screen.findByTestId('server-admin-made-secret');

    expect(document.querySelector('.ant-modal-close')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId(`${ID}-saved`));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays, with what was picked and typed, on a token the server refused', async () => {
    renderDialog();
    onGenerate.mockResolvedValue(null);
    make('desktop', 'u-jane', "Jane's laptop");

    await waitFor(() => expect(onGenerate).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('server-admin-made-secret')).toBeNull();
    expect(fieldAt(`${ID}-name`).value).toBe("Jane's laptop");
    expect(screen.getByTestId(`${ID}-kind-desktop`).getAttribute('aria-checked')).toBe('true');
    expect(within(screen.getByTestId(`${ID}-owner-picked`)).getByText('Jane Doe')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks only the kind and the name on a server with no directory, and binds the token to no user', async () => {
    renderDialog(NO_DIRECTORY);
    expect(screen.queryByTestId(`${ID}-owner`)).toBeNull();
    pickKind(ID, 'desktop');
    fireEvent.change(fieldAt(`${ID}-name`), { target: { value: 'Office iMac' } });
    fireEvent.click(screen.getByTestId(`${ID}-submit`));

    await screen.findByTestId('server-admin-made-secret');
    expect(onGenerate).toHaveBeenCalledWith({ label: 'Office iMac', userId: undefined });
    expect(within(screen.getByTestId('server-admin-new-device')).getByText('Desktop app')).toBeTruthy();
    expect(within(screen.getByTestId('server-admin-card-address')).getByText("This server's address")).toBeTruthy();
  });
});

describe('Pair a device', () => {
  const ID = 'server-admin-pair';
  const onClose = vi.fn();
  const onPaired = vi.fn();

  function listed(): DeviceEntry[] {
    const now = Date.now();
    return entriesOf(
      [
        makeTokenRow({
          id: 'tok-paired',
          label: "Jane's laptop",
          userId: 'u-jane',
          createdAt: now,
          lastUsedAt: now,
          client: { kind: 'extension', browser: 'chrome', platform: 'macos', saidAt: now },
        }),
      ],
      new Set(['tok-paired']),
      new Map([['u-jane', makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe' })]]),
      now,
    );
  }

  function renderDialog(owners = OWNERS, entries: readonly DeviceEntry[] | null = listed()): void {
    onClose.mockReset();
    onPaired.mockReset();
    render(
      <AntApp>
        <PairDeviceDialog open owners={owners} entries={entries} onPaired={onPaired} onClose={onClose} />
      </AntApp>,
    );
  }

  function fill(owner: string, name: string, kind: 'extension' | 'desktop' = 'extension'): void {
    pickKind(ID, kind);
    pickOwner(ID, owner);
    fireEvent.change(fieldAt(`${ID}-name`), { target: { value: name } });
    fireEvent.click(screen.getByTestId(`${ID}-start`));
  }

  async function startFor(owner: string, name: string, kind: 'extension' | 'desktop' = 'extension'): Promise<void> {
    fill(owner, name, kind);
    await screen.findByTestId(`${ID}-code`);
  }

  it('asks the server for no code until it is told what the device is, who it is for and its name', async () => {
    renderDialog();
    fireEvent.click(screen.getByTestId(`${ID}-start`));

    expect(await screen.findByText('Pick what you are connecting.')).toBeTruthy();
    expect(screen.getByText('Pick who it is for.')).toBeTruthy();
    expect(screen.getByText('Give it a name.')).toBeTruthy();
    expect(calls('oh.daemon.pairing.start')).toEqual([]);
  });

  it('offers the two kinds that take a code, and no command line', () => {
    renderDialog();
    expect(kindsOffered(ID)).toEqual(['extension', 'desktop']);
  });

  it('asks for a code that carries the user picked and the name typed, trimmed', async () => {
    renderDialog();
    await startFor('u-jane', "  Jane's laptop  ");
    expect(calls('oh.daemon.pairing.start')).toEqual([{ deviceLabel: "Jane's laptop", userId: 'u-jane' }]);
  });

  it('asks for a code bound to no user for nobody, having said what that lets the device do', async () => {
    renderDialog();
    pickKind(ID, 'desktop');
    pickOwner(ID, NOBODY);
    expect((await screen.findByTestId(`${ID}-owner-says`)).textContent).toBe(
      'It connects as the server itself and can do everything an administrator can.',
    );
    fireEvent.change(fieldAt(`${ID}-name`), { target: { value: 'Lab bench' } });
    fireEvent.click(screen.getByTestId(`${ID}-start`));
    await screen.findByTestId(`${ID}-code`);
    expect(calls('oh.daemon.pairing.start')).toEqual([{ deviceLabel: 'Lab bench', userId: undefined }]);
    expect(screen.getByText('Desktop app · for the server itself')).toBeTruthy();
  });

  it('shows what is being paired over three cards: where to go, one address, and the code in two halves', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");

    const summary = within(screen.getByTestId('server-admin-new-device'));
    expect(summary.getByText("Jane's laptop")).toBeTruthy();
    expect(summary.getByText('Browser extension · for Jane Doe')).toBeTruthy();
    expect(screen.getByTestId(`${ID}-steps`).querySelectorAll('ol > li')).toHaveLength(3);
    const open = within(screen.getByTestId('server-admin-card-open'));
    expect(open.getByText('Open Sync')).toBeTruthy();
    expect(open.getByText('Settings')).toBeTruthy();
    expect(open.getByText('Backup and Sync › Sync')).toBeTruthy();
    expect(within(screen.getByTestId('server-admin-card-address')).getByText('Type the address')).toBeTruthy();
    expect(screen.getByTestId('server-admin-step-address').textContent).toBe('192.168.1.20:8137');
    const code = within(screen.getByTestId('server-admin-card-code'));
    expect(code.getByText('Type the code')).toBeTruthy();
    expect(code.getByText('Have a pairing code or token?')).toBeTruthy();
    expect(screen.getByTestId(`${ID}-code`).textContent).toBe('123 451');
    expect(screen.getByText('Waiting for the device to take the code…')).toBeTruthy();
    expect(screen.getByText(/^expires in [45]:\d\d$/)).toBeTruthy();
  });

  it('copies the code’s six digits, and the address, each from the button in its own card', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    fireEvent.click(screen.getByTestId(`${ID}-code-copy`));
    expect(copied).toHaveBeenLastCalledWith('123451');
    fireEvent.click(within(screen.getByTestId('server-admin-card-address')).getByRole('button', { name: 'Copy' }));
    expect(copied).toHaveBeenLastCalledWith('192.168.1.20:8137');
  });

  it('draws the time the code has left as a bar that starts whole', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    const left = Number.parseFloat(screen.getByTestId(`${ID}-time-left`).style.width);
    expect(left).toBeGreaterThan(99);
    expect(left).toBeLessThanOrEqual(100);
  });

  it('shows the address in the bar on a served tab', async () => {
    setCurrentHost('web');
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    expect(screen.getByTestId('server-admin-step-address').textContent).toBe(window.location.host);
  });

  it('keeps the other addresses and the link for a device with no box for a code closed until Advanced is pressed', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    expect(screen.queryByText('Other addresses of this server')).toBeNull();
    expect(screen.queryByTestId(`${ID}-link`)).toBeNull();
    expect(screen.queryByText('127.0.0.1:8137')).toBeNull();

    fireEvent.click(screen.getByTestId(`${ID}-advanced`));
    expect(screen.getByText('Other addresses of this server')).toBeTruthy();
    expect(screen.getByText('127.0.0.1:8137')).toBeTruthy();
    expect(screen.getByTestId(`${ID}-link`).textContent).toBe('http://192.168.1.20:8137/pair/123451');
    expect(screen.getByTestId(`${ID}-advanced`).getAttribute('aria-expanded')).toBe('true');
  });

  it('ends on the line the list now holds for the device, under the list’s own headings', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    expect(onPaired).not.toHaveBeenCalled();
    pairStatus = 'consumed';

    expect(await screen.findByText("Jane's laptop is paired", {}, { timeout: 3_000 })).toBeTruthy();
    expect(screen.queryByTestId(`${ID}-code`)).toBeNull();
    expect(onPaired).toHaveBeenCalledTimes(1);
    const row = within(screen.getByTestId('server-admin-new-row'));
    expect(row.getByText('Device')).toBeTruthy();
    expect(row.getByText('User')).toBeTruthy();
    expect(row.getByText('Status')).toBeTruthy();
    expect(row.getByText("Jane's laptop")).toBeTruthy();
    expect(row.getByText('Browser extension')).toBeTruthy();
    expect(row.getByText('Chrome on macOS')).toBeTruthy();
    expect(row.getByText('Jane Doe')).toBeTruthy();
    expect(row.getByText('Connected')).toBeTruthy();

    fireEvent.click(screen.getByTestId(`${ID}-done`));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(calls('oh.daemon.pairing.cancel')).toEqual([]);
  });

  it('says the device is paired with no line under it while the list does not hold one, or the server names no token', async () => {
    renderDialog(OWNERS, []);
    await startFor('u-jane', "Jane's laptop");
    pairStatus = 'consumed';
    expect(await screen.findByText("Jane's laptop is paired", {}, { timeout: 3_000 })).toBeTruthy();
    expect(screen.queryByTestId('server-admin-new-row')).toBeNull();
    cleanup();

    pairStatus = 'pending';
    pairedTokenId = undefined;
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    pairStatus = 'consumed';
    expect(await screen.findByText("Jane's laptop is paired", {}, { timeout: 3_000 })).toBeTruthy();
    expect(screen.queryByTestId('server-admin-new-row')).toBeNull();
  });

  it('says the code ran out, of one the server no longer holds too, and gets a new one for the same device', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    pairStatus = null;

    expect(await screen.findByText('The code ran out', {}, { timeout: 3_000 })).toBeTruthy();
    expect(onPaired).not.toHaveBeenCalled();
    pairStatus = 'pending';
    fireEvent.click(screen.getByTestId(`${ID}-again`));
    await waitFor(() => expect(screen.getByTestId(`${ID}-code`).textContent).toBe('123 452'));
    expect(calls('oh.daemon.pairing.start')).toEqual([
      { deviceLabel: "Jane's laptop", userId: 'u-jane' },
      { deviceLabel: "Jane's laptop", userId: 'u-jane' },
    ]);
  });

  it('gives a waiting code back to the server when it is cancelled', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(calls('oh.daemon.pairing.cancel')).toEqual([{ code: '123451' }]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not lose a waiting code to Escape', async () => {
    renderDialog();
    await startFor('u-jane', "Jane's laptop");
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId(`${ID}-code`)).toBeTruthy();
  });

  it('says why the server gave no code, and tries again for the same device', async () => {
    startRefused = true;
    renderDialog();
    fill('u-jane', "Jane's laptop");

    expect(await screen.findByText('too many codes are waiting')).toBeTruthy();
    startRefused = false;
    fireEvent.click(screen.getByTestId(`${ID}-again`));
    expect(await screen.findByTestId(`${ID}-code`)).toBeTruthy();
  });

  it('asks only the kind and the name on a server with no directory, and the code binds to no user', async () => {
    renderDialog(NO_DIRECTORY);
    expect(screen.queryByTestId(`${ID}-owner`)).toBeNull();
    pickKind(ID, 'extension');
    fireEvent.change(fieldAt(`${ID}-name`), { target: { value: 'Office iMac' } });
    fireEvent.click(screen.getByTestId(`${ID}-start`));

    await screen.findByTestId(`${ID}-code`);
    expect(calls('oh.daemon.pairing.start')).toEqual([{ deviceLabel: 'Office iMac', userId: undefined }]);
  });
});
