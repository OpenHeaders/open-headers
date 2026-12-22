/**
 * Whether Administration is offered to this reader on this host: where
 * its nav holds a group for them. A host with no server-admin plane
 * always offers it — its organization's rows lead to the desktop app. A
 * host with the plane offers it to a reader the admin probe admits and
 * to every member of a shown workspace a server speaks for; anyone else
 * has nothing to be led toward.
 */

import { administrationGroupIds } from './administration-nav';
import type { AdministrationReader } from './administration-reader';

export function administrationOffered(reader: AdministrationReader): boolean {
  return administrationGroupIds(reader).length > 0;
}
