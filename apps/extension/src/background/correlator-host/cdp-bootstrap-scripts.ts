/**
 * The page's script and the rules a page acts by, as CDP document-bootstrap
 * sources (Phase E1b) — the delivery twin of {@link compileFetchPatterns}'s
 * network realization.
 *
 * `compileFetchPatterns` turns the Fetch-realizable rules into `Fetch.enable`
 * patterns; this turns the COMPLEMENT, gated by {@link isBootstrapEligible},
 * into `Page.addScriptToEvaluateOnNewDocument` sources, which run BEFORE any
 * script of the page instead of racing it on `webNavigation.onCommitted`. These
 * sources outlive one page, as a list does: what a rule asks of the page is
 * judged in it. The list `inject-manager` gives the page on commit stands in for
 * this one.
 *
 * The output is consumed by `reconcileTabControl` (E1a), which diffs it by the
 * stable `key`: an edit replaces the list and leaves the page's script alone.
 */

import type { Rule } from '@openheaders/core/types';
import { isBootstrapEligible } from '@openheaders/core/utils';
import type { CdpBootstrapScript } from '@openheaders/oracle/correlator-cdp';
import {
  compilePageBlocks,
  compilePageRule,
  compilePageRuleList,
  renderPageRuleSources,
} from '@openheaders/rule-engine/page-rules';

/**
 * `rules` is the tab's full effective set, block rules included; `pageScript`
 * the text of the page's script, empty until it has been read. `[]` when no
 * rule acts in a page. Where the network layer has all that do, a page is told
 * it has no rules: else it would start from the copy on disk, and they would
 * act twice.
 */
export function compileBootstrapScripts(rules: readonly Rule[], pageScript: string): CdpBootstrapScript[] {
  if (pageScript === '') return [];
  const list = compilePageRuleList(rules.filter(isBootstrapEligible), {
    blocks: compilePageBlocks(rules),
    debugged: true,
  });
  const startsFromCopy = rules.some((rule) => compilePageRule(rule) !== null);
  return list.rules.length > 0 || startsFromCopy ? renderPageRuleSources(pageScript, list) : [];
}
