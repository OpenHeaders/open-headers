/**
 * CodeEditorCopyAction — Copy for a code view: the view's whole text,
 * every line of it and not only those in sight, goes to the clipboard,
 * and the mark is a tick for a moment after.
 */

import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip } from 'antd';
import type React from 'react';
import { useState } from 'react';

/** How long the tick stands after a copy. */
const COPIED_MS = 1500;

interface CodeEditorCopyActionProps {
  /** The view's whole text, read at the press; null while no view is mounted, and then nothing is copied. */
  getText: () => string | null;
  iconsOnly?: boolean;
  disabled?: boolean;
}

const CodeEditorCopyAction: React.FC<CodeEditorCopyActionProps> = ({
  getText,
  iconsOnly = false,
  disabled = false,
}) => {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const copyText = t('shared.action.copy');
  const copy = () => {
    const text = getText();
    if (text === null) return;
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), COPIED_MS);
    });
  };

  return (
    <Tooltip title={copied ? t('workbench.markdown.copied') : copyText} placement="top">
      <Button
        size="small"
        type="text"
        className="oh-code-editor-copy"
        icon={copied ? <CheckOutlined /> : <CopyOutlined />}
        disabled={disabled}
        onClick={copy}
        aria-label={copyText}
        data-testid="code-editor-copy"
        data-copied={copied}
      >
        {iconsOnly ? null : copyText}
      </Button>
    </Tooltip>
  );
};

export default CodeEditorCopyAction;
