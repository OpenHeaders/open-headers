/**
 * The host's runner of a spec's rules — the seam between a page that
 * shows a spec's problems and whatever its host checks a text with. A
 * host that runs the rules installs one runner at boot; a page reads
 * it and, where there is none, shows the problems its own readers find
 * and no more.
 *
 * A check is asked with the text, its format and the workspace's rules
 * file as text (`null` where the workspace has none). It answers one of
 * four ways, and none of them throws: the findings, with how the check
 * stood to the rules file; a failure, in one sentence; that the rules
 * were given up on this text (they did not finish in the time a host
 * allows, and are not asked again for the same text under the same
 * rules until a person asks); or that a newer text took this one's
 * place before its turn came.
 *
 * A check names its asker — a tab that shows one spec. A host runs one
 * check at a time and holds one waiting text an asker: a newer text
 * takes the place of the same asker's waiting one and of no other's, so
 * a tab that types on is never queued behind its own older texts and
 * never loses its turn to another tab.
 */

import type { RuledFormat, RuleFinding } from './finding';
import type { RulesFileStanding } from './rules-file-refusal';

export type RulesCheckOutcome =
  | {
      kind: 'findings';
      findings: RuleFinding[];
      /** Findings past the most a page holds, counted and not kept. */
      leftOut: number;
      rulesFile: RulesFileStanding;
    }
  | { kind: 'failed'; error: string }
  | { kind: 'gave-up' }
  | { kind: 'superseded' };

export interface SpecRulesHost {
  check(asker: string, text: string, format: RuledFormat, rules: string | null): Promise<RulesCheckOutcome>;
  /** A person asked: check a text again though the rules were given up on it. */
  checkAgain(asker: string, text: string, format: RuledFormat, rules: string | null): Promise<RulesCheckOutcome>;
}

let installed: SpecRulesHost | null = null;

/** Install (or replace) the host's runner; `null` takes it away. */
export function installSpecRulesHost(host: SpecRulesHost | null): void {
  installed = host;
}

export function getSpecRulesHost(): SpecRulesHost | null {
  return installed;
}
