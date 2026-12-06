/**
 * SpecVisualPick — the list a spec's page opens over a value that is
 * one of a set too long to stand whole on its line: a security scheme's
 * type. It holds the focus, open, on the member the text says; each
 * member reads as the text writes it.
 *
 * A member picked, by a press or by Enter, is given; the one the text
 * says already, Escape and leaving the list give none.
 */

import { Select } from 'antd';
import type React from 'react';

interface SpecVisualPickProps {
  /** What the text says: a member, or a text outside the set. */
  text: string;
  values: readonly string[];
  /** The member to write, or null to keep the text that stands; `left` where the list was left for another control. */
  onGive: (picked: string | null, left: boolean) => void;
  style: React.CSSProperties;
}

const SpecVisualPick: React.FC<SpecVisualPickProps> = ({ text, values, onGive, style }) => (
  <Select<string>
    autoFocus
    defaultOpen
    size="small"
    // A set is short: every member is drawn, none waits for a scroll.
    virtual={false}
    popupMatchSelectWidth={false}
    value={text}
    options={values.map((value) => ({ value, label: value }))}
    optionRender={(option) => (
      <span data-testid="spec-visual-value-pick-option" data-value={option.value}>
        {option.label}
      </span>
    )}
    onSelect={(picked) => onGive(picked === text ? null : picked, false)}
    onBlur={() => onGive(null, true)}
    onKeyDown={(event) => {
      if (event.key === 'Escape') onGive(null, false);
    }}
    style={style}
    data-testid="spec-visual-value-pick"
  />
);

export default SpecVisualPick;
