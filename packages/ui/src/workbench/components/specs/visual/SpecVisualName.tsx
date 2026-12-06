/**
 * SpecVisualName — the name of a part an Add has just written, typed in
 * its row. The text's face leaves the new name selected so the next
 * keys replace it; here the name is a field that holds the focus, whole
 * and selected.
 *
 * Enter, or leaving the field, gives the name; Escape, and a name left
 * as it was, give none. A name its section already holds, and no name,
 * are marked and never given.
 */

import { Input } from 'antd';
import type React from 'react';
import { useState } from 'react';

const MONO = "'SF Mono', 'Fira Code', monospace";

interface SpecVisualNameProps {
  name: string;
  /** The names of the other parts of its section. */
  taken: ReadonlySet<string>;
  /** The name to write, or null to keep the one the part has. */
  onName: (name: string | null) => void;
}

const SpecVisualName: React.FC<SpecVisualNameProps> = ({ name, taken, onName }) => {
  const [typed, setTyped] = useState(name);
  const next = typed.trim();
  const refused = next === '' || taken.has(next);
  const give = () => onName(refused || next === name ? null : next);
  return (
    <Input
      autoFocus
      size="small"
      value={typed}
      status={refused ? 'error' : undefined}
      onChange={(event) => setTyped(event.target.value)}
      onFocus={(event) => event.target.select()}
      onPressEnter={give}
      onBlur={give}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onName(null);
      }}
      style={{ width: 220, fontFamily: MONO, fontSize: 12, fontWeight: 600 }}
      data-testid="spec-visual-row-name-input"
    />
  );
};

export default SpecVisualName;
