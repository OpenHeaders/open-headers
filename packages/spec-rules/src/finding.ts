/**
 * A rule's finding — the one shape that leaves the rules' room: which
 * rule spoke, how grave it is, its sentence, and where in the text.
 *
 * Plain data and nothing else. A finding crosses a wall as a message
 * and is checked on the far side (`./received-findings`) before a page
 * draws it, so it holds nothing a check could not read.
 */

/** The engine's four grades, gravest first. */
export const RULE_GRADES = ['error', 'warning', 'information', 'hint'] as const;

export type RuleGrade = (typeof RULE_GRADES)[number];

/** A spot in a text: its line and the character in that line, both counted from 0. */
export interface TextSpot {
  line: number;
  character: number;
}

export interface TextSpan {
  start: TextSpot;
  end: TextSpot;
}

export interface RuleFinding {
  /** The rule's name in its ruleset. */
  rule: string;
  grade: RuleGrade;
  message: string;
  /** Where in the text the finding is; `null` for a finding of the whole document. */
  span: TextSpan | null;
}

/** The spec formats that have a built-in set of rules. */
export const RULED_FORMATS = ['openapi', 'asyncapi'] as const;

export type RuledFormat = (typeof RULED_FORMATS)[number];
