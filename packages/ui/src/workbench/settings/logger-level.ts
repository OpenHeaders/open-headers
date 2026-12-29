/**
 * The shared logger follows `data.logLevel`: the setting's value from
 * the call on, and at every change after — the stored value lands as a
 * change once the store has read it. A page calls this through
 * `SettingsProvider`; a context with no page (the extension's worker)
 * calls it from its own bootstrap.
 */

import { logger } from '@openheaders/core/utils';
import './schema/data';
import { get, subscribeKey } from './store';

/** Starts following; the answer stops it. */
export function followLogLevelSetting(): () => void {
  const apply = (): void => logger.setLevel(get('data.logLevel'));
  apply();
  return subscribeKey('data.logLevel', apply);
}
