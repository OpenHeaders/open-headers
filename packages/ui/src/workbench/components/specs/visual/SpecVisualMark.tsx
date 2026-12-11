/**
 * SpecVisualMark — a mark a field of a spec's page has or lacks: a
 * property its schema requires. A tick with the mark's word beside it,
 * ticked where the text says the mark; a press on either asks for the
 * mark, or for the field to have it no longer, and the spec's tab
 * writes it. Nothing ticked is kept here: the tick follows the text.
 *
 * The word reads as the card draws it on a field that has the mark, and
 * quietly on one that lacks it. A press leaves the focus on the tick,
 * so the page's keys go on from it (`tick-focus`).
 */

import { Checkbox, theme } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { holdTickFocus } from './tick-focus';

interface SpecVisualMarkProps {
  /** The mark's word, as the card words it. */
  word: string;
  /** Whether the text says the field has the mark. */
  marked: boolean;
  /** The mark asked for, or asked to be had no longer. */
  onMarked: (marked: boolean) => void;
}

const SpecVisualMark: React.FC<SpecVisualMarkProps> = ({ word, marked, onMarked }) => {
  const { token } = theme.useToken();
  return (
    <Checkbox
      checked={marked}
      onChange={(event) => {
        holdTickFocus(event);
        onMarked(event.target.checked);
      }}
      data-testid="spec-visual-mark"
    >
      <span style={{ fontSize: SPEC_SMALL, color: marked ? token.colorError : token.colorTextTertiary }}>{word}</span>
    </Checkbox>
  );
};

export default SpecVisualMark;
