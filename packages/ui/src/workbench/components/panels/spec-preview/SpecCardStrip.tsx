/**
 * SpecCardStrip — the names of sections that stand in for one another,
 * in a row: the one shown is marked, a press on another shows it. Names
 * the document wrote — a status, a content type — are set in the
 * letters of code, and one that stands alone is a label and no press;
 * the kinds of thing an entry says are words, each with how many it
 * holds where its section says so.
 *
 * Where a host draws the shown name as a press of its own — a content
 * type the text takes another name for — that press stands in its
 * place. A member is what stands at its place in the row: one named
 * anew is the same element still, so a press that held the focus keeps
 * it.
 */

import type React from 'react';

export interface SpecCardStripMember {
  name: string;
  count?: number;
}

interface SpecCardStripProps {
  members: readonly SpecCardStripMember[];
  /** The place of the member shown. */
  shown: number;
  /** The names are the document's own. */
  entries: boolean;
  /** The shown name as its host draws it, where it does. */
  named: React.ReactNode;
  onPick: (name: string) => void;
}

const SpecCardStrip: React.FC<SpecCardStripProps> = ({ members, shown, entries, named, onPick }) => {
  const alone = entries && members.length === 1;
  return (
    <span
      className={entries ? 'oh-spec-card-strip oh-spec-card-strip-entries' : 'oh-spec-card-strip'}
      data-testid="spec-card-strip"
    >
      {members.map(({ name, count }, place) => {
        const on = place === shown;
        if (alone || (on && named !== null)) {
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a member named anew keeps its place, and what is drawn there
              key={place}
              className={alone ? 'oh-spec-card-turn oh-spec-card-turn-alone' : 'oh-spec-card-turn oh-spec-card-turn-on'}
              data-testid="spec-card-turn"
              data-name={name}
              data-on
            >
              {named ?? name}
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
            onClick={() => onPick(name)}
            data-testid="spec-card-turn"
            data-name={name}
            data-on={on}
          >
            {name}
            {count !== undefined && <span className="oh-spec-card-turn-count">{count}</span>}
          </button>
        );
      })}
    </span>
  );
};

export default SpecCardStrip;
