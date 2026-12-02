/**
 * Why a rules file is refused — a closed list of reasons, what each is
 * about, and the line of the rules file it is on.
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

/** A place in a rules file as its keys and indexes from the top. */
export type RulesFilePath = ReadonlyArray<string | number>;

export interface RulesFileRefusal {
  reason: RulesFileRefusalReason;
  about: string | null;
  /** The line of the rules file, counted from 0; `null` for a refusal of the whole text. */
  line: number | null;
}

/** How a part of the check says a refusal, by where in the file it is. */
export type Refuse = (reason: RulesFileRefusalReason, path: RulesFilePath, about?: string) => void;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
