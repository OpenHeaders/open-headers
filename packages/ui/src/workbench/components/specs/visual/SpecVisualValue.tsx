/**
 * SpecVisualValue — a plain value on a spec's page: a part's, in its
 * open row, or the document's own, in the head. It reads as the text
 * around it, in its letters; under the pointer or the keyboard it shows
 * the box of a field, and a press makes it one (`SpecVisualInput`),
 * over the text the value says.
 *
 * Enter, or leaving the field, gives the text typed; Escape, the text
 * the value says and no text give none. The spec's tab writes it, and
 * the page then reads the value as it reads the rest: nothing typed is
 * kept here. A field a key closed hands the focus back to the value, so
 * the page's keys go on from where they were; one that was left takes
 * no focus back.
 */

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import SpecVisualInput from './SpecVisualInput';
import './spec-visual.css';

const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit' };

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
