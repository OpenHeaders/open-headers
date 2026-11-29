/**
 * The rule overview's list, as data: what a rule collection or a rule
 * folder holds at its own level, every rule inside it at any depth with
 * its match and its EFFECTIVE state, and the states and types those
 * rules are of.
 *
 * Built in ONE walk of the container's tree, once per change of the
 * tree, of a rule, or of what is paused or unresolved. A rule's name
 * and match are lower-cased here, so a keystroke in the search costs
 * one `includes` a rule and no allocation.
 *
 * A rule's state is the sidebar's, in the sidebar's order of what stops
 * it: paused from a container above it, then draft (not saved to live,
 * or missing what it needs to run), unresolved (a variable it names
 * resolves to nothing), off — and active when none of them holds.
 *
 * What a rule HOLDS — its action — is not in the model: the search reads
 * it off the UI thread (`use-content-search`) and the list places what
 * comes back ({@link contentMatches}).
 */

import type { ConditionType, Rule, RuleCondition, RuleNode, TreeNode } from '@openheaders/core/types';
import { getActionDetail, isRuleComplete, isRuleDraft } from '@openheaders/core/utils';
import type { SearchFirstHit } from '@openheaders/ui/shared/search';

export type RuleOverviewState = 'active' | 'paused' | 'draft' | 'unresolved' | 'off';

/** The states in the order the list names them: the one that runs, then what stops a rule, first cause first. */
export const RULE_OVERVIEW_STATES: readonly RuleOverviewState[] = ['active', 'paused', 'draft', 'unresolved', 'off'];

export interface OverviewRule {
  uid: string;
  name: string;
  ruleType: string;
  /** The way its mark's arrow points; none for a type that has no direction. */
  direction?: 'request' | 'response';
  state: RuleOverviewState;
  /** What the rule acts on, as it is written. */
  match: string;
  /** The folders between the container and the rule, outermost first; none at the container's own level. */
  folders: readonly string[];
  /** Name and match, lower-cased — what the search reads. */
  haystack: string;
}

export interface OverviewRuleFolder {
  uid: string;
  name: string;
  /** Rules inside it, at any depth. */
  ruleCount: number;
  /** Paused itself or from a container above it. */
  paused: boolean;
}

export type RuleOverviewRow =
  | { kind: 'folder'; folder: OverviewRuleFolder }
  | { kind: 'rule'; rule: OverviewRule }
  /** A rule the search found by what it holds, with where. */
  | { kind: 'hit'; rule: OverviewRule; hit: SearchFirstHit };

export interface RuleOverviewModel {
  /** The container's own level, in the tree's order. */
  level: readonly RuleOverviewRow[];
  /** Every rule inside, at any depth, in the tree's order. */
  rules: readonly OverviewRule[];
  /** Folders inside, at any depth. */
  folderCount: number;
  /** The states the rules are in, each with how many — in {@link RULE_OVERVIEW_STATES}' order. */
  states: readonly { state: RuleOverviewState; count: number }[];
  /** The types the rules are of, each with how many — in the order asked for, an unknown type after them. */
  types: readonly { type: string; count: number }[];
}

export interface RuleOverviewFacts {
  /** The whole rule a tree node stands for; undefined while the rule list has not caught up with the tree. */
  ruleOf: (uid: string) => Rule | undefined;
  /** Every node paused after the markers are resolved over the tree. */
  pausedUids: ReadonlySet<string>;
  /** Rules naming a variable that resolves to nothing. */
  unresolvableUids: ReadonlySet<string>;
  /** A rule's match as the list writes it. */
  matchOf: (rule: Rule) => string;
  /** The order the types are listed in — the create menus'. */
  typeOrder: readonly string[];
}

// ── The match, as text ───────────────────────────────────────────────

/** How the list words a condition that does not say what it is by its values alone. */
export interface MatchWords {
  /** A condition type's name, in a word or two. */
  label: (type: ConditionType) => string;
  /** A domain type's value, as the rule editor calls it. */
  domainType: (value: string) => string;
}

/** Where a rule acts comes first; what it leaves out and the headers it reads come last. */
const MATCH_ORDER: readonly ConditionType[] = [
  'request-domains',
  'url-filter',
  'url-regex',
  'initiator-domains',
  'request-methods',
  'resource-types',
  'domain-type',
  'exclude-request-domains',
  'exclude-initiator-domains',
  'exclude-request-methods',
  'exclude-resource-types',
  'response-header',
  'exclude-response-header',
];

/** Conditions whose values say what they are: a domain, a URL pattern, a verb, a resource type. */
const SELF_EVIDENT: ReadonlySet<ConditionType> = new Set([
  'request-domains',
  'url-filter',
  'url-regex',
  'request-methods',
  'resource-types',
]);

/**
 * A rule's conditions on one line: where it acts first, each condition's
 * values as written, a condition that needs it named in a word or two.
 * A condition with no value yet says nothing.
 */
export function ruleMatchText(conditions: readonly RuleCondition[], words: MatchWords): string {
  const parts: { rank: number; text: string }[] = [];
  for (const condition of conditions) {
    const values = condition.values.filter((value) => value.trim() !== '');
    if (values.length === 0) continue;
    const written =
      condition.type === 'domain-type' ? values.map((value) => words.domainType(value)).join(', ') : values.join(', ');
    const named = condition.headerName ? `${condition.headerName}: ${written}` : written;
    parts.push({
      rank: MATCH_ORDER.indexOf(condition.type),
      text: SELF_EVIDENT.has(condition.type) ? named : `${words.label(condition.type)}: ${named}`,
    });
  }
  // A stable sort: two conditions of one rank keep the order they were written in.
  return parts
    .sort((a, b) => a.rank - b.rank)
    .map((part) => part.text)
    .join(' · ');
}

// ── The model ────────────────────────────────────────────────────────

function stateOf(node: RuleNode, rule: Rule | undefined, facts: RuleOverviewFacts): RuleOverviewState {
  if (facts.pausedUids.has(node.uid)) return 'paused';
  if (rule !== undefined && (isRuleDraft(rule) || !isRuleComplete(rule))) return 'draft';
  if (facts.unresolvableUids.has(node.uid)) return 'unresolved';
  if (!node.enabled) return 'off';
  return 'active';
}

export function buildRuleOverviewModel(nodes: readonly TreeNode[], facts: RuleOverviewFacts): RuleOverviewModel {
  const rules: OverviewRule[] = [];
  const stateCounts = new Map<RuleOverviewState, number>();
  const typeCounts = new Map<string, number>();
  let folderCount = 0;

  const collect = (node: RuleNode, folders: readonly string[]): OverviewRule => {
    const whole = facts.ruleOf(node.uid);
    const state = stateOf(node, whole, facts);
    const match = whole === undefined ? '' : facts.matchOf(whole);
    const rule: OverviewRule = {
      uid: node.uid,
      name: node.name,
      ruleType: node.ruleType,
      direction: whole === undefined ? undefined : getActionDetail(whole).direction,
      state,
      match,
      folders,
      haystack: `${node.name}\n${match}`.toLowerCase(),
    };
    rules.push(rule);
    stateCounts.set(state, (stateCounts.get(state) ?? 0) + 1);
    typeCounts.set(node.ruleType, (typeCounts.get(node.ruleType) ?? 0) + 1);
    return rule;
  };

  const walk = (children: readonly TreeNode[], folders: readonly string[]): void => {
    for (const node of children) {
      if (node.type === 'folder') {
        folderCount += 1;
        walk(node.children, [...folders, node.name]);
      } else if (node.type === 'rule') {
        collect(node, folders);
      }
    }
  };

  const level: RuleOverviewRow[] = [];
  for (const node of nodes) {
    if (node.type === 'folder') {
      folderCount += 1;
      const before = rules.length;
      walk(node.children, [node.name]);
      level.push({
        kind: 'folder',
        folder: {
          uid: node.uid,
          name: node.name,
          ruleCount: rules.length - before,
          paused: facts.pausedUids.has(node.uid),
        },
      });
    } else if (node.type === 'rule') {
      level.push({ kind: 'rule', rule: collect(node, []) });
    }
  }

  const states = RULE_OVERVIEW_STATES.flatMap((state) => {
    const count = stateCounts.get(state);
    return count === undefined ? [] : [{ state, count }];
  });
  const listed = facts.typeOrder.filter((type) => typeCounts.has(type));
  const unlisted = [...typeCounts.keys()].filter((type) => !facts.typeOrder.includes(type)).sort();
  const types = [...listed, ...unlisted].map((type) => ({ type, count: typeCounts.get(type) ?? 0 }));

  return { level, rules, folderCount, states, types };
}

/**
 * The rules a search, a set of types and a set of states leave, in the
 * tree's order. An empty set leaves every type, or every state; a type
 * and a state together leave the rules that are both.
 */
export function matchingRules(
  rules: readonly OverviewRule[],
  query: string,
  types: ReadonlySet<string>,
  states: ReadonlySet<RuleOverviewState>,
): OverviewRule[] {
  const needle = query.trim().toLowerCase();
  const out: OverviewRule[] = [];
  for (const rule of rules) {
    if (types.size > 0 && !types.has(rule.ruleType)) continue;
    if (states.size > 0 && !states.has(rule.state)) continue;
    if (needle !== '' && !rule.haystack.includes(needle)) continue;
    out.push(rule);
  }
  return out;
}

/**
 * The rules a search found by what they hold alone, in the tree's order
 * — the rows that stand after {@link matchingRules}'. A rule its name or
 * its match already answers for is not among them: it keeps its match.
 */
export function contentMatches(
  rules: readonly OverviewRule[],
  query: string,
  types: ReadonlySet<string>,
  states: ReadonlySet<RuleOverviewState>,
  hits: ReadonlyMap<string, SearchFirstHit>,
): RuleOverviewRow[] {
  const out: RuleOverviewRow[] = [];
  if (hits.size === 0) return out;
  const needle = query.trim().toLowerCase();
  for (const rule of rules) {
    const hit = hits.get(rule.uid);
    if (hit === undefined) continue;
    if (types.size > 0 && !types.has(rule.ruleType)) continue;
    if (states.size > 0 && !states.has(rule.state)) continue;
    if (rule.haystack.includes(needle)) continue;
    out.push({ kind: 'hit', rule, hit });
  }
  return out;
}
