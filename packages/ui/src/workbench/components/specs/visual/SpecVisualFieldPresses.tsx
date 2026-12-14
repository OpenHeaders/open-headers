/**
 * SpecVisualFieldPresses — the fields a part, a field or an entry of a
 * spec's text can say and does not yet, a press each, worded by the
 * keyword the text would write it under. A press asks for the field
 * written; what holds the presses says where they stand.
 */

import { PlusOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import type { SpecPartField } from '../spec-part-fields';

const MONO = "'SF Mono', 'Fira Code', monospace";

interface SpecVisualFieldPressesProps {
  fields: readonly SpecPartField[];
  onField: (field: SpecPartField) => void;
}

const SpecVisualFieldPresses: React.FC<SpecVisualFieldPressesProps> = ({ fields, onField }) => (
  <>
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
  </>
);

export default SpecVisualFieldPresses;
