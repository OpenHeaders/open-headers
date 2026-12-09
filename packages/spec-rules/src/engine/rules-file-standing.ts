/**
 * How a rules file stands by itself — the reading a text's check does
 * first (`./rules-file/rules-file`), with no text to check after it. One
 * reading for both, so what is said of a rules file alone and what a
 * check says of it beside its findings are never two answers.
 *
 * It makes no engine: the text may be one a person is still writing, and
 * the engine kept for the workspace's own rules file
 * (`./workspace-rules`) stays where it is.
 */

import type { GivenRulesFileStanding } from '../rules-file-refusal';
import { readRulesFile } from './rules-file/rules-file';

export function rulesFileStanding(rules: string): GivenRulesFileStanding {
  const reading = readRulesFile(rules);
  return reading.ok ? { kind: 'read' } : { kind: 'refused', refusals: reading.refusals };
}
