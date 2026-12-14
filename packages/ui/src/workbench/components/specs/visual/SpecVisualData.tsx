/**
 * SpecVisualData — a value of data on a spec's page, typed where it is
 * read: an example's, in the box the card reads it in (`SpecCardCode`)
 * — as the JSON its data is, or as the text a call carries it as — here
 * the same code view with its lines open to typing, in the same
 * letters, a long one wrapped as there. Copy stands in its corner as it
 * does on a box that is only read, and alone there — the view's other
 * actions would cover a value of one line, and stay on their chords —
 * with what the page stands beside it (`corner`): what takes the
 * example out.
 *
 * What is typed as JSON is read as it is typed (`spec-value-data`):
 * while it is no value the text can say, a bar under the box says why,
 * in the reader's own sentence, and nothing is given. A text a call
 * carries is any text but none: one of space alone is not given, and
 * the box says what the text says again. Leaving the box, or Enter with
 * the platform's command key, gives what is typed; Escape puts back
 * what the text says. A press in the box's own corner leaves nothing:
 * the box still holds what was typed. The keys typed in the box are the
 * box's own, its undo keys with them.
 *
 * The spec's tab writes what is given, and the page then reads the
 * value as it reads the rest. What was typed stands until the text says
 * another value — the one given, as the text now writes it, or any
 * other a step of undo brings — so the box never shows the value from
 * before in between.
 */

import { isMac } from '@openheaders/ui/shared/platform';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useSpecCodeFit } from '../../panels/spec-preview/SpecCardCode';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import CodeEditor from '../../shared/CodeEditor';
import { specDataFault } from '../spec-value-data';

interface SpecVisualDataProps {
  /** What the text says: its data as JSON, or the text a call carries. */
  text: string;
  /** What the box reads. */
  syntax: 'json' | 'text';
  /** What stands in the box's corner beside Copy; nothing where the page stands none. */
  corner: React.ReactNode;
  /** Another value for the text to say, as it was typed. */
  onData: (typed: string) => void;
}

const SpecVisualData: React.FC<SpecVisualDataProps> = ({ text, syntax, corner, onData }) => {
  const { token } = theme.useToken();
  // What is typed and the text does not say: held for the value it was typed over, and gone once the text says another.
  const [held, setHeld] = useState<{ text: string; over: string } | null>(null);
  const typed = held !== null && held.over === text ? held.text : null;
  const { height, onMount, textSize } = useSpecCodeFit(text);
  const fault = typed === null || syntax !== 'json' ? null : specDataFault(typed);
  const give = () => {
    if (typed === null || fault !== null) return;
    // No text is none a call carries: the box says what the text says again.
    if (syntax === 'text' && typed.trim() === '') setHeld(null);
    else onData(typed);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the box's own keys and its leave are read on what holds it
    <div
      style={{ marginTop: 4, fontWeight: 400 }}
      onBlur={(event) => {
        // A press in the box's own corner is no leave.
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) give();
      }}
      onKeyDownCapture={(event) => {
        if (event.key !== 'Enter' || !(isMac ? event.metaKey : event.ctrlKey)) return;
        // The key ends here: the view under it would make a line of it.
        event.preventDefault();
        event.stopPropagation();
        give();
      }}
      onKeyDown={(event) => {
        // Escape the view itself took — a list of its own closed — puts nothing back.
        if (event.key === 'Escape' && !event.defaultPrevented) setHeld(null);
        event.stopPropagation();
      }}
      data-testid="spec-visual-data"
      data-syntax={syntax}
      data-fault={fault !== null}
    >
      <CodeEditor
        value={typed ?? text}
        onChange={(next) => setHeld(next === text ? null : { text: next, over: text })}
        language={syntax}
        variableAutoComplete={false}
        minHeight={height}
        onEditorMount={onMount}
        wordWrapOverride="on"
        textSizeOverride={textSize}
        cornerHolds="copy"
        cornerExtra={corner}
      />
      {fault !== null && (
        <div
          role="alert"
          style={{
            marginTop: 4,
            padding: '4px 10px',
            borderRadius: 6,
            background: token.colorErrorBg,
            color: token.colorErrorText,
            fontSize: SPEC_SMALL,
            overflowWrap: 'anywhere',
          }}
          data-testid="spec-visual-data-fault"
        >
          {fault}
        </div>
      )}
    </div>
  );
};

export default SpecVisualData;
