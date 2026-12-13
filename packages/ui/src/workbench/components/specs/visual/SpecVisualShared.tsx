/**
 * SpecVisualShared — the two presses at the foot of a schema a part of
 * a spec's text writes in place, each of which has it written as a
 * reference to a reusable schema. Nothing is kept here: the box over
 * the foot follows the text.
 *
 * The first makes a reusable schema of the one written there: its field
 * takes the name that schema is to go by — any a component can, that no
 * reusable schema of the text goes by. The second names one the text
 * holds already, picked from the page's own list of them; it stands
 * only where the text holds one. Both say their words with no mark: they
 * write no member more, and what either gives takes the foot away, so
 * neither takes the focus back for it (`SpecVisualAdd`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { specNameRefuses } from '../spec-value-names';
import type { SpecValueShared } from '../spec-value-shapes';
import SpecVisualAdd from './SpecVisualAdd';
import SpecVisualKnown from './SpecVisualKnown';
import SpecVisualPick from './SpecVisualPick';
import { existingItemText, extractSchemaText } from './spec-entry-words';
import { ENTRY_FIELD_STYLE, OFFER_LIST_STYLE } from './spec-field-styles';
import './spec-visual.css';

interface SpecVisualSharedProps {
  shared: SpecValueShared;
  /** The reusable schema the one written here is a reference to from now on, by its name; `made` for one made of it. */
  onShared: (name: string, made: boolean) => void;
}

const SpecVisualShared: React.FC<SpecVisualSharedProps> = ({ shared, onShared }) => {
  const t = useT();
  const { name, offers } = shared;
  return (
    <span className="oh-spec-visual-adds">
      <SpecVisualAdd
        testId="spec-visual-schema-extract"
        label={extractSchemaText(t)}
        plain
        leaves
        onGive={(typed) => onShared(typed, true)}
        field={(give) => (
          <SpecVisualKnown
            text=""
            known={name.known}
            refuses={(typed) => specNameRefuses(name, typed)}
            onGive={give}
            style={ENTRY_FIELD_STYLE}
            testId="spec-visual-schema-name"
          />
        )}
      />
      {offers.length > 0 && (
        <SpecVisualAdd
          testId="spec-visual-schema-existing"
          label={existingItemText(t)}
          plain
          leaves
          onGive={(picked) => {
            const offer = offers.find(({ written }) => written === picked);
            if (offer !== undefined) onShared(offer.name, false);
          }}
          field={(give) => (
            <SpecVisualPick
              text=""
              options={offers.map(({ written, name: label }) => ({ value: written, label }))}
              onGive={give}
              style={OFFER_LIST_STYLE}
            />
          )}
        />
      )}
    </span>
  );
};

export default SpecVisualShared;
