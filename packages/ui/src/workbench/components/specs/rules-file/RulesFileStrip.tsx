/**
 * The strip under the rules file's text — the frame every strip draws
 * (`ProblemsStrip`), with the rules file's own sayings: that the file
 * reads; how many refusals it has, as the count that opens their list;
 * and at its right that a rules file is checked on another browser, that
 * the reading did not finish or could not run (with the press that asks
 * again), or that a person's ask is out.
 *
 * A host that neither reads a rules file nor says where one is read
 * draws no strip. Nothing is said while the first answer is out.
 */

import type { SpecProblem, SpecProblemPlace } from '@openheaders/core/spec-problems';
import type React from 'react';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import ProblemsStrip from '../problems/ProblemsStrip';
import RulesLine from '../problems/RulesLine';
import { offersAskAgain, rulesRunSentence } from '../problems/rules-run-end';
import type { RulesFileCheckStanding } from './rules-file-check-standing';

const NO_PROBLEMS: readonly SpecProblem[] = [];

interface RulesFileStripProps {
  standing: RulesFileCheckStanding;
  /** The refusals of a refused text, as problems; none otherwise. */
  problems: readonly SpecProblem[];
  /** A person asked for the reading again. */
  onCheckAgain: () => void;
  onReveal: (place: SpecProblemPlace) => void;
}

/** What the strip's right side says; `null` where it says nothing. */
function lineOf(t: Translate, standing: RulesFileCheckStanding): string | null {
  switch (standing.kind) {
    case 'elsewhere':
      return t('workbench.editors.spec.rulesFile.elsewhere');
    case 'gave-up':
    case 'failed':
    case 'asked-again':
      return rulesRunSentence(t, standing);
    default:
      return null;
  }
}

const RulesFileStrip: React.FC<RulesFileStripProps> = ({ standing, problems, onCheckAgain, onReveal }) => {
  const t = useT();
  if (standing.kind === 'none') return null;
  const line = lineOf(t, standing);

  return (
    <ProblemsStrip
      problems={standing.kind === 'refused' ? problems : NO_PROBLEMS}
      clean={standing.kind === 'read' ? t('workbench.editors.spec.rulesFile.reads') : null}
      onReveal={onReveal}
    >
      {line !== null && (
        <RulesLine sentence={line} onCheckAgain={offersAskAgain(standing.kind) ? onCheckAgain : null} />
      )}
    </ProblemsStrip>
  );
};

export default RulesFileStrip;
