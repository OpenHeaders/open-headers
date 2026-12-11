/**
 * SpecCardNames — the names of entries that stand in for one another,
 * one under another down the side of the one shown: a content type's
 * examples, each by the name its author gave it. The one shown is
 * marked, a press on another shows it; a name longer than the list's
 * room is cut short and said whole on hover.
 *
 * A member is what stands at its place in the list, as a strip's is
 * (`SpecCardStrip`).
 */

import type React from 'react';

interface SpecCardNamesProps {
  names: readonly string[];
  /** The place of the member shown. */
  shown: number;
  onPick: (name: string) => void;
}

const SpecCardNames: React.FC<SpecCardNamesProps> = ({ names, shown, onPick }) => (
  <div className="oh-spec-card-names" data-testid="spec-card-names">
    {names.map((name, place) => {
      const on = place === shown;
      return (
        <button
          // biome-ignore lint/suspicious/noArrayIndexKey: a member named anew keeps its place, and what is drawn there
          key={place}
          type="button"
          aria-pressed={on}
          className={on ? 'oh-spec-card-turn oh-spec-card-turn-on' : 'oh-spec-card-turn'}
          title={name}
          onClick={() => onPick(name)}
          data-testid="spec-card-turn"
          data-name={name}
          data-on={on}
        >
          <span className="oh-spec-card-name">{name}</span>
        </button>
      );
    })}
  </div>
);

export default SpecCardNames;
