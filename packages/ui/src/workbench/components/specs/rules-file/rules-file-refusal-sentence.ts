/**
 * Why a rules file is refused, said to a person — one sentence a reason,
 * in the person's language.
 *
 * What a refusal is about is a stranger's word: a key or a name out of
 * the rules file is quoted in the sentence; the parser's and the
 * engine's own sentences are shown as they came, as a spec's problems
 * are; a `given`'s finer reason is one of the reader's words, each with
 * a sentence of its own, and a word this page does not know falls back
 * to the plain sentence for a `given`. A reason that should name
 * something and names nothing is said without the name.
 */

import type { RulesFileRefusalReason } from '@openheaders/spec-rules/rules-file-refusal';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

/** The mark of a part the engine would evaluate, as a rules file would write it. */
const EVALUATED_MARK = '#{{';

/** A `given`'s finer reasons, by the reader's own words for them. */
const GIVEN_SENTENCE_KEYS = {
  'no-root': 'workbench.editors.spec.rulesFile.refusal.given.noRoot',
  'too-long': 'workbench.editors.spec.rulesFile.refusal.given.tooLong',
  'unknown-step': 'workbench.editors.spec.rulesFile.refusal.given.unknownStep',
  'open-name': 'workbench.editors.spec.rulesFile.refusal.given.openName',
  unclosed: 'workbench.editors.spec.rulesFile.refusal.given.unclosed',
  call: 'workbench.editors.spec.rulesFile.refusal.given.call',
  'computed-member': 'workbench.editors.spec.rulesFile.refusal.given.computedMember',
  'refused-name': 'workbench.editors.spec.rulesFile.refusal.given.refusedName',
  'unknown-word': 'workbench.editors.spec.rulesFile.refusal.given.unknownWord',
  'too-deep': 'workbench.editors.spec.rulesFile.refusal.given.tooDeep',
} as const;

function isGivenReason(word: string): word is keyof typeof GIVEN_SENTENCE_KEYS {
  return Object.hasOwn(GIVEN_SENTENCE_KEYS, word);
}

export function rulesFileRefusalSentence(t: Translate, reason: RulesFileRefusalReason, about: string | null): string {
  switch (reason) {
    case 'too-large':
      return t('workbench.editors.spec.rulesFile.refusal.tooLarge');
    case 'unreadable':
      return about ?? t('workbench.editors.spec.rulesFile.refusal.unreadable');
    case 'not-a-rules-file':
      return t('workbench.editors.spec.rulesFile.refusal.notARulesFile');
    case 'unknown-key':
      return about === null
        ? t('workbench.editors.spec.rulesFile.refusal.unnamed')
        : t('workbench.editors.spec.rulesFile.refusal.unknownKey', { name: about });
    case 'unknown-set':
      return about === null
        ? t('workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed')
        : t('workbench.editors.spec.rulesFile.refusal.unknownSet', { name: about });
    case 'rule-name':
      return about === null
        ? t('workbench.editors.spec.rulesFile.refusal.unnamed')
        : t('workbench.editors.spec.rulesFile.refusal.ruleName', { name: about });
    case 'unknown-rule':
      return about === null
        ? t('workbench.editors.spec.rulesFile.refusal.unnamed')
        : t('workbench.editors.spec.rulesFile.refusal.unknownRule', { name: about });
    case 'unknown-function':
      return about === null
        ? t('workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed')
        : t('workbench.editors.spec.rulesFile.refusal.unknownFunction', { name: about });
    case 'evaluated-text':
      return t('workbench.editors.spec.rulesFile.refusal.evaluatedText', { mark: EVALUATED_MARK });
    case 'field-as-path':
      return t('workbench.editors.spec.rulesFile.refusal.fieldAsPath');
    case 'given':
      return t(
        about !== null && isGivenReason(about)
          ? GIVEN_SENTENCE_KEYS[about]
          : 'workbench.editors.spec.rulesFile.refusal.given.other',
      );
    case 'engine':
      return about ?? t('workbench.editors.spec.rulesFile.refusal.engine');
  }
}
