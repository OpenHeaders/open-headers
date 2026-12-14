/**
 * SpecVisualFields — what a part of a spec's text can say and does not
 * yet, behind one closed fold at the foot of its open row: a press for
 * each field (`SpecVisualFieldPresses`), worded by the keyword the text
 * would write it under, as the part's card words what it has no reading
 * of.
 *
 * An entry that says one line of its own — an example — has the same
 * fold for what it can say itself, at the end of that line (`onLine`):
 * its press stands on the line, quiet, and its fields open under the
 * line. A field a card lists by its name has a fold of its own for all
 * it says, and what it lacks is a line of that fold
 * (`SpecVisualFieldMore`).
 *
 * A press writes the field as its part's, or its entry's, last lines;
 * the row then reads it as it reads the rest, and the fold lists one
 * field fewer. The fold stays open for the next one, and closes with
 * its row.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import type { SpecPartField } from '../spec-part-fields';
import SpecVisualFieldPresses from './SpecVisualFieldPresses';
import SpecVisualFoldPress from './SpecVisualFoldPress';

// On an entry's line the fold's two parts are the line's own: its press among the line's words, its fields under them.
const ON_LINE_STYLE: React.CSSProperties = { display: 'contents' };
// Under the line whole, which wraps its words.
const UNDER_LINE_STYLE: React.CSSProperties = { flexBasis: '100%', padding: '2px 0 2px 13px' };

interface SpecVisualFieldsProps {
  fields: readonly SpecPartField[];
  onField: (field: SpecPartField) => void;
  /** The fold is an entry's own, at the end of its line. */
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
      <SpecVisualFieldPresses fields={fields} onField={onField} />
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
