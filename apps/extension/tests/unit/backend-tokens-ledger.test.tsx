/**
 * The token ledger as the Settings row and Administration mount it: the
 * devices newest first with who each is bound to and which is connected
 * now, the sign-in sessions under the heading its caller hands in, and
 * the three writes — a generated token's secret is shown once, a
 * rotation makes the new token before it revokes the old, a revoke is
 * asked first. A refused write says why and shows no secret.
 */

import { BackendTokensLedger } from '@openheaders/ui/workbench/settings/components/backend-tokens-section';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../helpers/resize-observer';

// Ant's responsive observer probes matchMedia, which jsdom lacks.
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

vi.mock('@openheaders/ui/workbench/settings/components/pair-device-modal', () => ({ default: () => null }));

interface LedgerRow {
  id: string;
  label?: string;
  userId?: string;
  kind?: 'session' | 'apiToken' | 'nmSession';
  expiresAt?: number;
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
}

const DAY = 86_400_000;

let ledger: LedgerRow[];
let connected: string[];
/** Channels the stand-in server refuses, for a case that needs one. */
let refusals: Set<string>;

function standingLedger(): LedgerRow[] {
  const now = Date.now();
  return [
    {
      id: 'tok-laptop',
      label: "Jane's MacBook",
      userId: 'u-jane',
      kind: 'apiToken',
      createdAt: 300,
      lastUsedAt: 350,
      revokedAt: null,
    },
    { id: 'tok-plain', createdAt: 200, lastUsedAt: null, revokedAt: null },
    { id: 'tok-old', label: 'Old laptop', kind: 'apiToken', createdAt: 100, lastUsedAt: 120, revokedAt: 150 },
    {
      id: 'ses-jane',
      label: 'password:jane.doe@openheaders.io',
      userId: 'u-jane',
      kind: 'session',
      expiresAt: now + 30 * DAY,
      createdAt: 500,
      lastUsedAt: 510,
      revokedAt: null,
    },
    {
      id: 'ses-richard',
      label: 'password:richard.roe@openheaders.io',
      userId: 'u-richard',
      kind: 'session',
      expiresAt: now - DAY,
      createdAt: 400,
      lastUsedAt: 410,
      revokedAt: null,
    },
  ];
}

function calls(channel: string): unknown[] {
  return mockCall.mock.calls.filter(([called]) => called === channel).map(([, message]) => message);
}

function deviceIds(): Array<string | null> {
  return screen.getAllByTestId(/^backend-token-row-/).map((row) => row.getAttribute('data-testid'));
}

function renderLedger(): void {
  // A write's toast rides antd's App context, which the ledger expects its host to provide.
  render(
    <AntApp>
      <BackendTokensLedger sessionsHeading={<h4>Sessions heading</h4>} />
    </AntApp>,
  );
}

/** The confirm a press opened, found by its question. */
async function confirmBox(question: string): Promise<HTMLElement> {
  const asked = await screen.findByText(question);
  const box = asked.closest('.ant-popconfirm');
  if (!(box instanceof HTMLElement)) throw new Error(`no confirm asks "${question}"`);
  return box;
}

beforeEach(() => {
  ledger = standingLedger();
  connected = ['tok-laptop'];
  refusals = new Set();
  let minted = 0;
  mockCall.mockReset();
  mockCall.mockImplementation((channel: string, message: { label?: string; userId?: string; tokenId?: string }) => {
    if (refusals.has(channel)) return Promise.resolve({ ok: false, error: 'refused by the server' });
    switch (channel) {
      case 'oh.daemon.tokens.list':
        return Promise.resolve({ tokens: ledger });
      case 'oh.daemon.tokens.connected':
        return Promise.resolve({ tokenIds: connected });
      case 'oh.daemon.users.list':
        return Promise.resolve({
          users: [
            { userId: 'u-jane', displayName: 'Jane Doe', deactivatedAt: null },
            { userId: 'u-richard', displayName: 'Richard Roe', deactivatedAt: null },
            { userId: 'u-gone', displayName: 'Mary Major', deactivatedAt: 900 },
          ],
        });
      case 'oh.daemon.tokens.mint': {
        const tokenId = `tok-new-${++minted}`;
        ledger = [
          ...ledger,
          {
            id: tokenId,
            label: message.label,
            userId: message.userId,
            kind: 'apiToken',
            createdAt: 1_000 + minted,
            lastUsedAt: null,
            revokedAt: null,
          },
        ];
        return Promise.resolve({ ok: true, tokenId, secret: `oh_secret_${minted}` });
      }
      case 'oh.daemon.tokens.revoke':
        ledger = ledger.map((row) => (row.id === message.tokenId ? { ...row, revokedAt: 2_000 } : row));
        return Promise.resolve({ ok: true });
      default:
        return Promise.resolve({ ok: true });
    }
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the token ledger — what it lists', () => {
  it('lists the devices newest first, each with its user and whether it is connected now', async () => {
    renderLedger();
    await screen.findByTestId('backend-token-row-tok-laptop');
    expect(deviceIds()).toEqual([
      'backend-token-row-tok-laptop',
      'backend-token-row-tok-plain',
      'backend-token-row-tok-old',
    ]);

    const laptop = within(screen.getByTestId('backend-token-row-tok-laptop'));
    expect(laptop.getByText("Jane's MacBook")).toBeTruthy();
    expect(laptop.getByText('Connected')).toBeTruthy();
    expect(laptop.getByText(/user Jane Doe/)).toBeTruthy();

    const plain = within(screen.getByTestId('backend-token-row-tok-plain'));
    expect(plain.getByText('(unlabeled)')).toBeTruthy();
    expect(plain.queryByText('Connected')).toBeNull();
  });

  it('offers a revoked device no Rotate and no Revoke, and says when it was revoked', async () => {
    renderLedger();
    const old = within(await screen.findByTestId('backend-token-row-tok-old'));
    expect(old.getByText(/^Revoked /)).toBeTruthy();
    expect(old.queryByRole('button', { name: 'Rotate' })).toBeNull();
    expect(old.queryByRole('button', { name: 'Revoke' })).toBeNull();
  });

  it('lists the sign-in sessions under the heading it was handed, by their user, an ended one marked', async () => {
    renderLedger();
    const jane = within(await screen.findByTestId('backend-session-row-ses-jane'));
    expect(screen.getByText('Sessions heading')).toBeTruthy();
    expect(jane.getByText('Jane Doe')).toBeTruthy();
    expect(jane.queryByText('Expired')).toBeNull();
    expect(jane.queryByRole('button', { name: 'Rotate' })).toBeNull();

    const richard = within(screen.getByTestId('backend-session-row-ses-richard'));
    expect(richard.getByText('Richard Roe')).toBeTruthy();
    expect(richard.getByText('Expired')).toBeTruthy();
  });

  it('shows no sessions heading on a ledger with no session', async () => {
    ledger = ledger.filter((row) => row.kind !== 'session');
    renderLedger();
    await screen.findByTestId('backend-token-row-tok-laptop');
    expect(screen.queryByText('Sessions heading')).toBeNull();
  });
});

describe('the token ledger — its writes', () => {
  it('generates a token under the label typed, trimmed, and shows its secret until it is said saved', async () => {
    renderLedger();
    await screen.findByTestId('backend-token-row-tok-laptop');
    fireEvent.change(screen.getByTestId('backend-tokens-mint-label'), { target: { value: '  build box  ' } });
    fireEvent.click(screen.getByTestId('backend-tokens-mint'));

    const secret = await screen.findByTestId('backend-tokens-secret');
    expect(calls('oh.daemon.tokens.mint')).toEqual([{ label: 'build box', userId: undefined }]);
    expect((secret as HTMLTextAreaElement).value).toBe('oh_secret_1');
    expect(screen.getByText('Copy this token now')).toBeTruthy();
    expect(await screen.findByTestId('backend-token-row-tok-new-1')).toBeTruthy();

    // A closed dialog keeps its last drawing: the next token's dialog shows the next secret, never the first.
    fireEvent.click(screen.getByTestId('backend-tokens-secret-saved'));
    fireEvent.click(screen.getByTestId('backend-tokens-mint'));
    await waitFor(() =>
      expect((screen.getByTestId('backend-tokens-secret') as HTMLTextAreaElement).value).toBe('oh_secret_2'),
    );
    expect(calls('oh.daemon.tokens.mint')).toEqual([
      { label: 'build box', userId: undefined },
      { label: undefined, userId: undefined },
    ]);
  });

  it('rotates by making the new token with the same label and user, then revoking the old one', async () => {
    renderLedger();
    const laptop = within(await screen.findByTestId('backend-token-row-tok-laptop'));
    fireEvent.click(laptop.getByRole('button', { name: 'Rotate' }));
    fireEvent.click(within(await confirmBox('Rotate this token?')).getByRole('button', { name: 'Rotate' }));

    expect(((await screen.findByTestId('backend-tokens-secret')) as HTMLTextAreaElement).value).toBe('oh_secret_1');
    expect(screen.getByText('Copy the rotated token now')).toBeTruthy();
    expect(calls('oh.daemon.tokens.mint')).toEqual([{ label: "Jane's MacBook", userId: 'u-jane' }]);
    expect(calls('oh.daemon.tokens.revoke')).toEqual([{ tokenId: 'tok-laptop' }]);
    const order = mockCall.mock.calls.map(([channel]) => channel).filter((channel) => /mint|revoke/.test(channel));
    expect(order).toEqual(['oh.daemon.tokens.mint', 'oh.daemon.tokens.revoke']);
  });

  it('revokes a device only after its confirm, and the line then reads revoked', async () => {
    renderLedger();
    const plain = within(await screen.findByTestId('backend-token-row-tok-plain'));
    fireEvent.click(plain.getByRole('button', { name: 'Revoke' }));
    expect(calls('oh.daemon.tokens.revoke')).toEqual([]);
    fireEvent.click(within(await confirmBox('Revoke this token?')).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(calls('oh.daemon.tokens.revoke')).toEqual([{ tokenId: 'tok-plain' }]));
    await waitFor(() => expect(plain.getByText(/^Revoked /)).toBeTruthy());
    expect(await screen.findByText('Token revoked. Any device using it was disconnected.')).toBeTruthy();
  });

  it('revokes a session by its own confirm and its own word', async () => {
    renderLedger();
    const jane = within(await screen.findByTestId('backend-session-row-ses-jane'));
    fireEvent.click(jane.getByRole('button', { name: 'Revoke' }));
    fireEvent.click(within(await confirmBox('Revoke this session?')).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(calls('oh.daemon.tokens.revoke')).toEqual([{ tokenId: 'ses-jane' }]));
    expect(await screen.findByText('Session revoked. The user was signed out.')).toBeTruthy();
  });

  it('says why a refused generate failed and shows no secret', async () => {
    refusals.add('oh.daemon.tokens.mint');
    renderLedger();
    await screen.findByTestId('backend-token-row-tok-laptop');
    fireEvent.click(screen.getByTestId('backend-tokens-mint'));

    expect(await screen.findByText('Failed to mint token: refused by the server')).toBeTruthy();
    expect(screen.queryByTestId('backend-tokens-secret')).toBeNull();
  });

  it('keeps the old token when a rotation cannot make the new one', async () => {
    refusals.add('oh.daemon.tokens.mint');
    renderLedger();
    const laptop = within(await screen.findByTestId('backend-token-row-tok-laptop'));
    fireEvent.click(laptop.getByRole('button', { name: 'Rotate' }));
    fireEvent.click(within(await confirmBox('Rotate this token?')).getByRole('button', { name: 'Rotate' }));

    expect(await screen.findByText('Failed to rotate: refused by the server')).toBeTruthy();
    expect(calls('oh.daemon.tokens.revoke')).toEqual([]);
  });

  it('offers only the users who are still active to bind a token to', async () => {
    renderLedger();
    await screen.findByTestId('backend-token-row-tok-laptop');
    const picker = document.querySelector('.ant-select');
    if (!(picker instanceof HTMLElement)) throw new Error('the ledger offers no user to bind to');
    fireEvent.mouseDown(picker.querySelector('.ant-select-selector') ?? picker);
    expect(await screen.findByText('Richard Roe', { selector: '.ant-select-item-option-content' })).toBeTruthy();
    expect(screen.queryByText('Mary Major')).toBeNull();
  });
});
