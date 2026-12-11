/**
 * SpecVisualOut — what takes an entry of an open row's part out of the
 * text, at the end of the line the entry says its key on: a response,
 * on its status line. It is the word an open row's own Delete is
 * (`SpecVisualRowTools`), in the same letters: the colour of the line's
 * quiet words, and under the pointer that of a thing taken away.
 *
 * It is one edit of the text, undone as any other, so it goes at the
 * press. The press goes with its entry: where the focus goes then is
 * the page's to say.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import './spec-visual.css';

interface SpecVisualOutProps {
  onOut: () => void;
}

const SpecVisualOut: React.FC<SpecVisualOutProps> = ({ onOut }) => {
  const t = useT();
  return (
    <button
      type="button"
      className="oh-spec-visual-tool oh-spec-visual-tool-danger"
      onClick={onOut}
      data-testid="spec-visual-entry-delete"
    >
      {t('workbench.editors.spec.visual.delete')}
    </button>
  );
};

export default SpecVisualOut;
