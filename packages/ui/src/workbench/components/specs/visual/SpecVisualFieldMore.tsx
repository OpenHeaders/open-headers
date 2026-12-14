/**
 * SpecVisualFieldMore — what a field a card lists by its name can say
 * and does not yet, as one line of the field's own fold
 * (`SpecCardFieldFold`): the fold's word for them, quiet, then a press
 * for each (`SpecVisualFieldPresses`). The fold is the press that shows
 * the line, so the line has none of its own.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import type { SpecPartField } from '../spec-part-fields';
import SpecVisualFieldPresses from './SpecVisualFieldPresses';

interface SpecVisualFieldMoreProps {
  fields: readonly SpecPartField[];
  onField: (field: SpecPartField) => void;
}

const SpecVisualFieldMore: React.FC<SpecVisualFieldMoreProps> = ({ fields, onField }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        gap: '2px 12px',
        fontSize: SPEC_SMALL,
        color: token.colorTextTertiary,
      }}
      data-testid="spec-visual-field-more"
    >
      <span>{t('workbench.editors.spec.visual.more.fields')}</span>
      <SpecVisualFieldPresses fields={fields} onField={onField} />
    </div>
  );
};

export default SpecVisualFieldMore;
