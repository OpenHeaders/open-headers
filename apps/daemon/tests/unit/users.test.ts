/**
 * `ohd user add / list / deactivate` — the offline directory
 * surface over the daemon's `storage.json`. Exercises the real
 * `OH.daemonUsers` helpers against on-disk storage: the §5 row tuple
 * lands in the plain bucket, add refuses a never-booted data dir,
 * deactivate revokes the user's bound tokens, and the show-token
 * `--user` binding resolves by id or email and refuses deactivated
 * users. Sqlite-free like every CLI path.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ensureSyntheticIdentity } from '@openheaders/core/identity';
import { setHostStorage } from '@openheaders/core/storage';
import { PASSWORD_MIN_LENGTH, verifyPassword } from '@openheaders/oracle-host-node/daemon/password-verifier';
import { FileBackedHostStorage } from '@openheaders/oracle-host-node/host-storage';
import { EMPTY_PRIVATE_ALLOW_LIST } from '@openheaders/oracle-host-node/live/egress-rule';
import { afterEach, describe, expect, it } from 'vitest';
import { mintBootstrapToken } from '../../src/cli/show-token';
import {
  addUser,
  deactivateUser,
  grantUserRole,
  isDaemonAdminRecord,
  listUserGrants,
  listUsers,
  resolveTokenUserBinding,
  revokeUserGrant,
  setUserDaemonAdmin,
  setUserPassword,
} from '../../src/cli/users';
import type { DaemonConfig } from '../../src/config';
import { noCipherYet } from '../../src/no-cipher';

const tempDirs: string[] = [];

function makeConfig(overrides: Partial<DaemonConfig> = {}): DaemonConfig {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oh-users-'));
  tempDirs.push(dataDir);
  return {
    dataDir,
    bindAddress: '127.0.0.1',
    bindPort: 8137,
    logLevel: 'info',
    trustedProxy: false,
    allowedHosts: [],
    allowInsecureLan: false,
    webRoot: null,
    useSystemCa: null,
    serverName: null,
    oidc: null,
    sessionTtlDays: 30,
    vaultPassphrase: null,
    auditRetentionDays: 90,
    auditForwarding: null,
    publicWorkspaces: false,
    licenseFile: null,
    licenseRefresh: true,
    personalSeats: true,
    systemProxy: null,
    egress: { allowPrivate: EMPTY_PRIVATE_ALLOW_LIST, allowOwnMachine: false },
    mocksAddress: null,
    mocksPort: 8139,
    workspacesDir: path.join(dataDir, 'workspaces'),
    configPath: path.join(dataDir, 'daemon.json'),
    ...overrides,
  };
}

/** Stand in for the daemon's first boot: seed the synthetic identity. */
async function seedDaemonIdentity(config: DaemonConfig): Promise<void> {
  setHostStorage(
    new FileBackedHostStorage({
      filePath: path.join(config.dataDir, 'storage.json'),
      secretCipher: noCipherYet,
    }),
  );
  await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-07-09T00:00:00.000Z' });
}

function readUserVerifiers(dataDir: string): Array<{ user: { id: string }; passwordVerifier?: string }> {
  const envelope = JSON.parse(fs.readFileSync(path.join(dataDir, 'storage.json'), 'utf-8')) as {
    values: Record<string, unknown>;
  };
  return (envelope.values['oh.daemonUsers'] ?? []) as Array<{ user: { id: string }; passwordVerifier?: string }>;
}

function readTokens(dataDir: string): Array<{ id: string; userId?: string; revokedAt: number | null }> {
  const envelope = JSON.parse(fs.readFileSync(path.join(dataDir, 'storage.json'), 'utf-8')) as {
    values: Record<string, unknown>;
  };
  return (envelope.values['oh.daemonAuthTokens'] ?? []) as Array<{
    id: string;
    userId?: string;
    revokedAt: number | null;
  }>;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('ohd user', () => {
  it('refuses to add a user against a never-booted data dir', async () => {
    const config = makeConfig();
    await expect(addUser(config, { displayName: 'Alice' })).rejects.toThrow('never booted');
  });

  it('adds a user anchored in the daemon Org and lists it', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    expect(record.user.displayName).toBe('Alice');
    expect(record.userIdentity.value).toBe('alice@openheaders.io');
    const users = await listUsers(config);
    expect(users).toHaveLength(1);
    expect(users[0].user.id).toBe(record.user.id);
  });

  it('refuses a duplicate email with a readable message', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    await expect(addUser(config, { displayName: 'Alice 2', email: 'alice@openheaders.io' })).rejects.toThrow(
      'already exists',
    );
  });

  it('binds a show-token mint to a user resolved by email, refuses after deactivation', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });

    const bound = await resolveTokenUserBinding(config, 'alice@openheaders.io');
    expect(bound.user.id).toBe(record.user.id);
    const minted = await mintBootstrapToken(config, 'alice laptop', bound.user.id);
    const ledger = readTokens(config.dataDir);
    expect(ledger.find((t) => t.id === minted.tokenId)?.userId).toBe(record.user.id);

    await deactivateUser(config, record.user.id);
    await expect(resolveTokenUserBinding(config, 'alice@openheaders.io')).rejects.toThrow('deactivated');
  });

  it('deactivate revokes exactly the user-bound tokens and reports them', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice' });
    const boundToken = await mintBootstrapToken(config, 'alice', record.user.id);
    const unboundToken = await mintBootstrapToken(config, 'operator');

    const { revokedTokenIds } = await deactivateUser(config, record.user.id);
    expect(revokedTokenIds).toEqual([boundToken.tokenId]);
    const ledger = readTokens(config.dataDir);
    expect(ledger.find((t) => t.id === boundToken.tokenId)?.revokedAt).not.toBeNull();
    expect(ledger.find((t) => t.id === unboundToken.tokenId)?.revokedAt).toBeNull();
    const users = await listUsers(config);
    expect(users[0].deactivatedAt).not.toBeNull();
  });

  it('deactivate resolves by email and refuses unknown ids', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    await addUser(config, { displayName: 'Bob', email: 'bob@openheaders.io' });
    await deactivateUser(config, 'bob@openheaders.io');
    const users = await listUsers(config);
    expect(users[0].deactivatedAt).not.toBeNull();
    await expect(deactivateUser(config, 'nobody@openheaders.io')).rejects.toThrow('no user');
  });

  it('grants a workspace role by email, updates it in place, and revokes it', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    const wsId = '01900000-aaaa-7000-8000-000000000001';

    const granted = await grantUserRole(config, 'alice@openheaders.io', wsId, 'viewer');
    expect(granted.updated).toBe(false);
    let grants = await listUserGrants(record);
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({ principalId: record.principal.id, workspaceId: wsId, role: 'viewer' });

    const regranted = await grantUserRole(config, record.user.id, wsId, 'editor');
    expect(regranted.updated).toBe(true);
    grants = await listUserGrants(record);
    expect(grants).toHaveLength(1);
    expect(grants[0].role).toBe('editor');

    await revokeUserGrant(config, 'alice@openheaders.io', wsId);
    expect(await listUserGrants(record)).toHaveLength(0);
  });

  it('add-anew after deactivation: the email re-admits and grants land on the fresh record', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const first = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    await deactivateUser(config, first.user.id);

    const again = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    expect(again.user.id).not.toBe(first.user.id);

    const wsId = '01900000-aaaa-7000-8000-000000000003';
    const granted = await grantUserRole(config, 'alice@openheaders.io', wsId, 'viewer');
    expect(granted.record.user.id).toBe(again.user.id);
    expect(await listUserGrants(again)).toHaveLength(1);
    expect(await listUserGrants(first)).toHaveLength(0);
  });

  it('set-password mints a verifier the login hashing verifies, by id or email', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });

    const returned = await setUserPassword(config, 'alice@openheaders.io', 's15-cli-pass-1');
    expect(returned.user.id).toBe(record.user.id);
    const verifier = readUserVerifiers(config.dataDir).find((r) => r.user.id === record.user.id)?.passwordVerifier;
    expect(verifier).toBeDefined();
    expect(verifier?.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword('s15-cli-pass-1', verifier as string)).resolves.toBe(true);
    await expect(verifyPassword('wrong-pass', verifier as string)).resolves.toBe(false);
  });

  it('set-password --clear removes the verifier; set refuses a short password', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });

    await setUserPassword(config, record.user.id, 's15-cli-pass-1');
    await setUserPassword(config, record.user.id, null);
    expect(readUserVerifiers(config.dataDir)[0].passwordVerifier).toBeUndefined();

    await expect(setUserPassword(config, record.user.id, 'x'.repeat(PASSWORD_MIN_LENGTH - 1))).rejects.toThrow(
      'at least',
    );
  });

  it('set-password refuses deactivated and unknown users', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    await deactivateUser(config, record.user.id);
    await expect(setUserPassword(config, record.user.id, 's15-cli-pass-1')).rejects.toThrow('deactivated');
    await expect(setUserPassword(config, 'nobody@openheaders.io', 's15-cli-pass-1')).rejects.toThrow('no user');
  });

  it('set-admin grants the server-admin role by id or email, idempotently', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });

    const granted = await setUserDaemonAdmin(config, 'alice@openheaders.io', true);
    expect(granted.record.user.id).toBe(record.user.id);
    expect(granted.updated).toBe(true);
    expect(isDaemonAdminRecord((await listUsers(config))[0])).toBe(true);

    expect((await setUserDaemonAdmin(config, record.user.id, true)).updated).toBe(false);
  });

  it('set-admin --clear refuses to strand the server, and goes through once a second admin exists', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const alice = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    const bob = await addUser(config, { displayName: 'Bob', email: 'bob@openheaders.io' });

    await setUserDaemonAdmin(config, alice.user.id, true);
    await expect(setUserDaemonAdmin(config, alice.user.id, false)).rejects.toThrow('only server admin');

    // Granting is the unstranding direction and is never refused.
    await setUserDaemonAdmin(config, bob.user.id, true);
    expect((await setUserDaemonAdmin(config, alice.user.id, false)).updated).toBe(true);
    const users = await listUsers(config);
    expect(users.filter(isDaemonAdminRecord).map((r) => r.user.displayName)).toEqual(['Bob']);
  });

  it('set-admin refuses deactivated and unknown users', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    await deactivateUser(config, record.user.id);
    await expect(setUserDaemonAdmin(config, record.user.id, true)).rejects.toThrow('deactivated');
    await expect(setUserDaemonAdmin(config, 'nobody@openheaders.io', true)).rejects.toThrow('no user');
  });

  it('grant refuses deactivated users; revoke refuses a grant that does not exist', async () => {
    const config = makeConfig();
    await seedDaemonIdentity(config);
    const record = await addUser(config, { displayName: 'Alice', email: 'alice@openheaders.io' });
    const wsId = '01900000-aaaa-7000-8000-000000000002';

    await expect(revokeUserGrant(config, record.user.id, wsId)).rejects.toThrow('no grant');
    await deactivateUser(config, record.user.id);
    await expect(grantUserRole(config, record.user.id, wsId, 'viewer')).rejects.toThrow('deactivated');
  });
});
