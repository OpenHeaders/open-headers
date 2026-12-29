/**
 * A text of the Lint panel that a person takes elsewhere — a line for a
 * shell, a file for a pipeline — in a block that wraps its lines and
 * scrolls a long text inside itself, with a copy mark in its corner that
 * answers as the Copy above the spec's text does. A file is named in a
 * head over its text, where its copy mark sits. Where the spec's path
 * is held back the text names no file, and one sentence says what to
 * type in place of the command's word for one.
 */

import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { useEffect, useState } from 'react';
import { SPEC_LINT_FILE_PLACEHOLDER } from './spec-lint-command';

export interface SpecLintCopyBlockProps {
  text: string;
  /** The name the text is saved under, where it is a file. */
  fileName?: string;
  /** Whether the text names the spec's own file; false where its path is held back. */
  namesFile: boolean;
  /** The test ids of the block, of the sentence for a held path and of the copy mark. */
  ids: { block: string; held: string; copy: string };
}

/** A longer text scrolls inside its block, so the panel stays in a short window and the copy mark stays in view. */
const BLOCK_MAX_HEIGHT = 240;

const SpecLintCopyBlock: React.FC<SpecLintCopyBlockProps> = ({ text, fileName, namesFile, ids }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [copied, setCopied] = useState(false);
  // The check stands a beat; a block that goes first takes its timer with it.
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copyText = () => {
    void navigator.clipboard.writeText(text).then(() => setCopied(true));
  };
  const copyLabel = t('shared.action.copy');
  const edge = `1px solid ${token.colorBorderSecondary}`;

  const copy = (
    <Tooltip title={copied ? t('workbench.markdown.copied') : copyLabel} placement="top">
      <Button
        size="small"
        type="text"
        aria-label={copyLabel}
        style={{ flex: 'none', color: token.colorTextTertiary }}
        icon={copied ? <CheckOutlined /> : <CopyOutlined />}
        onClick={copyText}
        data-testid={ids.copy}
      />
    </Tooltip>
  );

  return (
    <>
      <div style={{ border: edge, borderRadius: 6, background: token.colorBgLayout }}>
        {fileName !== undefined && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 4px 3px 12px', borderBottom: edge }}>
            <span
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: 11,
                fontFamily: token.fontFamilyCode,
                color: token.colorTextTertiary,
                overflowWrap: 'anywhere',
              }}
              data-testid={`${ids.block}-name`}
            >
              {fileName}
            </span>
            {copy}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
          <pre
            style={{
              flex: 1,
              minWidth: 0,
              margin: 0,
              padding: fileName === undefined ? '8px 4px 8px 12px' : '8px 12px',
              fontSize: 12,
              lineHeight: '19px',
              fontFamily: token.fontFamilyCode,
              color: token.colorText,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              maxHeight: BLOCK_MAX_HEIGHT,
              overflowY: 'auto',
            }}
            data-testid={ids.block}
          >
            {text}
          </pre>
          {fileName === undefined && <span style={{ flex: 'none', padding: '5px 4px 0 0' }}>{copy}</span>}
        </div>
      </div>
      {!namesFile && (
        <span data-testid={ids.held}>
          {t('workbench.editors.spec.lint.command.pathHeld', { placeholder: SPEC_LINT_FILE_PLACEHOLDER })}
        </span>
      )}
    </>
  );
};

export default SpecLintCopyBlock;
