/**
 * What a run makes, said to the room as it is made — the runner's
 * console lines and test results leave the engine one at a time, each
 * as one text to the room's keeper (`../run-keeper`), and are kept on
 * the host's side from that moment. None of them waits in here for the
 * run's end: a run the room stops has handed over what it made.
 *
 * No more of a line or a result is said than a host keeps
 * (`../most-kept`): what is past that would be cut where it arrives,
 * and a long text costs its length to cross. The cut here is for that
 * cost alone. The keeper trusts none of it and bounds what it reads
 * itself.
 */

import type { RunMade } from '@openheaders/core/scripts/runner';
import { MAX_CONSOLE_ARG_LENGTH, MAX_CONSOLE_ARGS, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH } from '../most-kept';
import type { RoomSaying } from '../protocol';

/** The room's keeper as the inside holds it: one saying in as text, and nothing out. */
export type RoomKeeper = (saying: string) => void;

/** `text`, no longer than `most`. What a script put where a text belongs is said as it is, for the keeper to refuse. */
function cut(text: string, most: number): string {
  return typeof text === 'string' && text.length > most ? text.slice(0, most) : text;
}

/** Where a run's console lines and test results go: each said to `keeper` as it is made. */
export function saidTo(keeper: RoomKeeper): RunMade {
  function say(saying: RoomSaying): void {
    keeper(JSON.stringify(saying));
  }

  return {
    consoleLine(entry) {
      const args = entry.args.slice(0, MAX_CONSOLE_ARGS).map((arg) => cut(arg, MAX_CONSOLE_ARG_LENGTH));
      say({ line: { ...entry, args } });
    },
    assertion(assertion) {
      say({
        test: {
          ...assertion,
          name: cut(assertion.name, MAX_NAME_LENGTH),
          ...(assertion.message === undefined ? {} : { message: cut(assertion.message, MAX_MESSAGE_LENGTH) }),
        },
      });
    },
  };
}
