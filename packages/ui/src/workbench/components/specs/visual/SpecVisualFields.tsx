/**
 * SpecVisualFields — what a part of a spec's text can say and does not
 * yet, behind one closed fold at the foot of its open row: a press for
 * each field, worded by the keyword the text would write it under, as
 * the part's card words what it has no reading of.
 *
 * A press writes the field as the part's last lines; the row then
 * reads it as it reads the rest, and the fold lists one field fewer.
 * The fold stays open for the next one, and closes with its row.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import type { SpecPartField } from '../spec-part-fields';
import SpecVisualFoldPress from './SpecVisualFoldPress';

const MONO = "'SF Mono', 'Fira Code', monospace";

interface SpecVisualFieldsProps {
  fields: readonly SpecPartField[];
  onField: (field: SpecPartField) => void;
}

const SpecVisualFields: React.FC<SpecVisualFieldsProps> = ({ fields, onField }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div
      style={{ marginTop: 12, borderTop: `1px dashed ${token.colorBorder}` }}
      data-testid="spec-visual-fields"
      data-open={open}
    >
      <SpecVisualFoldPress
        open={open}
        onToggle={() => setOpen((was) => !was)}
        title={t('workbench.editors.spec.visual.more.fields')}
        count={fields.length}
        padding="6px 0"
        testId="spec-visual-fields-press"
      />
      {open && (
        <div style={{ paddingInlineStart: 17 }}>
          <div style={{ color: token.colorTextTertiary, fontSize: 11 }}>
            {t('workbench.editors.spec.visual.more.fieldsNote')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 16px', paddingTop: 4 }}>
            {fields.map((field) => (
              <Button
                key={field.keyword}
                type="link"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => onField(field)}
                style={{ fontFamily: MONO, fontSize: 11, padding: 0, height: 'auto' }}
                data-testid="spec-visual-field-add"
                data-field={field.keyword}
              >
                {field.keyword}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SpecVisualFields;
