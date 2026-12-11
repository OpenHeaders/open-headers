/**
 * SpecVisualOut — what takes an entry of an open row's part out of the
 * text. At the end of the line the entry says its key on — a response,
 * on its status line — it is the word an open row's own Delete is
 * (`SpecVisualRowTools`), in the same letters: the colour of the line's
 * quiet words, and under the pointer that of a thing taken away. In the
 * corner of the box the entry's value is read in — an example — it is
 * that word's mark, as the corner's other actions are marks, and stays
 * in sight with them (`code-editor.less`).
 *
 * It is one edit of the text, undone as any other, so it goes at the
 * press. The press goes with its entry: where the focus goes then is
 * the page's to say.
 */

import { DeleteOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip } from 'antd';
import type React from 'react';
import './spec-visual.css';

interface SpecVisualOutProps {
  onOut: () => void;
  /** The press stands in the corner of a box, as a mark. */
  mark?: boolean;
}

const SpecVisualOut: React.FC<SpecVisualOutProps> = ({ onOut, mark = false }) => {
  const t = useT();
  const word = t('workbench.editors.spec.visual.delete');
  if (mark) {
    return (
      <Tooltip title={word} placement="top">
        <Button
          size="small"
          type="text"
          className="oh-code-editor-stays"
          icon={<DeleteOutlined />}
          onClick={onOut}
          aria-label={word}
          data-testid="spec-visual-entry-delete"
        />
      </Tooltip>
    );
  }
  return (
    <button
      type="button"
      className="oh-spec-visual-tool oh-spec-visual-tool-danger"
      onClick={onOut}
      data-testid="spec-visual-entry-delete"
    >
      {word}
    </button>
  );
};

export default SpecVisualOut;
