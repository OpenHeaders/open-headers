/**
 * The Lint panel's "Command" tab — the line that checks the spec's saved
 * file outside the app (`spec-lint-command`), where to run it, and a
 * Copy that answers as the Copy above the spec's text does. Where the
 * spec's path is held back the line names no file, and one sentence says
 * what to type in its place.
 */

import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { SPEC_LINT_FILE_PLACEHOLDER, specLintCommandLine } from './spec-lint-command';

export interface SpecLintCommandProps {
  /** The spec's folder, from the workspace folder's root. */
  specPath: string;
  /** The spec's root file, under the name it is saved with. */
  rootFileName: string;
}

const SpecLintCommand: React.FC<SpecLintCommandProps> = ({ specPath, rootFileName }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [copied, setCopied] = useState(false);
  const { line, namesFile } = specLintCommandLine(specPath, rootFileName);
  const copyLine = () => {
    void navigator.clipboard.writeText(line).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  const copyLabel = t('shared.action.copy');

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: token.colorTextSecondary }}
      data-testid="spec-lint-command"
    >
      <span data-testid="spec-lint-command-how">{t('workbench.editors.spec.lint.command.how')}</span>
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
        }}
        data-testid="spec-lint-command-line"
      >
        {line}
      </pre>
      {!namesFile && (
        <span data-testid="spec-lint-command-held">
          {t('workbench.editors.spec.lint.command.pathHeld', { placeholder: SPEC_LINT_FILE_PLACEHOLDER })}
        </span>
      )}
      <div>
        <Tooltip title={copied ? t('workbench.markdown.copied') : copyLabel} placement="top">
          <Button
            size="small"
            style={{ fontSize: 11 }}
            icon={copied ? <CheckOutlined /> : <CopyOutlined />}
            onClick={copyLine}
            data-testid="spec-lint-command-copy"
          >
            {copyLabel}
          </Button>
        </Tooltip>
      </div>
    </div>
  );
};

export default SpecLintCommand;
