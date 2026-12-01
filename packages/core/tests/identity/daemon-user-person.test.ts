/**
 * Who a user id is, as a row of a workspace's people record: the
 * server's operator from its own identity, a person or a service from
 * its directory, and nothing for an id it does not know.
 */

import * as v from 'valibot';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createDaemonUser,
  deactivateDaemonUser,
  ensureSyntheticIdentity,
  resolveDaemonUserPerson,
} from '../../src/identity';
import { PersonSchema } from '../../src/schemas';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import { createHostStorageFake } from './_host-storage-fake';

async function admit(input: Parameters<typeof createDaemonUser>[0]): Promise<string> {
  const created = await createDaemonUser(input);
  if (!created.ok) throw new Error(`setup failed: ${created.reason}`);
  return created.record.user.id;
}

describe('who a user id is, for the people record', () => {
  beforeEach(async () => {
    setHostStorage(createHostStorageFake());
    await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-07-09T00:00:00.000Z' });
  });

  it("answers a directory person's name, as a person", async () => {
    const id = await admit({ displayName: 'John Doe', email: 'john.doe@openheaders.io' });
    const person = await resolveDaemonUserPerson(id);
    expect(person).toEqual({ id, name: 'John Doe', kind: 'user' });
    expect(v.safeParse(PersonSchema, person).success).toBe(true);
  });

  it('answers a service account as a service', async () => {
    const id = await admit({ displayName: 'Deploys', kind: 'service' });
    expect(await resolveDaemonUserPerson(id)).toEqual({ id, name: 'Deploys', kind: 'service' });
  });

  it('answers the operator from the server’s own identity, as a person', async () => {
    const identity = await hostStorage.get(OH.syntheticIdentity);
    if (!identity) throw new Error('setup failed: no identity');
    expect(await resolveDaemonUserPerson(identity.user.id)).toEqual({
      id: identity.user.id,
      name: identity.user.displayName,
      kind: 'user',
    });
  });

  it('still answers a person who was deactivated', async () => {
    const id = await admit({ displayName: 'John Doe', email: 'john.doe@openheaders.io' });
    expect((await deactivateDaemonUser(id)).ok).toBe(true);
    expect(await resolveDaemonUserPerson(id)).toEqual({ id, name: 'John Doe', kind: 'user' });
  });

  it('answers nothing for an id the server does not know', async () => {
    expect(await resolveDaemonUserPerson('0190a000-0000-7000-8000-00000000dead')).toBeNull();
  });

  it('holds no email and no role', async () => {
    const id = await admit({ displayName: 'John Doe', email: 'john.doe@openheaders.io' });
    const person = await resolveDaemonUserPerson(id);
    expect(Object.keys(person ?? {}).sort()).toEqual(['id', 'kind', 'name']);
  });
});
