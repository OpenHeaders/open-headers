/**
 * SpecVisualChoice — a value that is one of a few, on a spec's page: an
 * operation's direction, true or false. The set stands whole on the
 * value's line, each member as the text writes it, the one the text
 * says marked; a press on another gives it, and the spec's tab writes
 * it. Nothing pressed is kept here: the mark follows the text.
 *
 * A press leaves the focus on the set, so the page's keys go on from
 * it: where the browser gives a pressed member no focus of its own, the
 * set takes it.
 */

import { ConfigProvider, Segmented } from 'antd';
import type React from 'react';

const STYLE: React.CSSProperties = { fontFamily: 'inherit', verticalAlign: 'middle' };

interface SpecVisualChoiceProps {
  /** The member the text says. */
  text: string;
  values: readonly string[];
  /** Another member for the value. */
  onValue: (text: string) => void;
  /** The set's own element: what takes the focus for it. */
  setRef: React.RefObject<HTMLDivElement | null>;
}

const SpecVisualChoice: React.FC<SpecVisualChoiceProps> = ({ text, values, onValue, setRef }) => (
  <ConfigProvider theme={{ token: { fontSize: 11 } }}>
    <Segmented<string>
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
            {value}
          </span>
        ),
      }))}
      style={STYLE}
      data-testid="spec-visual-value-choice"
    />
  </ConfigProvider>
);

export default SpecVisualChoice;
