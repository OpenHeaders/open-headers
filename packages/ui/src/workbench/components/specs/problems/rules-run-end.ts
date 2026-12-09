/**
 * An ask of the rules that brought no answer, as a strip says it — the
 * three standings a spec's tab and the rules file's tab share: the rules
 * did not finish, they could not run, or a person's ask is out. The
 * first two offer the press that asks again.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';

export type RulesRunStanding = { kind: 'gave-up' } | { kind: 'failed'; error: string } | { kind: 'asked-again' };

/** A failure's sentence can run over lines; the strip keeps the first. */
function firstLine(text: string): string {
  const end = text.indexOf('\n');
  return end === -1 ? text : text.slice(0, end);
}

export function rulesRunSentence(t: Translate, standing: RulesRunStanding): string {
  switch (standing.kind) {
    case 'gave-up':
      return t('workbench.editors.spec.rules.gaveUp');
    case 'failed':
      return t('workbench.editors.spec.rules.failed', { reason: firstLine(standing.error) });
    case 'asked-again':
      return t('workbench.editors.spec.rules.checking');
  }
}

/** Whether a standing offers the press that asks again. */
export function offersAskAgain(kind: string): boolean {
  return kind === 'gave-up' || kind === 'failed';
}
