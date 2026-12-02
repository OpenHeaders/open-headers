/**
 * The strip under a spec's text — how many problems the text has, and
 * the list of them its counts open above it.
 *
 * Nothing shows until the first read of the text has landed. A text
 * with no problem says so; the list closes with the last problem.
 */

import { CheckCircleOutlined, CloseCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import SpecProblemsList from './SpecProblemsList';
import { countSpecProblems, type SpecProblem, type SpecProblemPlace } from './spec-problem';

interface SpecProblemsStripProps {
  /** Null until the text has been read once. */
  problems: readonly SpecProblem[] | null;
  onReveal: (place: SpecProblemPlace) => void;
}

const SpecProblemsStrip: React.FC<SpecProblemsStripProps> = ({ problems, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [listWanted, setListWanted] = useState(false);

  const errorCount = problems === null ? 0 : countSpecProblems(problems, 'error');
  const warningCount = problems === null ? 0 : countSpecProblems(problems, 'warning');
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
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '3px 12px',
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          fontSize: 11,
          color: token.colorTextTertiary,
          flexShrink: 0,
        }}
      >
        {problems !== null && problems.length === 0 && (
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
      </div>
    </>
  );
};

export default SpecProblemsStrip;
