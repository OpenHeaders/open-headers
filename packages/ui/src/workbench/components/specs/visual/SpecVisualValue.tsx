/**
 * SpecVisualValue — a plain value on a spec's page: a part's, in its
 * open row, or the document's own, in the head. It reads as the text
 * around it, in its letters; under the pointer or the keyboard it shows
 * the box of a field, and a press makes it one, over the text the value
 * says.
 *
 * What the field is follows what the value can be written as
 * (`spec-value-kinds`): any text, or a number, is typed
 * (`SpecVisualInput`), and a text that is no number is marked and never
 * given; one of a set is picked from its list (`SpecVisualPick`). A set
 * of a few whose member the text says is no press: it stands whole on
 * the line, and a press on another member gives it
 * (`SpecVisualChoice`).
 *
 * Enter, or leaving the field, gives the text typed; Escape, the text
 * the value says and no text give none. The spec's tab writes it, and
 * the page then reads the value as it reads the rest: nothing typed is
 * kept here. A field a key closed hands the focus back to the value, so
 * the page's keys go on from where they were; one that was left takes
 * no focus back. A value whose control goes with the focus in it — a
 * text outside its set that a pick made a member, a member a step of
 * undo made one again — keeps the focus on the control that stands for
 * it next.
 */

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { type SpecValueKind, specValueRefuses } from '../spec-value-kinds';
import SpecVisualChoice from './SpecVisualChoice';
import SpecVisualInput from './SpecVisualInput';
import SpecVisualPick from './SpecVisualPick';
import './spec-visual.css';

const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit' };

/** How many members a set stands whole on its line with. */
const WHOLE_SET = 3;

interface SpecVisualValueProps {
  text: string;
  /** What the value can be written as. */
  kind: SpecValueKind;
  /** Another text for the value. */
  onValue: (text: string) => void;
}

const SpecVisualValue: React.FC<SpecVisualValueProps> = ({ text, kind, onValue }) => {
  const [typing, setTyping] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const pressRef = useRef<HTMLButtonElement>(null);
  const setRef = useRef<HTMLDivElement>(null);
  const closedByKeyRef = useRef(false);
  // Whether the value holds the focus. A control taken away with the focus in it says no blur, so this stays.
  const heldRef = useRef(false);
  useEffect(() => {
    if (typing || !closedByKeyRef.current) return;
    closedByKeyRef.current = false;
    pressRef.current?.focus({ preventScroll: true });
  }, [typing]);
  const values = kind.kind === 'oneOf' ? kind.values : null;
  const whole = values !== null && values.length <= WHOLE_SET && values.includes(text);
  useEffect(() => {
    if (!heldRef.current || wrapRef.current?.contains(document.activeElement) !== false) return;
    (whole ? setRef.current : pressRef.current)?.focus({ preventScroll: true });
  }, [whole]);
  const held = (control: React.ReactNode) => (
    <span
      ref={wrapRef}
      onFocus={() => {
        heldRef.current = true;
      }}
      onBlur={() => {
        heldRef.current = false;
      }}
    >
      {control}
    </span>
  );
  if (whole) return held(<SpecVisualChoice text={text} values={values} onValue={onValue} setRef={setRef} />);
  if (typing) {
    const give = (typed: string | null, left: boolean) => {
      closedByKeyRef.current = !left;
      setTyping(false);
      if (typed !== null) onValue(typed);
    };
    return held(
      values !== null ? (
        <SpecVisualPick text={text} values={values} onGive={give} style={FIELD_STYLE} />
      ) : (
        <SpecVisualInput
          text={text}
          refuses={(typed) => specValueRefuses(kind, typed)}
          onGive={give}
          fit
          style={FIELD_STYLE}
          testId="spec-visual-value-input"
        />
      ),
    );
  }
  return held(
    <button
      ref={pressRef}
      type="button"
      className="oh-spec-visual-value"
      onClick={() => setTyping(true)}
      data-testid="spec-visual-value"
    >
      {text}
    </button>,
  );
};

export default SpecVisualValue;
