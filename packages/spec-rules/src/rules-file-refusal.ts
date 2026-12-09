/**
 * Why a workspace's rules file is refused, and how a check stood to the
 * file — plain data that leaves the rules' room beside the findings and
 * is checked on the far side (`./received-rules-file`) before a page
 * holds it.
 *
 * A reason is a fact for whoever shows it: the page and the command
 * line each say it in their own words. Only the engine's own refusal
 * carries a sentence, the engine's, as its findings do.
 */

export const RULES_FILE_REFUSALS = [
  /** The text, or what it unfolds to, is larger than a rules file may be. */
  'too-large',
  /** The text does not read as YAML or JSON. */
  'unreadable',
  /** The text is no rules file: not a map, or one with neither rules nor sets it extends. */
  'not-a-rules-file',
  /** A key a rules file may not hold; `about` is the key. */
  'unknown-key',
  /** `extends` names a set that is not built in; `about` is the name. */
  'unknown-set',
  /** A rule's name is not one a rule may have; `about` is the name. */
  'rule-name',
  /** A rule is switched or regraded that no extended set holds; `about` is the rule. */
  'unknown-rule',
  /** A rule's `then` names a function that is none of the engine's; `about` is the name. */
  'unknown-function',
  /** A text holds the mark of a part the engine would evaluate. */
  'evaluated-text',
  /** A rule's `field` is written as a path. */
  'field-as-path',
  /** A rule's `given` is outside what a rules file may write; `about` is the reader's reason. */
  'given',
  /** The engine's own check of a ruleset refused it; `about` is the engine's sentence. */
  'engine',
] as const;

export type RulesFileRefusalReason = (typeof RULES_FILE_REFUSALS)[number];

export interface RulesFileRefusal {
  reason: RulesFileRefusalReason;
  about: string | null;
  /** The line of the rules file, counted from 0; `null` for a refusal of the whole text. */
  line: number | null;
}

/**
 * How a check stood to the workspace's rules file:
 *
 * - `none` — no rules file was given: the built-in rules checked the text;
 * - `read` — the rules file's own rules checked the text;
 * - `refused` — the rules file was refused, each reason on its line, and
 *   the built-in rules checked the text in its place.
 */
export type RulesFileStanding = { kind: 'none' } | { kind: 'read' } | { kind: 'refused'; refusals: RulesFileRefusal[] };

/** How a rules file stands when it is asked about by itself: there is one, so it is read or refused. */
export type GivenRulesFileStanding = Exclude<RulesFileStanding, { kind: 'none' }>;
