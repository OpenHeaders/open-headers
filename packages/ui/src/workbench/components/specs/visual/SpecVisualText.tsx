/**
 * SpecVisualText — a description on a spec's page: a part's, in its
 * open row, that of a field the part writes, under the field's line, or
 * the document's own, in the head. It reads as the card draws it, as
 * markdown. A description holds links of its own, so it is
 * no press itself: a press of its own stands beside it, named by the
 * keyword the document writes it under, and makes it a field of many
 * lines over the text it says — markdown, typed as the text it is.
 *
 * Enter makes a line. Leaving the field, or Enter with the platform's
 * command key, gives the text typed, the space around it left out;
 * Escape, the text the description says and no text give none, and no
 * text is marked. The field opens with the caret at its text's end and
 * nothing selected: a key adds to a long text and does not replace it.
 * The undo keys are the field's own while it stands.
 *
 * The spec's tab writes what is given, and the page then reads the
 * description as it reads the rest: nothing typed is kept here. A field
 * a key closed hands the focus back to the press, so the page's keys go
 * on from where they were; one that was left takes no focus back.
 */

import { EditOutlined } from '@ant-design/icons';
import { isMac } from '@openheaders/ui/shared/platform';
import { Input } from 'antd';
import type React from 'react';
import { SPEC_TEXT } from '../../panels/spec-preview/spec-card-sizes';
import { useEffect, useRef, useState } from 'react';
import './spec-visual.css';

const FIELD_STYLE: React.CSSProperties = { fontFamily: "'SF Mono', 'Fira Code', monospace", fontSize: SPEC_TEXT };
const FIELD_ROWS = { minRows: 2, maxRows: 16 };

interface SpecVisualTextProps {
  /** The keyword the document writes the description under: the press goes by it. */
  name: string;
  /** What the description says, as the document wrote it. */
  text: string;
  /** Its markdown, as the card draws it. */
  drawn: React.ReactNode;
  /** Another text for the description. */
  onText: (typed: string) => void;
}

const SpecVisualText: React.FC<SpecVisualTextProps> = ({ name, text, drawn, onText }) => {
  // What is typed while the field stands; null while the description reads as markdown.
  const [typed, setTyped] = useState<string | null>(null);
  const pressRef = useRef<HTMLButtonElement>(null);
  const closedByKeyRef = useRef(false);
  const typing = typed !== null;
  useEffect(() => {
    if (typing || !closedByKeyRef.current) return;
    closedByKeyRef.current = false;
    pressRef.current?.focus({ preventScroll: true });
  }, [typing]);
  const said = text.trim();
  if (typed === null) {
    return (
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
        <div style={{ minWidth: 0 }}>{drawn}</div>
        <button
          ref={pressRef}
          type="button"
          className="oh-spec-visual-value oh-spec-visual-edit"
          aria-label={name}
          title={name}
          onClick={() => setTyped(said)}
          data-testid="spec-visual-text-press"
        >
          <EditOutlined />
        </button>
      </div>
    );
  }
  const next = typed.trim();
  const close = (given: boolean, left: boolean) => {
    closedByKeyRef.current = !left;
    setTyped(null);
    if (given && next !== '' && next !== said) onText(next);
  };
  return (
    <Input.TextArea
      autoFocus
      size="small"
      autoSize={FIELD_ROWS}
      value={typed}
      status={next === '' ? 'error' : undefined}
      onChange={(event) => setTyped(event.target.value)}
      onFocus={(event) => event.target.setSelectionRange(event.target.value.length, event.target.value.length)}
      onBlur={() => close(true, true)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close(false, false);
        if (event.key !== 'Enter' || !(isMac ? event.metaKey : event.ctrlKey)) return;
        // The key ends here: the press the focus is handed to would take the rest of it as its own.
        event.preventDefault();
        close(true, false);
      }}
      style={FIELD_STYLE}
      data-testid="spec-visual-text-input"
    />
  );
};

export default SpecVisualText;
