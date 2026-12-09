/**
 * The rules' room of this `oh` — itself, started again with the word
 * its entry answers as the room (`../self-start`, `../rules-room-word`).
 * A check is given 60 s (the specs UX plan, the ruling of S5d): a room
 * with no answer by then is ended and the rules are given up on the
 * text. Every end `oh` hears while the room goes ends it at once, and
 * the command then ends as that signal's (`../stop`).
 *
 * The wall itself — an emptied environment, the ask alone on the room's
 * input, the most a host takes back — is the rules unit's
 * (`node/rules-process-client`).
 */

import { checkInRulesProcess, type RulesProcess } from '@openheaders/spec-rules/node/rules-process-client';
import { RULES_ROOM_WORD } from '../rules-room-word';
import { selfStart } from '../self-start';
import { stoppable } from '../stop';
import type { RulesAsk } from './check';

export const RULES_GIVE_UP_AFTER_MS = 60_000;

export function ownRulesRoom(stop: AbortSignal): RulesProcess {
  const { command, args } = selfStart(RULES_ROOM_WORD);
  return { command, args, giveUpAfterMs: RULES_GIVE_UP_AFTER_MS, stop };
}

/** The rules asked of a text in this `oh`'s own room, with the rules file the check is made with as text, or none. */
export const askOwnRulesRoom: RulesAsk = (text, format, rules) =>
  stoppable((stop) => checkInRulesProcess(ownRulesRoom(stop), text, format, rules));
