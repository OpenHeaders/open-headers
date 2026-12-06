/**
 * SpecVisualValue — a plain value of a part, in its open row. It reads
 * as the card's text; under the pointer or the keyboard it shows the
 * box of a field, and a press makes it one (`SpecVisualInput`), over
 * the text the value says.
 *
 * Enter, or leaving the field, gives the text typed; Escape, the text
 * the value says and no text give none. The spec's tab writes it, and
 * the row then reads the value as it reads the rest: nothing typed is
 * kept here. A field a key closed hands the focus back to the value, so
 * the page's keys go on from where they were; one that was left takes
 * no focus back.
 */

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import SpecVisualInput from './SpecVisualInput';
import './spec-visual.css';

const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit' };

interface SpecVisualValueProps {
  text: string;
  /** Another text for the value. */
  onValue: (text: string) => void;
}

const SpecVisualValue: React.FC<SpecVisualValueProps> = ({ text, onValue }) => {
  const [typing, setTyping] = useState(false);
  const pressRef = useRef<HTMLButtonElement>(null);
  const closedByKeyRef = useRef(false);
  useEffect(() => {
    if (typing || !closedByKeyRef.current) return;
    closedByKeyRef.current = false;
    pressRef.current?.focus({ preventScroll: true });
  }, [typing]);
  if (typing) {
    return (
      <SpecVisualInput
        text={text}
        onGive={(typed, left) => {
          closedByKeyRef.current = !left;
          setTyping(false);
          if (typed !== null) onValue(typed);
        }}
        fit
        style={FIELD_STYLE}
        testId="spec-visual-value-input"
      />
    );
  }
  return (
    <button
      ref={pressRef}
      type="button"
      className="oh-spec-visual-value"
      onClick={() => setTyping(true)}
      data-testid="spec-visual-value"
    >
      {text}
    </button>
  );
};

export default SpecVisualValue;
