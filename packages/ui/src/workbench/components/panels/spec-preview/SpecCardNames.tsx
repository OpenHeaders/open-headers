/**
 * SpecCardNames — the names of entries that stand in for one another,
 * one under another down the side of the one shown: a content type's
 * examples, each by the name its author gave it. The one shown is
 * marked, a press on another shows it; a name longer than the list's
 * room is cut short and said whole on hover.
 *
 * A member is what stands at its place in the list, as a strip's is
 * (`SpecCardStrip`), and as there the shown name is its host's press
 * where the host draws one: a name the text takes another for. Under
 * the last stands what a host writes one more
 * by (`foot`), which stands alone where the list holds none yet.
 */

import type React from 'react';

interface SpecCardNamesProps {
  names: readonly string[];
  /** The place of the member shown. */
  shown: number;
  onPick: (name: string) => void;
  /** The shown name as its host draws it, where it does; nothing where it draws none. */
  named?: React.ReactNode;
  /** What a host writes one more by, under the names; nothing where it writes none. */
  foot?: React.ReactNode;
}

const SpecCardNames: React.FC<SpecCardNamesProps> = ({ names, shown, onPick, named = null, foot = null }) => (
  <div className="oh-spec-card-names" data-testid="spec-card-names">
    {names.map((name, place) => {
      const on = place === shown;
      if (on && named !== null) {
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a member named anew keeps its place, and what is drawn there
            key={place}
            className="oh-spec-card-turn oh-spec-card-turn-on oh-spec-card-turn-named"
            data-testid="spec-card-turn"
            data-name={name}
            data-on
          >
            {named}
          </span>
        );
      }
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
    {foot !== null && (
      <div className="oh-spec-card-names-foot" data-testid="spec-card-names-more">
        {foot}
      </div>
    )}
  </div>
);

export default SpecCardNames;
