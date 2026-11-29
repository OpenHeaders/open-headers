/**
 * The three toggles a text match honours — Match Case, Whole Word,
 * Regex. The search engine compiles a query under them, and every
 * filter input of the devtools panel reads the same shape
 * (`panel/data/text-match`).
 */

export interface TextMatchConfig {
  matchCase: boolean;
  wholeWord: boolean;
  regexMode: boolean;
}

export const DEFAULT_TEXT_MATCH_CONFIG: TextMatchConfig = {
  matchCase: false,
  wholeWord: false,
  regexMode: false,
};
