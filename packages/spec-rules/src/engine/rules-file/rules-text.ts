/**
 * A rules file's text, read — the value it holds and the line of any
 * place in it. The engine's own parser reads it, the one that reads a
 * spec's text, so YAML and JSON both read and a place has its line.
 *
 * A text longer than a rules file may be, or one that unfolds to more
 * places than one may hold, is not handed to that parser at all: it
 * unfolds every alias and has no bound of its own.
 */

import { Document } from '@stoplight/spectral-core';
import { Yaml } from '@stoplight/spectral-parsers';
import { RULE_GRADES } from '../../finding';
import type { RulesFileRefusal } from '../../rules-file-refusal';
import { unfoldsPast } from '../unfolded-size';
import type { RulesFilePath } from './refusal';

/** Many times the longest rules file a person writes. */
export const MAX_RULES_TEXT_LENGTH = 200_000;
/** More places than any rules file a person writes holds, its aliases unfolded. */
export const MAX_RULES_FILE_PLACES = 20_000;

export interface RulesText {
  data: unknown;
  /** The line a place is on, or the nearest place above it that the text holds. */
  lineOf(path: RulesFilePath): number | null;
}

export type RulesTextReading = { ok: true; read: RulesText } | { ok: false; refusal: RulesFileRefusal };

export function readRulesText(text: string): RulesTextReading {
  if (text.length > MAX_RULES_TEXT_LENGTH || unfoldsPast(text, MAX_RULES_FILE_PLACES)) {
    return { ok: false, refusal: { reason: 'too-large', about: null, line: null } };
  }
  const document = new Document(text, Yaml);
  const fault = document.diagnostics.find((diagnostic) => RULE_GRADES[diagnostic.severity] === 'error');
  if (fault !== undefined) {
    return { ok: false, refusal: { reason: 'unreadable', about: fault.message, line: fault.range.start.line } };
  }
  return {
    ok: true,
    read: {
      data: document.data,
      lineOf: (path) => document.getRangeForJsonPath([...path], true)?.start.line ?? null,
    },
  };
}
