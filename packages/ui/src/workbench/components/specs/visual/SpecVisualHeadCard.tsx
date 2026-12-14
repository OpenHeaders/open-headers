/**
 * SpecVisualHeadCard — a card of the head of a spec's page: a frame of
 * its own with a heading, and under it what the card holds. What ends
 * the heading's line is its holder's to say — the Add of what it lists
 * — and a card that folds has there the press a card's own sections
 * fold by, its caret at the line's end. A folded card keeps what it
 * holds, out of sight.
 */

import { CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import '../../panels/spec-preview/spec-card.css';

interface SpecVisualHeadCardProps {
  heading: string;
  /** The outline key the heading is asked for by, where it is one a sidebar row leads to. */
  outlineKey?: string;
  /** What ends the heading's line. */
  end?: React.ReactNode;
  /** The card folds at its heading. */
  folds?: boolean;
  testId: string;
  children: React.ReactNode;
}

const SpecVisualHeadCard: React.FC<SpecVisualHeadCardProps> = ({
  heading,
  outlineKey,
  end,
  folds = false,
  testId,
  children,
}) => {
  const { token } = theme.useToken();
  const [open, setOpen] = useState(true);
  const Caret = open ? CaretDownOutlined : CaretRightOutlined;
  return (
    <div
      style={{ minWidth: 0, border: `1px solid ${token.colorSplit}`, borderRadius: 8, padding: '4px 14px 6px' }}
      data-testid={testId}
    >
      <section className="oh-spec-card-headed" style={{ marginTop: 0 }} data-folded={folds ? !open : undefined}>
        <div
          className="oh-spec-card-head"
          // The frame is the card's edge: its heading stands over no rule.
          style={{ alignItems: 'baseline', gap: 6, borderBottom: 0 }}
          data-part-key={outlineKey}
          data-testid="spec-visual-head-card-heading"
        >
          <span style={{ overflowWrap: 'anywhere' }}>{heading}</span>
          {end}
          {folds && (
            <button
              type="button"
              aria-expanded={open}
              aria-label={heading}
              className="oh-spec-card-fold"
              onClick={() => setOpen(!open)}
              data-testid="spec-card-fold"
            >
              <Caret />
            </button>
          )}
        </div>
        <div className="oh-spec-card-headed-body" hidden={!open}>
          {children}
        </div>
      </section>
    </div>
  );
};

export default SpecVisualHeadCard;
