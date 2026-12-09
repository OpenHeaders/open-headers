/**
 * Spec-rules mutators — the two gestures on the workspace's rules file.
 *
 * `setSpecRulesText` writes the whole text (a first save and every
 * later one are the same write); `removeSpecRules` unsets it, which is
 * a workspace with no rules file. A save after a removal is the newer
 * write and the file is back.
 *
 * No side effects: the text is read where a spec is checked, at the
 * time it is checked — there is no cache to flush on any host.
 */

import type { MutatorContext, MutatorIntent } from '../types';
import { mintBatch } from './envelope';
import { SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID, SPEC_RULES_TEXT_PATH } from './types';

export interface SetSpecRulesTextArgs {
  /** The rules file's text as written. Its length is held at the document's doors, not here. */
  text: string;
}

export function setSpecRulesText(ctx: MutatorContext, args: SetSpecRulesTextArgs): MutatorIntent {
  return {
    batch: mintBatch(ctx, [
      {
        kind: 'setField',
        type: SPEC_RULES_ENTITY_TYPE,
        id: SPEC_RULES_ID,
        path: SPEC_RULES_TEXT_PATH,
        value: args.text,
      },
    ]),
    sideEffects: [],
  };
}

export function removeSpecRules(ctx: MutatorContext): MutatorIntent {
  return {
    batch: mintBatch(ctx, [
      {
        kind: 'unsetField',
        type: SPEC_RULES_ENTITY_TYPE,
        id: SPEC_RULES_ID,
        path: SPEC_RULES_TEXT_PATH,
      },
    ]),
    sideEffects: [],
  };
}
