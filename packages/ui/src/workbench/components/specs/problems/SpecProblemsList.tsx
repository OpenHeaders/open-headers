/**
 * The list of a spec's problems — a row a problem: its mark, the rule
 * that found it, its sentence and the line it is on. A row with a place
 * moves the caret there; a problem of the whole document is a plain
 * row. The rule column is drawn only when a rule found one of the
 * problems; a problem of the app's own readers leaves its cell empty.
 */

import { type SpecProblem, type SpecProblemPlace, specProblemRule } from '@openheaders/core/spec-problems';
import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import SpecProblemMark from './SpecProblemMark';

interface SpecProblemsListProps {
  problems: readonly SpecProblem[];
  onReveal: (place: SpecProblemPlace) => void;
}

/** A parser's sentence can carry the lines around its spot; the row keeps the sentence. */
function headline(message: string): string {
  const end = message.indexOf('\n');
  return end === -1 ? message : message.slice(0, end);
}

const SpecProblemsList: React.FC<SpecProblemsListProps> = ({ problems, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const ruled = problems.some((problem) => specProblemRule(problem) !== null);
  return (
    <div
      className={ruled ? 'oh-spec-problems-list oh-spec-problems-list-ruled' : 'oh-spec-problems-list'}
      style={{ borderTop: `1px solid ${token.colorBorderSecondary}` }}
      data-testid="spec-problems-list"
    >
      {problems.map((problem, index) => {
        const { place } = problem;
        const cells = (
          <>
            <SpecProblemMark severity={problem.severity} />
            {ruled && (
              <span
                className="oh-spec-problem-rule"
                style={{ color: token.colorTextSecondary }}
                data-testid="spec-problem-rule"
              >
                {specProblemRule(problem)}
              </span>
            )}
            <span style={{ overflowWrap: 'anywhere' }}>{headline(problem.message)}</span>
            {place !== null && (
              <span
                className="oh-spec-problem-line"
                style={{ color: token.colorTextTertiary }}
                data-testid="spec-problem-line"
              >
                {t('workbench.editors.spec.problems.line', { line: place.line })}
              </span>
            )}
          </>
        );
        // A text has no stable identity for one of its problems; the list is redrawn whole at each read.
        const key = `${index}:${problem.message}`;
        return place !== null ? (
          <button
            key={key}
            type="button"
            className="oh-spec-problem-row"
            onClick={() => onReveal(place)}
            data-testid="spec-problem-row"
          >
            {cells}
          </button>
        ) : (
          <div key={key} className="oh-spec-problem-row" data-testid="spec-problem-row">
            {cells}
          </div>
        );
      })}
    </div>
  );
};

export default SpecProblemsList;
