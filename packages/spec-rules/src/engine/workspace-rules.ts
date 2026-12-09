/**
 * The engine for a workspace's rules file — one engine a rules text,
 * the last one kept. A tab asks after every pause in typing and hands
 * the same rules text each time, so the file is read and its engine
 * made once; another text takes its place.
 *
 * A rules text is a stranger's: it is read by the check
 * (`./rules-file/rules-file`) and nothing else, and one the check
 * refuses makes no engine.
 */

import { Spectral } from '@stoplight/spectral-core';
import type { RulesFileRefusal } from '../rules-file-refusal';
import { createClosedReader } from './reader';
import { readRulesFile } from './rules-file/rules-file';

export type WorkspaceRules = { ok: true; engine: Spectral } | { ok: false; refusals: RulesFileRefusal[] };

let kept: { text: string; rules: WorkspaceRules } | null = null;

function read(text: string): WorkspaceRules {
  const reading = readRulesFile(text);
  if (!reading.ok) return reading;
  const engine = new Spectral({ resolver: createClosedReader() });
  engine.setRuleset(reading.ruleset);
  return { ok: true, engine };
}

/** The engine a rules text makes, or why the text is refused. */
export function workspaceRules(text: string): WorkspaceRules {
  if (kept?.text !== text) kept = { text, rules: read(text) };
  return kept.rules;
}
