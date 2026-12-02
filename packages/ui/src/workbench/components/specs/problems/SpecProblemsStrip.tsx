/**
 * The strip under a spec's text — how many problems the text has, the
 * list of them its counts open above it, and at its right what the
 * rules say of the text (`SpecRulesLine`).
 *
 * Nothing shows until the first read of the text has landed. A text
 * with no problem says so once the rules, where they run, have
 * answered; the list closes with the last problem. Errors and warnings
 * are counted in their colours; a rule's two lighter grades share one
 * quiet count.
 */

import { CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import SpecProblemsList from './SpecProblemsList';
import SpecRulesLine from './SpecRulesLine';
import { countSpecProblems, type SpecProblem, type SpecProblemPlace } from './spec-problem';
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
  const { token } = theme.useToken();
  const t = useT();
  const [listWanted, setListWanted] = useState(false);

  const errorCount = problems === null ? 0 : countSpecProblems(problems, 'error');
  const warningCount = problems === null ? 0 : countSpecProblems(problems, 'warning');
  const hintCount =
    problems === null ? 0 : countSpecProblems(problems, 'information') + countSpecProblems(problems, 'hint');
  const hasProblems = problems !== null && problems.length > 0;
  // A list left open closes with the last problem and stays closed: the
  // next half-typed line must not push the text up.
  if (listWanted && problems !== null && !hasProblems) setListWanted(false);
  const listOpen = listWanted && hasProblems;
  const toggleList = () => setListWanted(!listOpen);

  return (
    <>
      {listOpen && <SpecProblemsList problems={problems} onReveal={onReveal} />}
      <div
        className="oh-spec-problems-strip"
        style={{ borderTop: `1px solid ${token.colorBorderSecondary}`, color: token.colorTextTertiary }}
      >
        {problems !== null && !hasProblems && rulesLeaveNothingOpen(rules) && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }} data-testid="spec-problems-clean">
            <CheckCircleOutlined style={{ color: token.colorSuccess }} />
            {t('workbench.editors.spec.validation.clean')}
          </span>
        )}
        {errorCount > 0 && (
          <button
            type="button"
            className="oh-spec-problems-count"
            style={{ color: token.colorError }}
            aria-expanded={listOpen}
            onClick={toggleList}
            data-testid="spec-problems-errors"
          >
            <CloseCircleOutlined />
            {t('workbench.editors.spec.validation.errors', { count: errorCount })}
          </button>
        )}
        {warningCount > 0 && (
          <button
            type="button"
            className="oh-spec-problems-count"
            style={{ color: token.colorWarning }}
            aria-expanded={listOpen}
            onClick={toggleList}
            data-testid="spec-problems-warnings"
          >
            <WarningOutlined />
            {t('workbench.editors.spec.validation.warnings', { count: warningCount })}
          </button>
        )}
        {hintCount > 0 && (
          <button
            type="button"
            className="oh-spec-problems-count"
            style={{ color: 'inherit' }}
            aria-expanded={listOpen}
            onClick={toggleList}
            data-testid="spec-problems-hints"
          >
            <InfoCircleOutlined />
            {t('workbench.editors.spec.validation.hints', { count: hintCount })}
          </button>
        )}
        {problems !== null && <SpecRulesLine standing={rules} onCheckAgain={onCheckAgain} />}
      </div>
    </>
  );
};

export default SpecProblemsStrip;
