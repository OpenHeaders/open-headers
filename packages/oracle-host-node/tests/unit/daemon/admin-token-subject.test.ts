/**
 * Whom a new token is for, as the two channels that make one decide it
 * (`oh.daemon.tokens.mint`, `oh.daemon.pairing.start`). A token bound to
 * no one signs in as this host's operator, so the operator alone makes
 * one.
 */

import { createDaemonPairingService, listDaemonAuthTokens } from '@openheaders/core/identity';
import { setHostStorage } from '@openheaders/core/storage';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AdminCaller } from '../../../src/daemon/admin-channels';
import { createHostStorageFake } from '../_host-storage-fake';
import { buildAdminChannels } from './_admin-channels-rig';

const AN_ADMIN: AdminCaller = { userId: 'john-doe', operator: false };
const THE_OPERATOR: AdminCaller = { userId: 'the-operator', operator: true };

/** The user a token of the ledger is bound to; undefined for no one. */
async function boundUserOf(tokenId: string | undefined): Promise<string | undefined> {
  const row = (await listDaemonAuthTokens()).find((token) => token.id === tokenId);
  if (!row) throw new Error('the call left no token');
  return row.userId;
}

async function generated(message: Record<string, unknown>, caller?: AdminCaller): Promise<string | undefined> {
  const mint = buildAdminChannels().get('oh.daemon.tokens.mint');
  if (!mint) throw new Error('channel missing');
  const answer = (await mint(message, caller)) as { ok: boolean; tokenId?: string };
  expect(answer.ok).toBe(true);
  return boundUserOf(answer.tokenId);
}

async function paired(message: Record<string, unknown>, caller?: AdminCaller): Promise<string | undefined> {
  const pairing = createDaemonPairingService();
  const start = buildAdminChannels({ pairing }).get('oh.daemon.pairing.start');
  if (!start) throw new Error('channel missing');
  const started = (await start(message, caller)) as { ok: boolean; code?: string };
  if (!started.ok || started.code === undefined) throw new Error('the pairing did not start');
  const taken = await pairing.confirm(started.code);
  if (!taken.ok) throw new Error('the code was not taken');
  return boundUserOf(taken.tokenId);
}

describe('whom a new token is for', () => {
  beforeEach(() => {
    setHostStorage(createHostStorageFake());
  });

  it('an admin who names no user makes a token of their own, generated or paired', async () => {
    expect(await generated({ label: 'my laptop' }, AN_ADMIN)).toBe('john-doe');
    expect(await generated({ label: 'my laptop', userId: '  ' }, AN_ADMIN)).toBe('john-doe');
    expect(await paired({ deviceLabel: 'my phone' }, AN_ADMIN)).toBe('john-doe');
    expect(await paired({}, AN_ADMIN)).toBe('john-doe');
  });

  it('the operator makes a token bound to no one, as a peer and at this host’s own surface', async () => {
    expect(await generated({ label: 'a device' }, THE_OPERATOR)).toBeUndefined();
    expect(await generated({ label: 'a device' })).toBeUndefined();
    expect(await paired({ deviceLabel: 'a device' }, THE_OPERATOR)).toBeUndefined();
    expect(await paired({})).toBeUndefined();
  });

  it('a named user is the token’s, whoever asks', async () => {
    expect(await generated({ userId: 'jane-doe' }, AN_ADMIN)).toBe('jane-doe');
    expect(await generated({ userId: 'jane-doe' }, THE_OPERATOR)).toBe('jane-doe');
    expect(await generated({ userId: 'jane-doe' })).toBe('jane-doe');
    expect(await paired({ userId: 'jane-doe' }, AN_ADMIN)).toBe('jane-doe');
    expect(await paired({ userId: 'jane-doe' })).toBe('jane-doe');
  });
});
