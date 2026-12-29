/**
 * The text a row of the start page puts in the editor — one rules file,
 * said three ways. Each extends the two built-in sets, which is what a
 * workspace with none of its own is checked against, and holds the same
 * three examples under `rules`: a built-in rule turned off, one graded,
 * and a rule of the workspace's own. A start switches on the examples
 * its row names and leaves the others behind a `#`; the first switches
 * on none, so it reads and changes nothing.
 *
 * Nothing is written until the person saves. The two sets are named as a
 * rules file names them; no other name reads.
 */

export type RulesFileStart = 'built-in' | 'regrade' | 'own-rule';

export const RULES_FILE_STARTS: readonly RulesFileStart[] = ['built-in', 'regrade', 'own-rule'];

export interface RulesFileStarterLine {
  text: string;
  /** A line this start switches on: an example's own line, written without its `#`. */
  on: boolean;
}

const AS_IT_STANDS: Record<RulesFileStart, string> = {
  'built-in': '# As it stands it changes nothing: both built-in sets, as they are.',
  regrade: '# As it stands it turns one built-in rule off and makes one an error.',
  'own-rule': '# As it stands it adds one rule of your own to the built-in sets.',
};

/** A built-in rule turned off, as its line under `rules`. */
export const offExample = (rule: string): string[] => [`${rule}: off`];
/** A built-in rule graded an error, as its line under `rules`. */
export const gradeExample = (rule: string): string[] => [`${rule}: error`];
/** A rule of the workspace's own, as its lines under `rules`. */
export const ownRuleExample = (name: string): string[] => [
  `${name}:`,
  '  description: The API names its owner.',
  '  given: $.info',
  '  severity: warn',
  '  then:',
  '    field: x-owner',
  '    function: truthy',
];

/** The rule each example names in a start's text. */
export const RULES_FILE_EXAMPLE_RULES = { off: 'info-contact', grade: 'operation-description', own: 'api-owner' };

const OFF = offExample(RULES_FILE_EXAMPLE_RULES.off);
const GRADE = gradeExample(RULES_FILE_EXAMPLE_RULES.grade);
const OWN_RULE = ownRuleExample(RULES_FILE_EXAMPLE_RULES.own);

const said = (text: string): RulesFileStarterLine => ({ text, on: false });

/** An example's lines under `rules`: switched on as written, or each behind a `#`. */
function example(lines: readonly string[], on: boolean): RulesFileStarterLine[] {
  return lines.map((line) => ({ text: on ? `  ${line}` : `  # ${line}`, on }));
}

export function rulesFileStarterLines(start: RulesFileStart): RulesFileStarterLine[] {
  return [
    said("# What this workspace's OpenAPI and AsyncAPI specs are checked against."),
    said(AS_IT_STANDS[start]),
    said(''),
    said('# The sets to start from.'),
    said('extends:'),
    said('  - spectral:oas'),
    said('  - spectral:asyncapi'),
    said(''),
    said('# Your changes. An example is switched on by taking its "#" away.'),
    said('rules:'),
    said('  # Turn a built-in rule off.'),
    ...example(OFF, start === 'regrade'),
    said(''),
    said('  # Grade a built-in rule: off, hint, info, warn or error.'),
    ...example(GRADE, start === 'regrade'),
    said(''),
    said('  # A rule of your own: the API names its owner.'),
    ...example(OWN_RULE, start === 'own-rule'),
  ];
}

export function rulesFileStarter(start: RulesFileStart): string {
  return `${rulesFileStarterLines(start)
    .map((line) => line.text)
    .join('\n')}\n`;
}

const STARTERS: ReadonlySet<string> = new Set(RULES_FILE_STARTS.map(rulesFileStarter));

/** Whether a text is a start's own, as its row wrote it. */
export function isRulesFileStarter(text: string): boolean {
  return STARTERS.has(text);
}
