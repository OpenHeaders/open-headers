/**
 * SpecVisualMark — a mark a field or a part of a spec's page has or
 * lacks: a property its schema requires, a parameter a call must carry,
 * one that is no longer to be used. A tick with the mark's word beside it,
 * ticked where the text says the mark; a press on either asks for the
 * mark, or for the field to have it no longer, and the spec's tab
 * writes it. Nothing ticked is kept here: the tick follows the text.
 *
 * The word reads as the card draws it on a field that has the mark, and
 * quietly on one that lacks it; a mark the card says in no colour of
 * its own reads in the line's own (`plain`). The tick says which mark
 * it is by the keyword the text says it under. A press leaves the focus
 * on the tick, so the page's keys go on from it (`tick-focus`).
 */

import { Checkbox, theme } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { holdTickFocus } from './tick-focus';

interface SpecVisualMarkProps {
  /** The keyword the text says the mark under. */
  keyword: string;
  /** The mark's word, as the card words it. */
  word: string;
  /** Whether the text says the field has the mark. */
  marked: boolean;
  /** The mark's word reads in no colour of its own where the text says the mark. */
  plain?: boolean;
  /** The mark asked for, or asked to be had no longer. */
  onMarked: (marked: boolean) => void;
}

const SpecVisualMark: React.FC<SpecVisualMarkProps> = ({ keyword, word, marked, plain = false, onMarked }) => {
  const { token } = theme.useToken();
  const said = plain ? token.colorTextSecondary : token.colorError;
  return (
    <Checkbox
      checked={marked}
      onChange={(event) => {
        holdTickFocus(event);
        onMarked(event.target.checked);
      }}
      data-testid="spec-visual-mark"
      data-keyword={keyword}
    >
      <span style={{ fontSize: SPEC_SMALL, color: marked ? said : token.colorTextTertiary }}>{word}</span>
    </Checkbox>
  );
};

export default SpecVisualMark;
