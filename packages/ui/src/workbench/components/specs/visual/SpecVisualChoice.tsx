/**
 * SpecVisualChoice — a value that is one of a few, on a spec's page: an
 * operation's direction, true or false, whose an operation's ways to
 * sign in are. The set stands whole on the value's line, each member as
 * the text writes it — or as its host words it, where a member is no
 * word the text writes (`wording`) — the one the text says marked; a
 * press on another gives it, and the spec's tab writes it. Nothing
 * pressed is kept here: the mark follows the text.
 *
 * A press leaves the focus on the set, so the page's keys go on from
 * it: where the browser gives a pressed member no focus of its own, the
 * set takes it.
 */

import { ConfigProvider, Segmented } from 'antd';
import type React from 'react';

const STYLE: React.CSSProperties = { fontFamily: 'inherit', verticalAlign: 'middle' };

interface SpecVisualChoiceProps<Member extends string> {
  /** The member the text says. */
  text: Member;
  values: readonly Member[];
  /** What a member reads as, where it is no word the text writes; each reads as written where none is given. */
  wording?: (value: Member) => string;
  /** Another member for the value. */
  onValue: (text: Member) => void;
  /** The set's own element: what takes the focus for it. */
  setRef: React.RefObject<HTMLDivElement | null>;
}

function SpecVisualChoice<Member extends string>({
  text,
  values,
  wording,
  onValue,
  setRef,
}: SpecVisualChoiceProps<Member>): React.ReactElement {
  return (
    <ConfigProvider theme={{ token: { fontSize: 11 } }}>
      <Segmented<Member>
        ref={setRef}
        size="small"
        value={text}
        onChange={(member) => {
          const set = setRef.current;
          if (set !== null && !set.contains(document.activeElement)) set.focus({ preventScroll: true });
          onValue(member);
        }}
        options={values.map((value) => ({
          value,
          label: (
            <span data-testid="spec-visual-value-choice-option" data-value={value}>
              {wording?.(value) ?? value}
            </span>
          ),
        }))}
        style={STYLE}
        data-testid="spec-visual-value-choice"
      />
    </ConfigProvider>
  );
}

export default SpecVisualChoice;
