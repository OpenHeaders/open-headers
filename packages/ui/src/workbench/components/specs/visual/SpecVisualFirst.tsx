/**
 * SpecVisualFirst — what stands in a section of a spec's page that
 * holds nothing yet: the press that writes its first, saying what it
 * adds in words (`spec-prompt-words`), as the press at the foot of
 * entries that stand one under another does. The spec's tab writes the
 * first as its format words it; the section then reads what the part
 * says, and the press is gone with the nothing it stood for.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { promptText } from './spec-prompt-words';
import './spec-visual.css';

interface SpecVisualFirstProps {
  /** The keyword the text would write the section's own under. */
  keyword: string;
  /** The word for it, as the section's heading reads. */
  word: string;
  onFirst: () => void;
}

const SpecVisualFirst: React.FC<SpecVisualFirstProps> = ({ keyword, word, onFirst }) => {
  const t = useT();
  return (
    <button
      type="button"
      className="oh-spec-visual-tool oh-spec-visual-add-worded"
      onClick={onFirst}
      data-testid="spec-visual-first"
      data-field={keyword}
    >
      <PlusOutlined />
      {promptText(word, t)}
    </button>
  );
};

export default SpecVisualFirst;
