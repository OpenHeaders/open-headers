/**
 * TextToolbarButtons — the buttons of the row above a tab's text, kept
 * to the right: whatever the tab leads with, then the shared Find /
 * Replace / Format cluster, the Editor menu and Copy, each an icon and a
 * name. A spec's tab and the rules file's tab both draw it; nothing here
 * floats over the text.
 */

import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { useEffect, useState } from 'react';
import type { LanguageId } from '../../languages/registry';
import CodeEditorActions, { type CodeEditorActionsTarget } from '../shared/CodeEditorActions';
import EditorViewMenu from '../shared/EditorViewMenu';

const BUTTONS_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  justifyContent: 'flex-end',
  gap: 8,
  rowGap: 4,
  marginInlineStart: 'auto',
};

interface TextToolbarButtonsProps {
  language: LanguageId;
  /** The mounted editor's action surface — the cluster drives it. */
  actionsTarget: React.RefObject<CodeEditorActionsTarget | null>;
  wrap: boolean;
  onWrapChange: (next: boolean) => void;
  /** The text as it stands, read at the click. */
  getText: () => string;
  /** The tab's own buttons, before the cluster. */
  children?: React.ReactNode;
}

const TextToolbarButtons: React.FC<TextToolbarButtonsProps> = ({
  language,
  actionsTarget,
  wrap,
  onWrapChange,
  getText,
  children,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const [copied, setCopied] = useState(false);
  // The check stands a beat; a row that goes first takes its timer with it.
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copyText = () => {
    void navigator.clipboard.writeText(getText()).then(() => setCopied(true));
  };
  const copyLabel = t('shared.action.copy');

  return (
    // One group, kept to the right: in a narrow pane the buttons drop
    // under what the row leads with together and break among themselves.
    <div style={BUTTONS_STYLE} data-testid="spec-toolbar-buttons">
      {children}
      <CodeEditorActions target={actionsTarget} language={language} />
      <EditorViewMenu wrap={wrap} onWrapChange={onWrapChange} data-testid="spec-editor-menu" />
      <span
        aria-hidden="true"
        style={{ width: 1, height: 16, background: token.colorBorderSecondary, margin: '0 2px' }}
      />
      <Tooltip title={copied ? t('workbench.markdown.copied') : copyLabel} placement="top">
        <Button
          size="small"
          type="text"
          icon={copied ? <CheckOutlined /> : <CopyOutlined />}
          onClick={copyText}
          aria-label={copyLabel}
          data-testid="spec-copy"
        >
          {copyLabel}
        </Button>
      </Tooltip>
    </div>
  );
};

export default TextToolbarButtons;
