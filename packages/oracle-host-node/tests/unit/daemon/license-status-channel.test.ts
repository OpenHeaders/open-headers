/**
 * The license status channel answers what the License page draws: the
 * slot's snapshot, and the seats in use as the seat gate counts them.
 */

import { createDaemonUser, deactivateDaemonUser, ensureSyntheticIdentity } from '@openheaders/core/identity';
import type { LicenseSnapshot } from '@openheaders/core/licensing';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { logger as consoleLogger } from '@openheaders/core/utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { createHostStorageFake } from '../_host-storage-fake';
import { buildAdminChannels } from './_admin-channels-rig';

const LICENSED: LicenseSnapshot = {
  status: 'licensed',
  licenseId: 'lic-0001',
  licensee: { name: 'John Doe', org: 'OpenHeaders' },
  seats: 4,
  entitlements: [],
  validUntil: Date.UTC(2099, 0, 1),
  graceEndsAt: Date.UTC(2099, 0, 22),
};

describe('the license status channel', () => {
  beforeEach(async () => {
    setHostLogger(consoleLogger);
    setHostStorage(createHostStorageFake());
    await ensureSyntheticIdentity({ hostKind: 'daemon' });
  });

  async function status(snapshot: LicenseSnapshot): Promise<unknown> {
    const table = buildAdminChannels({
      license: {
        getSnapshot: () => snapshot,
        getInstalledText: async () => null,
        install: async () => ({ ok: false as const, error: 'not under test' }),
        remove: async () => ({ ok: true as const, snapshot: { status: 'unlicensed' as const } }),
        reload: async () => snapshot,
        dispose: () => undefined,
      },
    });
    const handler = table.get('oh.daemon.license.status');
    if (!handler) throw new Error('channel missing: oh.daemon.license.status');
    return handler({});
  }

  it('answers the snapshot and no seat in use on a server nobody was admitted to', async () => {
    expect(await status({ status: 'unlicensed' })).toEqual({ snapshot: { status: 'unlicensed' }, seatsInUse: 0 });
  });

  it('counts active people only: a service account and a deactivated user hold no seat', async () => {
    const john = await createDaemonUser({ displayName: 'John Doe', email: 'john.doe@openheaders.io' });
    await createDaemonUser({ displayName: 'Jane Doe', email: 'jane.doe@openheaders.io' });
    await createDaemonUser({ displayName: 'CI deployer', kind: 'service' });
    expect(await status(LICENSED)).toEqual({ snapshot: LICENSED, seatsInUse: 2 });
    if (!john.ok) throw new Error('setup failed');
    await deactivateDaemonUser(john.record.user.id);
    expect(await status(LICENSED)).toEqual({ snapshot: LICENSED, seatsInUse: 1 });
  });
});
