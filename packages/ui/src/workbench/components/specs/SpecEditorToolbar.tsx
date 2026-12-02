/**
 * SpecEditorToolbar — the row between a spec tab's header and its text:
 * the format and syntax marks on the left; on the right Go to symbol,
 * the shared Find / Replace / Format cluster, the Editor menu and
 * Copy, each an icon and a name (the Response body row's shape).
 * Nothing here floats over the text.
 *
 * On a text that says its own syntax (YAML or JSON) the syntax mark is
 * the compose bars' picker: it shows what the text is, and picking the
 * other one converts the text.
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
import { EncodingPicker, type EncodingPickerOption } from '../shared/EncodingPicker';
import { SPEC_FORMAT_LABELS } from './spec-format-labels';
import { SPEC_TEXT_SYNTAX_LABELS, type SpecTextSyntax } from './spec-text-syntax';

const MARK_STYLE: React.CSSProperties = { fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 };

const SYNTAX_OPTIONS: ReadonlyArray<EncodingPickerOption<SpecTextSyntax>> = [
  { value: 'yaml', label: SPEC_TEXT_SYNTAX_LABELS.yaml, icon: 'yaml' },
  { value: 'json', label: SPEC_TEXT_SYNTAX_LABELS.json, icon: 'json' },
];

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
  /** The plain syntax mark — a root whose syntax is its file's. */
  syntaxLabel: string;
  /** What the text is written in, where the text says: the mark is then
   *  a picker, and picking the other syntax asks for the conversion. */
  syntax: SpecTextSyntax | null;
  onConvert: (to: SpecTextSyntax) => void;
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
  syntax,
  onConvert,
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
      {syntax === null ? (
        <Tag style={MARK_STYLE} data-testid="spec-syntax">
          {syntaxLabel}
        </Tag>
      ) : (
        <EncodingPicker
          value={syntax}
          options={SYNTAX_OPTIONS}
          onChange={(picked) => {
            if (picked !== syntax) onConvert(picked);
          }}
          testId="spec-syntax"
        />
      )}
      {/* One group, kept to the right: in a narrow pane the buttons
          drop under the marks together and break among themselves. */}
      <div style={BUTTONS_STYLE} data-testid="spec-toolbar-buttons">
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
