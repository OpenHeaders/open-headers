/**
 * The strip under a spec's text — the frame every strip draws
 * (`ProblemsStrip`: the counts and the list they open), with a spec's
 * own two sayings: that a text with no problem has none, once the
 * rules, where they run, have answered; and at its right what the rules
 * say of the text (`SpecRulesLine`).
 */

import type { SpecProblem, SpecProblemPlace } from '@openheaders/core/spec-problems';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ProblemsStrip from './ProblemsStrip';
import SpecRulesLine from './SpecRulesLine';
import { rulesLeaveNothingOpen, type SpecRulesStanding } from './spec-rules-standing';

interface SpecProblemsStripProps {
  /** Null until the text has been read once. */
  problems: readonly SpecProblem[] | null;
  /** How the text stands to the rules on this host. */
  rules: SpecRulesStanding;
  /** A person asked for the rules again. */
  onCheckAgain: () => void;
  onReveal: (place: SpecProblemPlace) => void;
}

const SpecProblemsStrip: React.FC<SpecProblemsStripProps> = ({ problems, rules, onCheckAgain, onReveal }) => {
  const t = useT();
  return (
    <ProblemsStrip
      problems={problems}
      clean={rulesLeaveNothingOpen(rules) ? t('workbench.editors.spec.validation.clean') : null}
      onReveal={onReveal}
    >
      {problems !== null && <SpecRulesLine standing={rules} onCheckAgain={onCheckAgain} />}
    </ProblemsStrip>
  );
};

export default SpecProblemsStrip;
