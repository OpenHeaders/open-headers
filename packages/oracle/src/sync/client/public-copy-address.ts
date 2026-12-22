/**
 * Where a joined server's page is read: the server's own address as this
 * host reaches it, taken from the record the host dials. Null where the
 * record is gone or its address is none a page is read at.
 */

import { getBackend } from '@openheaders/core/backends';
import { wsUrlToHttpOrigin } from '@openheaders/core/identity';

export function backendPageAddress(backendId: string, path: string): string | null {
  const record = getBackend(backendId);
  const origin = record === null ? null : wsUrlToHttpOrigin(record.url);
  return origin === null ? null : `${origin}${path}`;
}
