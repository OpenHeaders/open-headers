/**
 * SpecVisualSchemeAdd — the press that gives a way to sign in a scheme
 * more, on a spec's page, and a list of ways a way more. It stands
 * after a way's last scheme, and under an operation's own last way
 * (`SpecVisualAdd`), and opens the page's own list (`SpecVisualPick`)
 * of the schemes the place can be given (`spec-value-schemes`), each by
 * its name with its type beside it. A scheme is picked, never typed;
 * the one picked is asked of the spec's tab, which writes it. Nothing
 * picked is kept here: the ways follow the text.
 */

import type React from 'react';
import type { SpecValueScheme } from '../spec-value-schemes';
import SpecVisualAdd from './SpecVisualAdd';
import SpecVisualPick from './SpecVisualPick';

const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit' };

interface SpecVisualSchemeAddProps {
  /** The schemes the place can be given: one at least. */
  schemes: readonly SpecValueScheme[];
  /** A scheme for the place to hold from now on, by its name. */
  onScheme: (name: string) => void;
}

const SpecVisualSchemeAdd: React.FC<SpecVisualSchemeAddProps> = ({ schemes, onScheme }) => (
  <SpecVisualAdd
    testId="spec-visual-scheme-add"
    onGive={onScheme}
    field={(give) => (
      <SpecVisualPick
        text=""
        options={schemes.map(({ name, detail }) => ({
          value: name,
          label: name,
          ...(detail !== undefined ? { detail } : {}),
        }))}
        onGive={give}
        style={FIELD_STYLE}
      />
    )}
  />
);

export default SpecVisualSchemeAdd;
