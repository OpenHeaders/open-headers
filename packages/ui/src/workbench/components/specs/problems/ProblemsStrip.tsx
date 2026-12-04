/**
 * The strip under a text — how many problems the text has, the list of
 * them its counts open above it, and at its right whatever the tab says
 * there. The frame a spec's tab and the rules file's tab both draw.
 *
 * Nothing shows until the first read of the text has landed. A text
 * with no problem says so in the tab's own sentence, once the tab can
 * say it; the list closes with the last problem. Errors and warnings
 * are counted in their colours; a rule's two lighter grades share one
 * quiet count.
 */

import { CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { countSpecProblems, type SpecProblem, type SpecProblemPlace } from '@openheaders/core/spec-problems';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import SpecProblemsList from './SpecProblemsList';

interface ProblemsStripProps {
  /** Null until the text has been read once. */
  problems: readonly SpecProblem[] | null;
  /** What the strip says of a text with no problem; `null` while the tab cannot say it. */
  clean: string | null;
  onReveal: (place: SpecProblemPlace) => void;
  /** The strip's right side. */
  children?: React.ReactNode;
}

const ProblemsStrip: React.FC<ProblemsStripProps> = ({ problems, clean, onReveal, children }) => {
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
        {problems !== null && !hasProblems && clean !== null && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }} data-testid="spec-problems-clean">
            <CheckCircleOutlined style={{ color: token.colorSuccess }} />
            {clean}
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
        {children}
      </div>
    </>
  );
};

export default ProblemsStrip;
