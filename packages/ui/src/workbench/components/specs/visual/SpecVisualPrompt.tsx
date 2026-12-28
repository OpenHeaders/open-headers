/**
 * SpecVisualPrompt — a plain value a part of a spec's text can say and
 * does not yet, in the place the value would stand: quiet words that
 * say what a press adds. The press makes the field the value is typed
 * in (`SpecVisualInput`), empty. Enter, or leaving the field, gives the
 * text typed, which the spec's tab writes under the field's keyword;
 * Escape and no text give none, and the words stand again.
 *
 * A value given takes the prompt with it: its line then reads the
 * value, a press of its own, and the focus is its host's to keep —
 * where a key gave the value; a field left for another control gives
 * its text and the focus stays where it went (`left`). A field closed
 * by a key with nothing given hands the focus back to the words, so the
 * page's keys go on from where they were. The field gives once: a focus
 * its host takes as it closes is no second leave.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import SpecVisualInput from './SpecVisualInput';
import './spec-visual.css';

const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit' };

/** A word as it reads inside a sentence: its first letter small, but for a word that starts in capitals. */
function inSentence(word: string): string {
  const [first = '', second = ''] = word;
  return second !== '' && second === second.toLocaleUpperCase() && second !== second.toLocaleLowerCase()
    ? word
    : `${first.toLocaleLowerCase()}${word.slice(first.length)}`;
}

interface SpecVisualPromptProps {
  /** The keyword the text would write the value under. */
  keyword: string;
  /** The word for it, as its label reads. */
  word: string;
  /** The text typed for the value; `left` where the field was left for another control, not closed by a key. */
  onGive: (typed: string, left: boolean) => void;
}

const SpecVisualPrompt: React.FC<SpecVisualPromptProps> = ({ keyword, word, onGive }) => {
  const t = useT();
  const [typing, setTyping] = useState(false);
  const pressRef = useRef<HTMLButtonElement>(null);
  const closedByKeyRef = useRef(false);
  const gaveRef = useRef(false);
  useEffect(() => {
    if (typing || !closedByKeyRef.current) return;
    closedByKeyRef.current = false;
    pressRef.current?.focus({ preventScroll: true });
  }, [typing]);
  if (typing) {
    return (
      <SpecVisualInput
        text=""
        onGive={(typed, left) => {
          if (gaveRef.current) return;
          gaveRef.current = true;
          closedByKeyRef.current = !left && typed === null;
          setTyping(false);
          if (typed !== null) onGive(typed, left);
        }}
        fit
        style={FIELD_STYLE}
        testId="spec-visual-prompt-input"
      />
    );
  }
  return (
    <button
      ref={pressRef}
      type="button"
      className="oh-spec-visual-value oh-spec-visual-prompt"
      onClick={() => {
        gaveRef.current = false;
        setTyping(true);
      }}
      data-testid="spec-visual-prompt"
      data-field={keyword}
    >
      {t('workbench.editors.spec.visual.prompt', { field: word, fieldInSentence: inSentence(word) })}
    </button>
  );
};

export default SpecVisualPrompt;
