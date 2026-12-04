/**
 * Spec rules — the workspace's rules file: the house rules its specs
 * are checked against. One text a workspace, never one a spec.
 *
 * The text is kept as written. The rules' check reads the text itself
 * and says a refusal by its line, and a person's comments are theirs:
 * a document parsed into fields and written out again would move both.
 * So the record holds the text and nothing read from it.
 */

import * as v from 'valibot';

/**
 * The longest rules text a workspace holds, in characters — the length
 * past which the rules' check refuses a text unread, held here at the
 * document's own doors so one that long is not kept, synced or written.
 */
export const SPEC_RULES_TEXT_MAX_LENGTH = 200_000;

export const SpecRulesSchema = v.object({
  text: v.pipe(v.string(), v.maxLength(SPEC_RULES_TEXT_MAX_LENGTH)),
});
