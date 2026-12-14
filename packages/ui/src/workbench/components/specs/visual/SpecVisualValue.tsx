/**
 * SpecVisualValue — a plain value on a spec's page: a part's, in its
 * open row, or the document's own, in the head. It reads as the text
 * around it, in its letters; under the pointer or the keyboard it shows
 * the box of a field, and a press makes it one, over the text the value
 * says. A text that is an address reads as one (`SpecCardTemplated`): a
 * name in braces set quiet.
 *
 * What the field is follows what the value can be written as
 * (`spec-value-kinds`): any text, or a number, is typed
 * (`SpecVisualInput`), and a text that is no number is marked and never
 * given; a text of an open set is typed with the set's known members
 * under it (`SpecVisualKnown`); one of a set is picked from its list
 * (`SpecVisualPick`). A set of a few whose member the text says is no
 * press: it stands whole on the line, and a press on another member
 * gives it (`SpecVisualChoice`).
 *
 * A value that names another part of the text reads as that part's
 * name, the link that leads to it where the text holds it, and is no
 * press itself: a press of its own stands beside the name and opens the
 * list of the parts the value can name, each by its name. The one
 * picked is given as the text writes it, a pointer. Where the text
 * holds no other part to name, the name stands alone.
 *
 * The name an entry goes by is drawn with it too, where the text takes
 * another for it — the content type a body is written under, as its
 * heading: a text of an open set, and one its owner refuses — a name an
 * entry beside it goes by — is marked and never given.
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

import { DownOutlined } from '@ant-design/icons';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import SpecCardTemplated from '../../panels/spec-preview/SpecCardTemplated';
import { type SpecValueKind, specValueRefuses } from '../spec-value-kinds';
import SpecVisualChoice from './SpecVisualChoice';
import SpecVisualInput from './SpecVisualInput';
import SpecVisualKnown from './SpecVisualKnown';
import SpecVisualPick, { type SpecVisualPickOption } from './SpecVisualPick';
import './spec-visual.css';

const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit' };

/** How many members a set stands whole on its line with. */
const WHOLE_SET = 3;

/** The list a value is picked from, and the member the text says as the list knows it; null for a typed value. */
function listOf(kind: SpecValueKind, text: string): { said: string; options: SpecVisualPickOption[] } | null {
  if (kind.kind === 'oneOf') return { said: text, options: kind.values.map((value) => ({ value, label: value })) };
  if (kind.kind !== 'part') return null;
  return {
    said: kind.parts.find((part) => part.said)?.written ?? text,
    options: kind.parts.map(({ written, name, detail }) => ({
      value: written,
      label: name,
      ...(detail !== undefined ? { detail } : {}),
    })),
  };
}

interface SpecVisualValueProps {
  /** What the value says: its text, or the name of the part it names. */
  text: string;
  /** What the value can be written as. */
  kind: SpecValueKind;
  /** The name as the link that leads to the part the value names, where the text holds that part. */
  lead?: React.ReactNode;
  /** Whether a typed text is one the value never takes, beside what its kind refuses. */
  refuses?: (typed: string) => boolean;
  /** Another text for the value. */
  onValue: (text: string) => void;
}

const SpecVisualValue: React.FC<SpecVisualValueProps> = ({ text, kind, lead, refuses, onValue }) => {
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
    const list = listOf(kind, text);
    const known = kind.kind === 'text' ? kind.known : undefined;
    return held(
      list !== null ? (
        <SpecVisualPick text={list.said} options={list.options} onGive={give} style={FIELD_STYLE} />
      ) : known !== undefined ? (
        <SpecVisualKnown
          text={text}
          known={known}
          refuses={refuses}
          onGive={give}
          style={FIELD_STYLE}
          testId="spec-visual-value-input"
        />
      ) : (
        <SpecVisualInput
          text={text}
          refuses={(typed) => specValueRefuses(kind, typed) || refuses?.(typed) === true}
          onGive={give}
          fit
          style={FIELD_STYLE}
          testId="spec-visual-value-input"
        />
      ),
    );
  }
  if (kind.kind === 'part') {
    const name = lead ?? text;
    // A list that holds no other part would change nothing: the name stands alone.
    if (kind.parts.every((part) => part.said)) return name;
    return held(
      <>
        {name}
        <button
          ref={pressRef}
          type="button"
          className="oh-spec-visual-value oh-spec-visual-names"
          aria-haspopup="listbox"
          aria-label={text}
          onClick={() => setTyping(true)}
          data-testid="spec-visual-value-names"
        >
          <DownOutlined />
        </button>
      </>,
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
      {kind.kind === 'text' && kind.address === true ? <SpecCardTemplated text={text} /> : text}
    </button>,
  );
};

export default SpecVisualValue;
