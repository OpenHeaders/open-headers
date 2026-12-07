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
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Popconfirm } from 'antd';
import type React from 'react';

const TOOL_STYLE: React.CSSProperties = { fontSize: 11, padding: 0, height: 'auto' };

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
    <Button type="link" size="small" danger onClick={onClick} style={TOOL_STYLE} data-testid="spec-visual-row-delete">
      {t('workbench.editors.spec.visual.delete')}
    </Button>
  );
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 12, whiteSpace: 'nowrap' }}>
      <Button type="link" size="small" onClick={onShowCode} style={TOOL_STYLE} data-testid="spec-visual-row-code">
        {t('workbench.editors.spec.visual.showInCode')}
      </Button>
      {onRename !== null && (
        <Button type="link" size="small" onClick={onRename} style={TOOL_STYLE} data-testid="spec-visual-row-rename">
          {t('workbench.editors.spec.visual.rename')}
        </Button>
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
