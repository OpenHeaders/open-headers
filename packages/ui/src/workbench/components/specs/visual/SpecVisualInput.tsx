/**
 * SpecVisualInput — the field a spec's page has for a text typed in
 * place: a part's name (`SpecVisualName`), a plain value
 * (`SpecVisualValue`), a new member of a list (`SpecVisualMembers`).
 * The text's face leaves a text selected so the next keys replace it;
 * here the field holds the focus, whole and selected.
 *
 * Enter, or leaving the field, gives the text typed, the spaces around
 * it left out; Escape, and a text left as it was, give none. No text,
 * and one its owner refuses, are never given, and marked unless they
 * are the text the field opened with: a field that opens with none
 * stands unmarked until a text is typed. The undo keys are the field's
 * own while it stands.
 */

import { Input } from 'antd';
import type React from 'react';
import { useState } from 'react';

interface SpecVisualInputProps {
  text: string;
  /** Whether the field never gives a typed text. */
  refuses?: (typed: string) => boolean;
  /** The text to write, or null to keep the one that stands; `left` where the field was left, not closed by a key. */
  onGive: (typed: string | null, left: boolean) => void;
  /** As wide as its text, in place of the width its style says. */
  fit?: boolean;
  style: React.CSSProperties;
  testId: string;
}

const SpecVisualInput: React.FC<SpecVisualInputProps> = ({ text, refuses, onGive, fit = false, style, testId }) => {
  const [typed, setTyped] = useState(text);
  const next = typed.trim();
  const refused = next === '' || refuses?.(next) === true;
  const give = (left: boolean) => onGive(refused || next === text ? null : next, left);
  return (
    <Input
      autoFocus
      size="small"
      value={typed}
      status={refused && next !== text ? 'error' : undefined}
      onChange={(event) => setTyped(event.target.value)}
      onFocus={(event) => event.target.select()}
      onPressEnter={(event) => {
        // The key ends here: a control the focus is handed to would take the rest of it as its own press.
        event.preventDefault();
        give(false);
      }}
      onBlur={() => give(true)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onGive(null, false);
      }}
      style={fit ? { ...style, width: `${Math.max(typed.length, 12) + 3}ch`, maxWidth: '100%' } : style}
      data-testid={testId}
    />
  );
};

export default SpecVisualInput;
