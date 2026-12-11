/**
 * SpecVisualFields — what a part of a spec's text can say and does not
 * yet, behind one closed fold at the foot of its open row: a press for
 * each field, worded by the keyword the text would write it under, as
 * the part's card words what it has no reading of.
 *
 * A field of a part has the same fold for what it can say itself, at
 * the end of its own line (`onLine`): its press stands on the line,
 * quiet, and its fields open under the line.
 *
 * A press writes the field as its part's, or its field's, last lines;
 * the row then reads it as it reads the rest, and the fold lists one
 * field fewer. The fold stays open for the next one, and closes with
 * its row.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, theme } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { useState } from 'react';
import type { SpecPartField } from '../spec-part-fields';
import SpecVisualFoldPress from './SpecVisualFoldPress';

const MONO = "'SF Mono', 'Fira Code', monospace";
// On a field's line the fold's two parts are the line's own: its press among the line's words, its fields under them.
const ON_LINE_STYLE: React.CSSProperties = { display: 'contents' };
// Under the line whole, whether the line wraps its words or sets them in columns.
const UNDER_LINE_STYLE: React.CSSProperties = { flexBasis: '100%', gridColumn: '1 / -1', padding: '2px 0 2px 13px' };

interface SpecVisualFieldsProps {
  fields: readonly SpecPartField[];
  onField: (field: SpecPartField) => void;
  /** The fold is a field's own, at the end of its line. */
  onLine?: boolean;
}

const SpecVisualFields: React.FC<SpecVisualFieldsProps> = ({ fields, onField, onLine = false }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [open, setOpen] = useState(false);
  const press = (
    <SpecVisualFoldPress
      open={open}
      onToggle={() => setOpen((was) => !was)}
      title={t('workbench.editors.spec.visual.more.fields')}
      count={fields.length}
      quiet={onLine}
      padding={onLine ? '0' : '6px 0'}
      testId={onLine ? 'spec-visual-field-more-press' : 'spec-visual-fields-press'}
    />
  );
  const presses = (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 16px', paddingTop: onLine ? 0 : 4 }}>
      {fields.map((field) => (
        <Button
          key={field.keyword}
          type="link"
          size="small"
          icon={<PlusOutlined />}
          onClick={() => onField(field)}
          style={{ fontFamily: MONO, fontSize: SPEC_SMALL, padding: 0, height: 'auto' }}
          data-testid="spec-visual-field-add"
          data-field={field.keyword}
        >
          {field.keyword}
        </Button>
      ))}
    </div>
  );
  if (onLine) {
    return (
      <span style={ON_LINE_STYLE} data-testid="spec-visual-field-more" data-open={open}>
        {press}
        {open && <div style={UNDER_LINE_STYLE}>{presses}</div>}
      </span>
    );
  }
  return (
    <div
      style={{ marginTop: 12, borderTop: `1px dashed ${token.colorBorder}` }}
      data-testid="spec-visual-fields"
      data-open={open}
    >
      {press}
      {open && (
        <div style={{ paddingInlineStart: 17 }}>
          <div style={{ color: token.colorTextTertiary, fontSize: SPEC_SMALL }}>
            {t('workbench.editors.spec.visual.more.fieldsNote')}
          </div>
          {presses}
        </div>
      )}
    </div>
  );
};

export default SpecVisualFields;
