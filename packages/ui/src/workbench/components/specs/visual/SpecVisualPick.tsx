/**
 * SpecVisualPick — the list a spec's page opens over a value that is
 * one of a set too long to stand whole on its line — a security
 * scheme's type — or that names one of the text's own parts: the
 * channel an operation is on. It holds the focus, open, on the member
 * the text says; a member of a set reads as the text writes it, a part
 * by its name with where it is reached beside it.
 *
 * A member picked, by a press or by Enter, is given as the text writes
 * it; the one the text says already, Escape and leaving the list give
 * none.
 */

import { Select, theme } from 'antd';
import type React from 'react';

export interface SpecVisualPickOption {
  /** The member as the text writes it. */
  value: string;
  /** The member as the list reads it. */
  label: string;
  /** Quiet text beside it. */
  detail?: string;
}

interface SpecVisualPickProps {
  /** What the text says: a member as it writes one, or a text that is none of them. */
  text: string;
  options: readonly SpecVisualPickOption[];
  /** The member to write, or null to keep the text that stands; `left` where the list was left for another control. */
  onGive: (picked: string | null, left: boolean) => void;
  style: React.CSSProperties;
}

const SpecVisualPick: React.FC<SpecVisualPickProps> = ({ text, options, onGive, style }) => {
  const { token } = theme.useToken();
  return (
    <Select<string, SpecVisualPickOption>
      autoFocus
      defaultOpen
      size="small"
      // A set is short: every member is drawn, none waits for a scroll.
      virtual={false}
      popupMatchSelectWidth={false}
      value={text}
      options={[...options]}
      optionRender={(option) => (
        <span data-testid="spec-visual-value-pick-option" data-value={option.value}>
          {option.label}
          {option.data.detail !== undefined && (
            <span style={{ color: token.colorTextTertiary, marginInlineStart: 8 }}>{option.data.detail}</span>
          )}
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
};

export default SpecVisualPick;
