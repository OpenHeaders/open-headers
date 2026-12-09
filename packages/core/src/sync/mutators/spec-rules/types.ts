/**
 * Spec-rules mutator catalog — routing constants.
 *
 * Singleton entity: a workspace holds one rules file or none, addressed
 * by the fixed id `SPEC_RULES_ID`. Its one field is the file's text,
 * written whole — a rules file is one text a person saves, so two saves
 * at once converge on the later one entire, never on a text neither
 * wrote.
 */

/** Routing key carried on every spec-rules mutation envelope. */
export const SPEC_RULES_ENTITY_TYPE = 'spec-rules';

/** Fixed singleton id — a workspace has at most one of these. */
export const SPEC_RULES_ID = 'spec-rules';

/** Field path holding the rules file's text on the singleton. */
export const SPEC_RULES_TEXT_PATH = 'text';
