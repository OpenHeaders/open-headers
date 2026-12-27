/**
 * The text a row of the start page would put in the editor, read beside
 * the rows — headed by the row's own name, with the lines that row
 * switches on marked. It is read, never typed in.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { RulesFileStarterLine } from './rules-file-starter';

/** The box's width: a start's longest line at the box's letter size, and its padding. */
export const START_PREVIEW_WIDTH_PX = 496;

interface RulesFileStartPreviewProps {
  /** The name of the row whose text is shown. */
  of: string;
  lines: readonly RulesFileStarterLine[];
}

const RulesFileStartPreview: React.FC<RulesFileStartPreviewProps> = ({ of, lines }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div
      style={{ flex: `0 0 ${START_PREVIEW_WIDTH_PX}px`, display: 'flex', flexDirection: 'column', gap: 6 }}
      data-testid="rules-file-start-preview"
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          fontSize: 10,
          color: token.colorTextTertiary,
        }}
      >
        <span style={{ fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          {t('workbench.editors.spec.rulesFile.start.preview')}
        </span>
        <span data-testid="rules-file-start-preview-of">{of}</span>
      </div>
      <pre
        style={{
          margin: 0,
          padding: '10px 0',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: token.borderRadius,
          background: token.colorFillQuaternary,
          fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
          fontSize: 11,
          lineHeight: 1.55,
          color: token.colorTextSecondary,
          whiteSpace: 'pre',
          overflow: 'hidden',
        }}
      >
        {lines.map((line, index) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: a text's lines, never reordered
            key={index}
            data-on={line.on ? 'true' : undefined}
            style={{
              padding: '0 12px',
              minHeight: '1.55em',
              ...(line.on
                ? {
                    boxShadow: `inset 2px 0 0 ${token.colorPrimary}`,
                    background: token.colorPrimaryBg,
                    color: token.colorText,
                  }
                : line.text.trimStart().startsWith('#')
                  ? { color: token.colorTextQuaternary }
                  : {}),
            }}
          >
            {line.text}
          </div>
        ))}
      </pre>
    </div>
  );
};

export default RulesFileStartPreview;
