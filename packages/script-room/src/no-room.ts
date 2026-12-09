/**
 * A run that no room took — a host that keeps its rooms where it has to
 * reach them (another document of its own, say) may fail to reach them
 * at all: nothing was opened and nothing of the script ran.
 *
 * That is a fault on the host's side of the wall and reads as any other
 * (`./run-result`): one fixed sentence in the result, which names
 * nothing of the host, and the host's own sentence about it told to the
 * host. So a person reads the same words whether a room failed under a
 * run or was never reached.
 */

import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import { type RunHost, resultFor } from './run-host';
import { nothingKept } from './run-keeper';
import { readRunOutcome } from './run-result';

/** The result `host` is answered for the run it started as `executionId`, which no room took; `detail` is the host's own sentence about why. */
export function ranInNoRoom(
  host: Pick<RunHost, 'limits' | 'noteFault'>,
  executionId: string,
  detail: string,
): ScriptExecutionResult {
  const reading = readRunOutcome({ outcome: 'stopped', reason: 'fault', detail }, host.limits, nothingKept());
  return resultFor(host, executionId, reading, 0);
}
