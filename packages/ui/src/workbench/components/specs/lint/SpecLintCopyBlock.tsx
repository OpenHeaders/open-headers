/**
 * A text of the Lint panel that a person takes elsewhere — a line for a
 * shell, a file for a pipeline — in a block that wraps its lines and
 * scrolls a long text inside itself, with a Copy that answers as the
 * Copy above the spec's text does. Where the spec's path
 * is held back the text names no file, and one sentence says what to
 * type in place of the command's word for one.
 */

import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { SPEC_LINT_FILE_PLACEHOLDER } from './spec-lint-command';

export interface SpecLintCopyBlockProps {
  text: string;
  /** Whether the text names the spec's own file; false where its path is held back. */
  namesFile: boolean;
  /** The test ids of the block, of the sentence for a held path and of Copy. */
  ids: { block: string; held: string; copy: string };
}

/** A longer text scrolls inside its block, so the panel stays in a short window and Copy stays in view. */
const BLOCK_MAX_HEIGHT = 240;

const SpecLintCopyBlock: React.FC<SpecLintCopyBlockProps> = ({ text, namesFile, ids }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [copied, setCopied] = useState(false);
  const copyText = () => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  const copyLabel = t('shared.action.copy');

  return (
    <>
      <pre
        style={{
          margin: 0,
          padding: '8px 10px',
          fontSize: 11,
          lineHeight: 1.5,
          color: token.colorText,
          background: token.colorBgLayout,
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 6,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          maxHeight: BLOCK_MAX_HEIGHT,
          overflowY: 'auto',
        }}
        data-testid={ids.block}
      >
        {text}
      </pre>
      {!namesFile && (
        <span data-testid={ids.held}>
          {t('workbench.editors.spec.lint.command.pathHeld', { placeholder: SPEC_LINT_FILE_PLACEHOLDER })}
        </span>
      )}
      <div>
        <Tooltip title={copied ? t('workbench.markdown.copied') : copyLabel} placement="top">
          <Button
            size="small"
            style={{ fontSize: 11 }}
            icon={copied ? <CheckOutlined /> : <CopyOutlined />}
            onClick={copyText}
            data-testid={ids.copy}
          >
            {copyLabel}
          </Button>
        </Tooltip>
      </div>
    </>
  );
};

export default SpecLintCopyBlock;
