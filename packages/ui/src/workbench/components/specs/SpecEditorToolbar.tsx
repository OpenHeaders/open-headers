/**
 * SpecEditorToolbar — the row between a spec tab's header and its text:
 * the format and syntax marks on the left; on the right Go to symbol,
 * the shared Find / Replace / Format cluster, the Editor menu and
 * Copy, each an icon and a name (the Response body row's shape).
 * Nothing here floats over the text.
 */

import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import type { SpecFormat } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { GoToIcon } from '@openheaders/ui/shared/icons';
import { Button, Tag, Tooltip, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import type { LanguageId } from '../../languages/registry';
import CodeEditorActions, { type CodeEditorActionsTarget } from '../shared/CodeEditorActions';
import EditorViewMenu from '../shared/EditorViewMenu';
import { SPEC_FORMAT_LABELS } from './spec-format-labels';

const MARK_STYLE: React.CSSProperties = { fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 };

const BUTTONS_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  justifyContent: 'flex-end',
  gap: 8,
  rowGap: 4,
  marginInlineStart: 'auto',
};

interface SpecEditorToolbarProps {
  format: SpecFormat;
  syntaxLabel: string;
  language: LanguageId;
  /** The mounted editor's action surface — the cluster drives it. */
  actionsTarget: React.RefObject<CodeEditorActionsTarget | null>;
  wrap: boolean;
  onWrapChange: (next: boolean) => void;
  /** The text as it stands, read at the click. */
  getText: () => string;
  /** Opens the list of the spec's parts over the text. */
  onGoToSymbol: () => void;
}

const SpecEditorToolbar: React.FC<SpecEditorToolbarProps> = ({
  format,
  syntaxLabel,
  language,
  actionsTarget,
  wrap,
  onWrapChange,
  getText,
  onGoToSymbol,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const [copied, setCopied] = useState(false);
  const copyText = () => {
    void navigator.clipboard.writeText(getText()).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  const copyLabel = t('shared.action.copy');

  return (
    <div
      style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, rowGap: 4, paddingBottom: 6 }}
      data-testid="spec-toolbar"
    >
      <Tag style={MARK_STYLE} data-testid="spec-format">
        {SPEC_FORMAT_LABELS[format]}
      </Tag>
      <Tag style={MARK_STYLE} data-testid="spec-syntax">
        {syntaxLabel}
      </Tag>
      {/* One group, kept to the right: in a narrow pane the buttons
          drop under the marks together and break among themselves. */}
      <div style={BUTTONS_STYLE}>
        <Button size="small" type="text" icon={<GoToIcon />} onClick={onGoToSymbol} data-testid="spec-go-to-symbol">
          {t('workbench.editors.spec.toolbar.goToSymbol')}
        </Button>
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
    </div>
  );
};

export default SpecEditorToolbar;
