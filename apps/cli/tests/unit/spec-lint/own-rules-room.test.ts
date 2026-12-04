/**
 * The rules' room of this `oh`: itself started with the room's word, a
 * check given 60 s, and the command's own stop handed to the room so
 * that every end `oh` hears ends it.
 */

import { describe, expect, it } from 'vitest';
import { RULES_ROOM_WORD } from '../../../src/rules-room-word';
import { selfStart } from '../../../src/self-start';
import { ownRulesRoom, RULES_GIVE_UP_AFTER_MS } from '../../../src/spec-lint/own-rules-room';

describe('ownRulesRoom', () => {
  it('starts this build again with the word its entry answers as the room', () => {
    const { command, args } = ownRulesRoom(new AbortController().signal);
    expect({ command, args }).toEqual(selfStart(RULES_ROOM_WORD));
    expect(args.at(-1)).toBe('__rules-room');
  });

  it('gives a check 60 s', () => {
    expect(RULES_GIVE_UP_AFTER_MS).toBe(60_000);
    expect(ownRulesRoom(new AbortController().signal).giveUpAfterMs).toBe(60_000);
  });

  it("hands the room the command's own stop", () => {
    const stopping = new AbortController();
    expect(ownRulesRoom(stopping.signal).stop).toBe(stopping.signal);
  });
});
