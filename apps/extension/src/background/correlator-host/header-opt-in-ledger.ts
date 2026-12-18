/**
 * Where the opt-in listeners stand, kept past the worker's life.
 *
 * The browser keeps a stopped worker's listeners, and their cost, for
 * the next worker, which can remove only what it registers itself. It
 * reaches a listener of the worker before it by registering at the same
 * place in its own sequence, so each worker writes down the place it
 * takes before it takes it. `chrome.storage.session` lasts exactly as
 * long as the listeners do: a restart of the browser, a reload or an
 * update of the extension clears both.
 */

import { logger } from '@utils/logger';

const STANDING_KEY = 'headerOptInStanding';

export interface HeaderOptInLedger {
  /** The place the worker before this one left the pair at, if it left one. */
  read(): Promise<number | undefined>;
  record(position: number): void;
  clear(): void;
}

export function createSessionHeaderOptInLedger(): HeaderOptInLedger {
  const area = typeof chrome === 'undefined' ? undefined : chrome.storage?.session;
  const failed = (error: unknown): void => logger.warn('HeaderOptIn', 'the ledger could not be written', error);
  return {
    async read() {
      if (!area) return undefined;
      const kept = await area.get(STANDING_KEY).catch(() => undefined);
      const position: unknown = kept?.[STANDING_KEY];
      return typeof position === 'number' && Number.isInteger(position) && position > 0 ? position : undefined;
    },
    record(position) {
      area?.set({ [STANDING_KEY]: position }).catch(failed);
    },
    clear() {
      area?.remove(STANDING_KEY).catch(failed);
    },
  };
}
