/**
 * SpecVisualKnown — the field a spec's page has for a value of an open
 * set: a server's protocol, a content type, a schema's format, a new
 * tag of an operation. It is the field a text is typed in
 * (`SpecVisualInput`), with the set's known members listed under it,
 * open: all of them until a text is typed, then the ones that hold what
 * is typed.
 *
 * Any text is one of the set, so the field gives what is typed as that
 * field does (`spec-typed-text`): at Enter or when it is left, the
 * spaces around it left out; Escape, and a text left as it was, give
 * none; no text, and one its owner refuses — a member a list holds
 * already — are never given, and marked unless they are the text the
 * field opened with; the undo keys are the field's own while it stands.
 *
 * A member is given by a press on it, and by Enter while it is the one
 * marked in the list. The arrow keys mark one; so does a typed text a
 * member starts with — the first that does, which is the text itself
 * where it is a member. A text no member starts with marks none, and
 * Enter gives it as typed.
 */

import { AutoComplete, Input } from 'antd';
import type React from 'react';
import { useMemo, useRef, useState } from 'react';
import { specTypedText } from './spec-typed-text';

interface SpecVisualKnownProps {
  text: string;
  /** The set's known members, a text before every longer one that starts with it. */
  known: readonly string[];
  /** Whether the field never gives a typed text. */
  refuses?: (typed: string) => boolean;
  /** The text to write, or null to keep the one that stands; `left` where the field was left, not closed by a key. */
  onGive: (typed: string | null, left: boolean) => void;
  style: React.CSSProperties;
  /** The test id of the field itself: the input a text is typed in. */
  testId: string;
}

const SpecVisualKnown: React.FC<SpecVisualKnownProps> = ({ text, known, refuses, onGive, style, testId }) => {
  const [typed, setTyped] = useState(text);
  // Enter on a marked member reaches the list first and the key after it: the field gives once.
  const givenRef = useRef(false);
  const { given, marked } = specTypedText(text, typed, refuses);
  const give = (member: string | null, left: boolean) => {
    if (givenRef.current) return;
    givenRef.current = true;
    onGive(member, left);
  };
  const options = useMemo(() => {
    const held = typed.trim().toLowerCase();
    const listed = typed === text ? known : known.filter((member) => member.toLowerCase().includes(held));
    return listed.map((value) => ({ value }));
  }, [known, typed, text]);
  return (
    <AutoComplete<string>
      autoFocus
      defaultOpen
      popupMatchSelectWidth={false}
      value={typed}
      options={options}
      optionRender={(option) => (
        <span data-testid="spec-visual-value-known-option" data-value={option.value}>
          {option.value}
        </span>
      )}
      onChange={setTyped}
      onSelect={(member) => give(member === text ? null : member, false)}
      onBlur={() => give(given, true)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') give(null, false);
        if (event.key !== 'Enter') return;
        // The key ends here: a control the focus is handed to would take the rest of it as its own press.
        event.preventDefault();
        give(given, false);
      }}
      // The list's own root stands between the value and the field: it hands the value's letters on.
      style={{ ...style, width: `${Math.max(typed.length, 12) + 3}ch`, maxWidth: '100%' }}
      data-testid="spec-visual-value-known"
    >
      <Input
        size="small"
        status={marked ? 'error' : undefined}
        onFocus={(event) => event.target.select()}
        style={style}
        data-testid={testId}
      />
    </AutoComplete>
  );
};

export default SpecVisualKnown;
