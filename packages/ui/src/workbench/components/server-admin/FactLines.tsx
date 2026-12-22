/**
 * The facts of an open line, a term a fact: the terms take the room of
 * the longest one, in any language; a value keeps the rest, wraps in it
 * and can be selected.
 */

import { theme } from 'antd';
import { Fragment } from 'react';
import type React from 'react';

export interface Fact {
  /** A word a spec finds the fact by. */
  readonly id: string;
  readonly term: string;
  readonly value: React.ReactNode;
}

const FACTS: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(96px, max-content) minmax(0, 1fr)',
  columnGap: 16,
  rowGap: 4,
  lineHeight: '22px',
};

const FactLines: React.FC<{ facts: readonly Fact[]; testIdOf: (factId: string) => string }> = ({ facts, testIdOf }) => {
  const { token } = theme.useToken();
  return (
    <div style={FACTS}>
      {facts.map((fact) => (
        <Fragment key={fact.id}>
          <span style={{ color: token.colorTextSecondary }}>{fact.term}</span>
          <span
            style={{ color: token.colorText, overflowWrap: 'anywhere', userSelect: 'text' }}
            data-testid={testIdOf(fact.id)}
          >
            {fact.value}
          </span>
        </Fragment>
      ))}
    </div>
  );
};

export default FactLines;
