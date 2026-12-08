/**
 * Who a person's write is judged as. Said bare, the person is the host's
 * own, read from the registry as the write is applied; a named person is
 * judged by the snapshot their caller resolved for the write.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import type { NamedPerson, PersonWriteSource } from '../write-source';

export function personJudged(by: PersonWriteSource): NamedPerson {
  if (by !== 'person') return by.person;
  const snapshot = getIdentitySnapshot();
  return { userId: snapshot?.user.id ?? 'unknown', snapshot };
}
