/**
 * A definition read again, as its column shows the press: the card's
 * "Try again" and the spec box's "Refresh" are one read where both
 * stand, so they spin together (`DefinitionColumn` holds the read, the
 * two buttons take it from here). A read of a spec's text is done
 * within the press, so the spin is held for a moment a person can see;
 * a try that asks a server spins for as long as the server takes, and
 * no shorter.
 */

import { createContext, useContext } from 'react';

export interface DefinitionRead {
  /** A read is out. */
  busy: boolean;
  /** Runs a read under the spin. */
  run: (read: () => void) => void;
}

/** Outside a column a read runs at once, with nothing to show of it. */
export const DefinitionReadContext = createContext<DefinitionRead>({ busy: false, run: (read) => read() });

export const useDefinitionRead = (): DefinitionRead => useContext(DefinitionReadContext);

/** How long a press spins where its read is done at once. */
export const READ_HOLD_MS = 1000;

/** When a read was made, on the clock, to the second. */
export function formatReadTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
