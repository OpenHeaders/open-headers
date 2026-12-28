/**
 * SpecVisualStrip — the sections of a spec's page as tabs over them: a
 * name and how many parts the section holds, none where the text holds
 * none of its kind. A press asks the page for the section, which brings
 * it to its top; the section the page's view starts in is marked.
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
  /** Asks for a section by its own name. */
  onSection: (section: SpecPageSection) => void;
}

const SpecVisualStrip: React.FC<SpecVisualStripProps> = ({ sections, inView, onSection }) => {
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
            onClick={() => onSection(section)}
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
