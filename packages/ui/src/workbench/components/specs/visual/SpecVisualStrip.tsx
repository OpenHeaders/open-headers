/**
 * SpecVisualStrip — the page's sections in the row under a spec tab's
 * header, where the text's face holds its buttons: a name and how many
 * parts the section holds. A press moves the focus to the section, as
 * its sidebar row does; the section the focus is in is marked.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, theme } from 'antd';
import type React from 'react';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecPageSection } from '../spec-page';

interface SpecVisualStripProps {
  sections: readonly SpecPageSection[];
  /** The outline key of the section the focus is in. */
  focused: string | null;
  onReveal: (outlineKey: string) => void;
}

const SpecVisualStrip: React.FC<SpecVisualStripProps> = ({ sections, focused, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, marginInlineStart: 'auto' }}
      data-testid="spec-visual-strip"
    >
      {sections.map((section) => {
        const marked = section.outlineKey === focused;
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
            <span style={{ color: marked ? undefined : token.colorTextTertiary, fontSize: 11 }}>{section.count}</span>
          </Button>
        );
      })}
    </div>
  );
};

export default SpecVisualStrip;
