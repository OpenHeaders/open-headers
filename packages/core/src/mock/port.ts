/**
 * The port a new mock is given on the desktop app (the mocks plan —
 * the address): 8141 for the first, then the next number no mock of
 * the workspace holds. 8137 is sync's, 8138 the capture proxy's.
 */

import { EPHEMERAL_PORT_START } from '../utils/port';

export const FIRST_MOCK_PORT = 8141;

/** The next port for a new mock, or `null` when every port below the ephemeral range is held. */
export function nextMockPort(takenPorts: readonly number[]): number | null {
  const taken = new Set(takenPorts);
  for (let port = FIRST_MOCK_PORT; port < EPHEMERAL_PORT_START; port += 1) {
    if (!taken.has(port)) return port;
  }
  return null;
}
