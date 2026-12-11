/**
 * SpecVisualStrip — the sections of a spec's page as tabs over them: a
 * name and how many parts the section holds. A press asks for the
 * section, as its sidebar row does, and the page brings it to its top;
 * the section the page's view starts in is marked.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, theme } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecPageSection } from '../spec-page';

interface SpecVisualStripProps {
  sections: readonly SpecPageSection[];
  /** The outline key of the section the page's view starts in. */
  inView: string | null;
  onReveal: (outlineKey: string) => void;
}

const SpecVisualStrip: React.FC<SpecVisualStripProps> = ({ sections, inView, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2 }} data-testid="spec-visual-strip">
      {sections.map((section) => {
        const marked = section.outlineKey === inView;
        return (
          <Button
            key={section.outlineKey}
            size="small"
            type="text"
            aria-current={marked ? 'true' : undefined}
            onClick={() => onReveal(section.outlineKey)}
            style={marked ? { color: token.colorPrimary, background: token.colorPrimaryBg } : undefined}
            data-testid="spec-visual-strip-section"
            data-section={section.outlineKey}
          >
            {specOutlineGroupLabel(section.outlineKey, t) ?? section.text}
            <span style={{ color: marked ? undefined : token.colorTextTertiary, fontSize: SPEC_SMALL }}>{section.count}</span>
          </Button>
        );
      })}
    </div>
  );
};

export default SpecVisualStrip;
