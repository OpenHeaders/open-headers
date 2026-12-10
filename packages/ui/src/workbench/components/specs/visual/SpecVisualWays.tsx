/**
 * SpecVisualWays — whose an operation's ways to sign in are, on a spec's
 * page: the document's, its own, or none. The three stand whole beside
 * the heading of the ways (`SpecVisualChoice`), the one the text says
 * marked; a press on another asks for it, and the spec's tab writes what
 * says it. Nothing pressed is kept here: the mark, and the ways under
 * the heading, follow the text.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useRef } from 'react';
import type { SpecCardWaysOf } from '../spec-card';
import SpecVisualChoice from './SpecVisualChoice';

const WHOSE: readonly SpecCardWaysOf[] = ['document', 'own', 'none'];

const WORDS: Record<SpecCardWaysOf, MessageKey> = {
  document: 'workbench.editors.spec.visual.ways.document',
  own: 'workbench.editors.spec.visual.ways.own',
  none: 'workbench.editors.spec.visual.ways.none',
};

interface SpecVisualWaysProps {
  /** Whose the ways are, as the text says. */
  whose: SpecCardWaysOf;
  /** Another of the three for the text to say. */
  onWhose: (whose: SpecCardWaysOf) => void;
}

const SpecVisualWays: React.FC<SpecVisualWaysProps> = ({ whose, onWhose }) => {
  const t = useT();
  const setRef = useRef<HTMLDivElement>(null);
  return (
    <span data-testid="spec-visual-ways" data-whose={whose}>
      <SpecVisualChoice
        text={whose}
        values={WHOSE}
        wording={(value) => t(WORDS[value])}
        onValue={onWhose}
        setRef={setRef}
      />
    </span>
  );
};

export default SpecVisualWays;
