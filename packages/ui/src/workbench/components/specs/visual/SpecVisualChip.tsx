/**
 * SpecVisualChip — a member of a list as a chip on a spec's page, with a
 * press of its own that asks for the member to be held no longer: a
 * value a schema allows, a tag an operation names. What the chip reads
 * as is its host's — a word, or the link that leads to the part the
 * member names. Nothing taken is kept here: the chip stands until the
 * text says the member is gone.
 *
 * The press goes with its chip: where the focus goes then is the page's
 * to say.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tag } from 'antd';
import type React from 'react';
import { CHIP_STYLE } from '../../panels/spec-preview/SpecCardView';

interface SpecVisualChipProps {
  /** What the member reads as: the press that takes it out says it. */
  reads: string;
  /** The member as the text says it. */
  value: string;
  /** Said when the pointer rests on the chip. */
  title?: string;
  /** The member is to be held no longer. */
  onOut: () => void;
  testId: string;
  children: React.ReactNode;
}

const SpecVisualChip: React.FC<SpecVisualChipProps> = ({ reads, value, title, onOut, testId, children }) => {
  const t = useT();
  return (
    <Tag
      closable={{ 'aria-label': t('workbench.editors.spec.visual.removeMember', { value: reads }) }}
      onClose={(event) => {
        // The chip stands until the text says the member is gone.
        event.preventDefault();
        onOut();
      }}
      style={CHIP_STYLE}
      title={title}
      data-testid={testId}
      data-value={value}
    >
      {children}
    </Tag>
  );
};

export default SpecVisualChip;
