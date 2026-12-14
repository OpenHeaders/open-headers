/**
 * SpecVisualWay — the way down to a part of a spec's page, set quiet
 * before the part's name: the parts it stands under, from the top one
 * down, each followed by the mark a card's crumbs lead on with
 * (`SpecCardView`). A tag under its parents says it so: at the head of
 * its operations, and on its own row. The part stands where every
 * other of its list does, and its name keeps its own letters.
 */

import { theme } from 'antd';
import type React from 'react';

/** What leads from a part to the one under it. */
const LEADS_ON = ' › ';

const SpecVisualWay: React.FC<{ way: readonly string[] }> = ({ way }) => {
  const { token } = theme.useToken();
  return (
    <span style={{ color: token.colorTextTertiary, fontWeight: 400 }} data-testid="spec-visual-way">
      {way.map((step) => `${step}${LEADS_ON}`).join('')}
    </span>
  );
};

export default SpecVisualWay;
