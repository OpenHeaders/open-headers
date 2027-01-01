/**
 * Coverage for daemon auth-token persistence + validation (U3.2,
 * the unified-oracle model §4.2 + the data-plane topologies design §11.4).
 *
 * Exercises the full mint → validate → revoke lifecycle against the
 * shared in-memory `HostStorage` fake. No transport, no UI — just the
 * pure helpers that the WS handshake gate consults.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DAEMON_CLI_CLIENT_ID,
  isBrowserSignIn,
  listDaemonAuthTokens,
  mintDaemonAuthToken,
  mintDaemonClientSession,
  noteDaemonAuthTokenClient,
  peekDaemonAuthToken,
  revokeDaemonAuthToken,
  validateDaemonAuthToken,
} from '../../src/identity';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import { createHostStorageFake, type HostStorageFake } from './_host-storage-fake';

describe('daemon auth tokens', () => {
  let fake: HostStorageFake;

  beforeEach(() => {
    fake = createHostStorageFake();
    setHostStorage(fake);
  });

  it('mints a fresh token and persists only the hash', async () => {
    const { record, secret } = await mintDaemonAuthToken({ label: 'alice' });
    expect(secret).toMatch(/^oh_/);
    expect(secret.length).toBeGreaterThan(8);
    expect(record.id).toMatch(/^[0-9a-f-]+$/i);
    expect(record.tokenHash).not.toBe(secret);
    expect(record.label).toBe('alice');
    expect(record.lastUsedAt).toBeNull();
    expect(record.revokedAt).toBeNull();
    const persisted = await hostStorage.get(OH.daemonAuthTokens);
    expect(persisted).toHaveLength(1);
    // Raw secret must NOT appear anywhere on disk.
    expect(JSON.stringify(fake.snapshot().get(OH.daemonAuthTokens.key))).not.toContain(secret);
  });

  it('stamps kind — apiToken by default, session when the caller passes it', async () => {
    const defaulted = await mintDaemonAuthToken({ label: 'operator' });
    expect(defaulted.record.kind).toBe('apiToken');
    const session = await mintDaemonAuthToken({ label: 'sso:alice@openheaders.io', kind: 'session' });
    expect(session.record.kind).toBe('session');
    const persisted = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(persisted.map((t) => t.kind)).toEqual(['apiToken', 'session']);
  });

  it('accepts a valid token and bumps lastUsedAt', async () => {
    const { record, secret } = await mintDaemonAuthToken();
    const now = 1234567890;
    const result = await validateDaemonAuthToken(secret, { now: () => now });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.tokenId).toBe(record.id);
    }
    const persisted = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(persisted[0].lastUsedAt).toBe(now);
  });

  it('rejects an unknown token without leaking storage state', async () => {
    await mintDaemonAuthToken({ label: 'real' });
    const result = await validateDaemonAuthToken('oh_definitely-not-issued');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('unknown');
  });

  it('rejects with no-token when the peer sends nothing', async () => {
    await mintDaemonAuthToken();
    const result = await validateDaemonAuthToken(undefined);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('no-token');
  });

  it('marks a token revoked + rejects future validations with revoked reason', async () => {
    const { record, secret } = await mintDaemonAuthToken();
    await revokeDaemonAuthToken(record.id, () => 4242);
    const result = await validateDaemonAuthToken(secret);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('revoked');
    const persisted = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(persisted[0].revokedAt).toBe(4242);
  });

  it('accepts a token before its expiresAt and refuses it after with expired reason', async () => {
    const { secret } = await mintDaemonAuthToken({ expiresAt: 10_000 });
    const before = await validateDaemonAuthToken(secret, { now: () => 9_999 });
    expect(before.ok).toBe(true);
    const after = await validateDaemonAuthToken(secret, { now: () => 10_000 });
    expect(after.ok).toBe(false);
    if (!after.ok) expect(after.reason).toBe('expired');
  });

  it('a token without expiresAt never expires', async () => {
    const { secret } = await mintDaemonAuthToken();
    const result = await validateDaemonAuthToken(secret, { now: () => Number.MAX_SAFE_INTEGER });
    expect(result.ok).toBe(true);
  });

  it('a valid token says when it ends, and one with no end says nothing of it', async () => {
    const ending = await mintDaemonAuthToken({ expiresAt: 10_000 });
    const endless = await mintDaemonAuthToken();
    expect(await validateDaemonAuthToken(ending.secret, { now: () => 9_999 })).toMatchObject({
      ok: true,
      expiresAt: 10_000,
    });
    expect(await peekDaemonAuthToken(ending.secret, () => 9_999)).toMatchObject({ ok: true, expiresAt: 10_000 });
    expect(await validateDaemonAuthToken(endless.secret)).not.toHaveProperty('expiresAt');
    expect(await peekDaemonAuthToken(endless.secret)).not.toHaveProperty('expiresAt');
  });

  it('revoked wins over expired when both apply', async () => {
    const { record, secret } = await mintDaemonAuthToken({ expiresAt: 10_000 });
    await revokeDaemonAuthToken(record.id, () => 5);
    const result = await validateDaemonAuthToken(secret, { now: () => 20_000 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('revoked');
  });

  it('list returns every token (including revoked) in insertion order', async () => {
    await mintDaemonAuthToken({ label: 'first' });
    await mintDaemonAuthToken({ label: 'second' });
    const list = await listDaemonAuthTokens();
    expect(list).toHaveLength(2);
    expect(list[0].label).toBe('first');
    expect(list[1].label).toBe('second');
  });

  it('distinct mints produce distinct secrets + hashes', async () => {
    const a = await mintDaemonAuthToken();
    const b = await mintDaemonAuthToken();
    expect(a.secret).not.toBe(b.secret);
    expect(a.record.tokenHash).not.toBe(b.record.tokenHash);
    expect(a.record.id).not.toBe(b.record.id);
  });

  it('revoking an unknown id is a no-op', async () => {
    await mintDaemonAuthToken();
    await revokeDaemonAuthToken('not-a-real-id');
    const persisted = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(persisted[0].revokedAt).toBeNull();
  });

  // Concurrency regressions (Session 23 audit): mint / revoke / validate
  // each run a non-atomic get-then-set; without the store lock an
  // overlapping pair loses one another's write.

  it('concurrent mints both persist (no last-write-wins loss)', async () => {
    const [a, b] = await Promise.all([
      mintDaemonAuthToken({ label: 'first' }),
      mintDaemonAuthToken({ label: 'second' }),
    ]);
    const persisted = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(persisted).toHaveLength(2);
    const ids = new Set(persisted.map((t) => t.id));
    expect(ids.has(a.record.id)).toBe(true);
    expect(ids.has(b.record.id)).toBe(true);
  });

  it('a validate racing a revoke never resurrects the revoked token', async () => {
    const { record, secret } = await mintDaemonAuthToken();
    // validate writes back a lastUsedAt bump; revoke writes back
    // revokedAt. Run together — the token must end up revoked whichever
    // order the lock grants.
    await Promise.all([validateDaemonAuthToken(secret), revokeDaemonAuthToken(record.id, () => 9999)]);
    const persisted = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(persisted[0].revokedAt).toBe(9999);
    // And a subsequent validate sees it as revoked.
    const after = await validateDaemonAuthToken(secret);
    expect(after.ok).toBe(false);
    if (!after.ok) expect(after.reason).toBe('revoked');
  });

  it('keeps what the client says of itself in the same write as lastUsedAt', async () => {
    const { secret } = await mintDaemonAuthToken();
    const set = vi.spyOn(fake, 'set');
    await validateDaemonAuthToken(secret, {
      now: () => 5_000,
      client: { kind: 'extension', version: '2026.11.3', browser: 'chrome', platform: 'macos' },
    });
    const [row] = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(row.lastUsedAt).toBe(5_000);
    expect(row.client).toEqual({
      kind: 'extension',
      version: '2026.11.3',
      browser: 'chrome',
      platform: 'macos',
      saidAt: 5_000,
    });
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('a mint carries no client facts, and a use that says nothing leaves the kept ones alone', async () => {
    const { record, secret } = await mintDaemonAuthToken();
    expect(record).not.toHaveProperty('client');
    await validateDaemonAuthToken(secret, { now: () => 1_000, client: { kind: 'cli', platform: 'ubuntu' } });
    await validateDaemonAuthToken(secret, { now: () => 2_000 });
    const [row] = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(row.lastUsedAt).toBe(2_000);
    expect(row.client).toEqual({ kind: 'cli', platform: 'ubuntu', saidAt: 1_000 });
  });

  it('the last client to say something replaces the one before it, whole', async () => {
    const { secret } = await mintDaemonAuthToken();
    await validateDaemonAuthToken(secret, {
      now: () => 1_000,
      client: { kind: 'desktop', platform: 'windows', deviceName: 'JOHNS-PC' },
    });
    await validateDaemonAuthToken(secret, { now: () => 2_000, client: { kind: 'web', browser: 'firefox' } });
    const [row] = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(row.client).toEqual({ kind: 'web', browser: 'firefox', saidAt: 2_000 });
  });

  it('a refused token keeps nothing of what was said with it', async () => {
    const { record, secret } = await mintDaemonAuthToken();
    await revokeDaemonAuthToken(record.id);
    const result = await validateDaemonAuthToken(secret, { client: { kind: 'extension' } });
    expect(result.ok).toBe(false);
    const [row] = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(row).not.toHaveProperty('client');
  });

  it('notes a client on a live token by id, and never on a revoked or unknown one', async () => {
    const live = await mintDaemonAuthToken({ label: 'live' });
    const dead = await mintDaemonAuthToken({ label: 'dead' });
    await revokeDaemonAuthToken(dead.record.id);
    await noteDaemonAuthTokenClient(live.record.id, { kind: 'agent', name: 'openheaders-test-client' }, () => 7_000);
    await noteDaemonAuthTokenClient(dead.record.id, { kind: 'agent', name: 'openheaders-test-client' }, () => 7_000);
    await noteDaemonAuthTokenClient('no-such-id', { kind: 'agent', name: 'openheaders-test-client' }, () => 7_000);
    const rows = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(rows[0].client).toEqual({ kind: 'agent', name: 'openheaders-test-client', saidAt: 7_000 });
    expect(rows[0].lastUsedAt).toBeNull();
    expect(rows[1]).not.toHaveProperty('client');
  });

  it('a note lands on the token it names, and on no other live one', async () => {
    const named = await mintDaemonAuthToken({ label: 'named' });
    await mintDaemonAuthToken({ label: 'other' });
    await noteDaemonAuthTokenClient(named.record.id, { kind: 'agent', name: 'openheaders-test-client' }, () => 7_000);
    const rows = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(rows[0].client).toEqual({ kind: 'agent', name: 'openheaders-test-client', saidAt: 7_000 });
    expect(rows[1].revokedAt).toBeNull();
    expect(rows[1]).not.toHaveProperty('client');
  });

  it('a note and a revoke of distinct tokens at once both land', async () => {
    const noted = await mintDaemonAuthToken({ label: 'noted' });
    const revoked = await mintDaemonAuthToken({ label: 'revoked' });
    await Promise.all([
      revokeDaemonAuthToken(revoked.record.id, () => 9999),
      noteDaemonAuthTokenClient(noted.record.id, { kind: 'agent', name: 'openheaders-test-client' }, () => 7_000),
    ]);
    const rows = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(rows[0].client).toEqual({ kind: 'agent', name: 'openheaders-test-client', saidAt: 7_000 });
    expect(rows[1].revokedAt).toBe(9999);
  });

  it('concurrent revokes of distinct tokens both land', async () => {
    const a = await mintDaemonAuthToken({ label: 'a' });
    const b = await mintDaemonAuthToken({ label: 'b' });
    await Promise.all([revokeDaemonAuthToken(a.record.id, () => 1), revokeDaemonAuthToken(b.record.id, () => 2)]);
    const persisted = (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
    expect(persisted.every((t) => t.revokedAt !== null)).toBe(true);
  });

  // A device sign-in is approved by a browser sign-in alone, and ends
  // with that sign-in's revoke.

  const clientSession = (approvedByTokenId?: string) =>
    mintDaemonClientSession({
      clientId: DAEMON_CLI_CLIENT_ID,
      userId: 'user-john',
      label: 'device:cli',
      expiresAt: 10_000,
      ...(approvedByTokenId !== undefined ? { approvedByTokenId } : {}),
      now: () => 1_000,
    });

  it('a valid token says what it is, and only a session no client was issued is a browser sign-in', async () => {
    const signIn = await mintDaemonAuthToken({ userId: 'user-john', kind: 'session', expiresAt: 10_000 });
    const apiToken = await mintDaemonAuthToken({ userId: 'user-john' });
    const nativeMessaging = await mintDaemonAuthToken({ kind: 'nmSession', nmInstallId: 'install-1' });
    const issued = await clientSession();
    if (issued === null) throw new Error('mint refused');
    const said = (secret: string) => validateDaemonAuthToken(secret, { now: () => 1_000 });
    expect(await said(signIn.secret)).toMatchObject({ ok: true, kind: 'session' });
    expect(await said(signIn.secret)).not.toHaveProperty('issuedToClientId');
    expect(await said(apiToken.secret)).toMatchObject({ ok: true, kind: 'apiToken' });
    expect(await said(issued.secret)).toMatchObject({
      ok: true,
      kind: 'session',
      issuedToClientId: DAEMON_CLI_CLIENT_ID,
    });
    expect(await peekDaemonAuthToken(issued.secret, () => 1_000)).toMatchObject({
      ok: true,
      kind: 'session',
      issuedToClientId: DAEMON_CLI_CLIENT_ID,
    });
    expect(isBrowserSignIn(signIn.record)).toBe(true);
    expect(isBrowserSignIn(issued.record)).toBe(false);
    expect(isBrowserSignIn(apiToken.record)).toBe(false);
    expect(isBrowserSignIn(nativeMessaging.record)).toBe(false);
    // A row from before the marker reads as an API token.
    expect(isBrowserSignIn({})).toBe(false);
  });

  it('a client session names its client and the sign-in that approved it; one no session approved names the client alone', async () => {
    const signIn = await mintDaemonAuthToken({ userId: 'user-john', kind: 'session', expiresAt: 10_000 });
    const approved = await clientSession(signIn.record.id);
    const byThePage = await clientSession();
    expect(approved?.secret).toMatch(/^oh_/);
    expect(approved?.record).toMatchObject({
      kind: 'session',
      userId: 'user-john',
      label: 'device:cli',
      expiresAt: 10_000,
      issuedToClientId: DAEMON_CLI_CLIENT_ID,
      approvedByTokenId: signIn.record.id,
      createdAt: 1_000,
      revokedAt: null,
    });
    expect(byThePage?.record.issuedToClientId).toBe(DAEMON_CLI_CLIENT_ID);
    expect(byThePage?.record).not.toHaveProperty('approvedByTokenId');
    expect(await listDaemonAuthTokens()).toHaveLength(3);
    expect(JSON.stringify(fake.snapshot().get(OH.daemonAuthTokens.key))).not.toContain(approved?.secret);
  });

  it('mints no client session for a sign-in that has ended, that is unknown, or that is no browser sign-in', async () => {
    const revoked = await mintDaemonAuthToken({ userId: 'user-john', kind: 'session', expiresAt: 10_000 });
    await revokeDaemonAuthToken(revoked.record.id);
    const expired = await mintDaemonAuthToken({ userId: 'user-john', kind: 'session', expiresAt: 1_000 });
    const apiToken = await mintDaemonAuthToken({ userId: 'user-john' });
    const issued = await clientSession();
    if (issued === null) throw new Error('mint refused');
    const before = (await listDaemonAuthTokens()).length;
    const approvers = [revoked.record.id, expired.record.id, apiToken.record.id, issued.record.id, 'no-such-id'];
    for (const approver of approvers) expect(await clientSession(approver)).toBeNull();
    expect(await listDaemonAuthTokens()).toHaveLength(before);
  });

  it('a revoke ends the sessions the token approved in the same write and names them; no other row moves', async () => {
    const signIn = await mintDaemonAuthToken({ userId: 'user-john', kind: 'session', expiresAt: 10_000 });
    const other = await mintDaemonAuthToken({ userId: 'user-john', kind: 'session', expiresAt: 10_000 });
    const first = await clientSession(signIn.record.id);
    const second = await clientSession(signIn.record.id);
    const ofOther = await clientSession(other.record.id);
    const byThePage = await clientSession();
    if (first === null || second === null || ofOther === null || byThePage === null) throw new Error('mint refused');
    // One of the two ended on its own first: it keeps its own moment.
    expect(await revokeDaemonAuthToken(second.record.id, () => 2_000)).toEqual([]);
    const set = vi.spyOn(fake, 'set');
    expect(await revokeDaemonAuthToken(signIn.record.id, () => 4_242)).toEqual([first.record.id]);
    expect(set).toHaveBeenCalledTimes(1);
    const revokedAt = new Map((await listDaemonAuthTokens()).map((t) => [t.id, t.revokedAt]));
    expect(revokedAt.get(signIn.record.id)).toBe(4_242);
    expect(revokedAt.get(first.record.id)).toBe(4_242);
    expect(revokedAt.get(second.record.id)).toBe(2_000);
    expect(revokedAt.get(other.record.id)).toBeNull();
    expect(revokedAt.get(ofOther.record.id)).toBeNull();
    expect(revokedAt.get(byThePage.record.id)).toBeNull();
    expect(await validateDaemonAuthToken(first.secret, { now: () => 5_000 })).toEqual({ ok: false, reason: 'revoked' });
    expect((await validateDaemonAuthToken(ofOther.secret, { now: () => 5_000 })).ok).toBe(true);
    // A second revoke and an unknown id end nothing, and write nothing.
    expect(await revokeDaemonAuthToken(signIn.record.id)).toEqual([]);
    expect(await revokeDaemonAuthToken('no-such-id')).toEqual([]);
    expect(set).toHaveBeenCalledTimes(2);
  });
});
