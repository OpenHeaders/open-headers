/**
 * SpecVisualName — a part's name typed in its row, for a part an Add
 * has just written and for one whose Rename was pressed: the page's
 * field (`SpecVisualInput`) over the name.
 *
 * Enter, or leaving the field, gives the name; Escape, and a name left
 * as it was, give none. A name its section already holds, and no name,
 * are marked and never given.
 */

import type React from 'react';
import { SPEC_TEXT } from '../../panels/spec-preview/spec-card-sizes';
import SpecVisualInput from './SpecVisualInput';

const STYLE: React.CSSProperties = {
  width: 220,
  fontFamily: "'SF Mono', 'Fira Code', monospace",
  fontSize: SPEC_TEXT,
  fontWeight: 600,
};

interface SpecVisualNameProps {
  name: string;
  /** The names of the other parts of its section. */
  taken: ReadonlySet<string>;
  /** The name to write, or null to keep the one the part has. */
  onName: (name: string | null) => void;
}

const SpecVisualName: React.FC<SpecVisualNameProps> = ({ name, taken, onName }) => (
  <SpecVisualInput
    text={name}
    refuses={(typed) => taken.has(typed)}
    onGive={onName}
    style={STYLE}
    testId="spec-visual-row-name-input"
  />
);

export default SpecVisualName;
