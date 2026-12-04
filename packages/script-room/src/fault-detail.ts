/**
 * A fault on the host's side of the wall, as the host's own sentence
 * about it — for the host's log, never for a script and never in a
 * result. No engine is named here: the room says it of what its wall
 * met, and a thread's starter of a thread that ended by itself.
 */

import { MAX_MESSAGE_LENGTH } from './received-result';
import { plainText } from './stranger-text';

export function faultDetail(fault: unknown): string {
  return plainText(fault instanceof Error ? `${fault.name}: ${fault.message}` : 'a fault', MAX_MESSAGE_LENGTH);
}
