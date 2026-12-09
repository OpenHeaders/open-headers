/**
 * The format a command's report is said in — the one choice `oh run`
 * and `oh spec lint` take the same way: `--reporter human|json|junit`,
 * `human` where none is named.
 */

import { UsageError } from './exit-codes';

export type Reporter = 'human' | 'json' | 'junit';

/** `--json` stays the machine-contract alias everywhere; here it is
 *  exactly the json reporter. */
export function reporterFor(raw: string | boolean | undefined, json: boolean): Reporter {
  const value = typeof raw === 'string' ? raw : json ? 'json' : 'human';
  if (value === 'human' || value === 'json' || value === 'junit') return value;
  throw new UsageError("--reporter must be 'human', 'json', or 'junit'");
}
