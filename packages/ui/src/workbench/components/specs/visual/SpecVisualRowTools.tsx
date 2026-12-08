/**
 * SpecVisualRowTools — what an open row of a spec's page does with its
 * part: "Show in code" leads to the part in the text's own face,
 * Rename makes the part's name on its line a field, and Delete takes
 * the part's lines out of the text.
 *
 * A name given is written with every reference to the part, so nothing
 * is left leading nowhere and Rename asks nothing first.
 *
 * A Delete is one edit of the text, undone as any other, so it goes at
 * the press. Where other parts of the text refer to the part it asks
 * first and names them: their references are left as written, and not
 * every host has rules that would say they lead nowhere. Rename and
 * Delete are absent where the text takes no edit from the page.
 *
 * They stand at the end of the row's own line, in the colour of its
 * quiet words: a link's under the pointer, Delete's the colour of a
 * thing taken away.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Popconfirm } from 'antd';
import type React from 'react';
import './spec-visual.css';

interface SpecVisualRowToolsProps {
  name: string;
  /** The names of what else in the text refers to the part. */
  users: readonly string[];
  onShowCode: () => void;
  /** Null where the text takes no edit from the page. */
  onRename: (() => void) | null;
  /** Null where the text takes no edit from the page. */
  onRemove: (() => void) | null;
}

const SpecVisualRowTools: React.FC<SpecVisualRowToolsProps> = ({ name, users, onShowCode, onRename, onRemove }) => {
  const t = useT();
  const remove = (onClick?: () => void) => (
    <button
      type="button"
      className="oh-spec-visual-tool oh-spec-visual-tool-danger"
      onClick={onClick}
      data-testid="spec-visual-row-delete"
    >
      {t('workbench.editors.spec.visual.delete')}
    </button>
  );
  return (
    <span
      style={{ display: 'inline-flex', alignItems: 'baseline', gap: 12, marginInlineStart: 6, whiteSpace: 'nowrap' }}
    >
      <button type="button" className="oh-spec-visual-tool" onClick={onShowCode} data-testid="spec-visual-row-code">
        {t('workbench.editors.spec.visual.showInCode')}
      </button>
      {onRename !== null && (
        <button type="button" className="oh-spec-visual-tool" onClick={onRename} data-testid="spec-visual-row-rename">
          {t('workbench.editors.spec.visual.rename')}
        </button>
      )}
      {onRemove !== null &&
        (users.length === 0 ? (
          remove(onRemove)
        ) : (
          <Popconfirm
            title={t('workbench.editors.spec.visual.deleteTitle', { name })}
            description={t('workbench.editors.spec.visual.deleteUsedBy', { names: users.join(', ') })}
            okText={t('workbench.editors.spec.visual.delete')}
            okButtonProps={{ danger: true }}
            placement="bottomRight"
            styles={{ root: { maxWidth: 360 } }}
            onConfirm={onRemove}
          >
            {remove()}
          </Popconfirm>
        ))}
    </span>
  );
};

export default SpecVisualRowTools;
