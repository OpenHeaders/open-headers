/**
 * CodeEditorActions — the Find / Replace / Format / Copy button cluster
 * for a mounted CodeEditor. CodeEditor renders it as its hover corner
 * overlay by default; hosts that own a toolbar row above the editor
 * (e.g. the Body tab's encoding picker) render it there instead via
 * `actions="external"` + `actionsRef`, which keeps the buttons out of
 * the buffer so they never cover long first lines.
 *
 * What a buffer offers follows whether it can be typed in: Replace and
 * Format where it can, Copy of its whole text where it is only read. A
 * small value shown in place has Copy alone (`copyAlone`), typed in or
 * not: the other actions would cover its first line.
 *
 * One look across the API client: every toolbar row shows icon + name
 * for each action, by construction — the compact icon-only form is the
 * corner overlay's alone (`iconsOnly`), where text would cover the
 * buffer it floats over.
 */

import { AlignLeftOutlined, SearchOutlined, SwapOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import type React from 'react';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useShortcutLabel } from '../../hooks/useWorkspaceShortcuts';
import { type LanguageId, toMonacoLanguage } from '../../languages/registry';
import CodeEditorCopyAction from './CodeEditorCopyAction';

/** Monaco language ids that have a registered formatter — Monaco's
 *  built-in LSP (JSON / CSS / HTML), our Prettier provider (JS / XML /
 *  YAML) or the core GraphQL printer. `plaintext` stays off. The set is
 *  source-of-truth constant: adding a language here requires adding a
 *  provider somewhere Monaco can see. */
const MONACO_FORMATTABLE_LANGUAGES = new Set(['javascript', 'json', 'css', 'html', 'xml', 'graphql', 'yaml']);

export function isFormattableLanguage(language: LanguageId): boolean {
  return MONACO_FORMATTABLE_LANGUAGES.has(toMonacoLanguage(language));
}

/** Imperative surface a CodeEditor exposes (via `actionsRef`) so an
 *  externally-rendered cluster can drive it. */
export interface CodeEditorActionsTarget {
  find: () => void;
  replace: () => void;
  format: () => void;
  /** The buffer's whole text as it stands. */
  text: () => string;
}

interface CodeEditorActionsProps {
  /** Ref populated by the CodeEditor this cluster drives. */
  target: React.RefObject<CodeEditorActionsTarget | null>;
  language: LanguageId;
  readOnly?: boolean;
  /** Copy of the buffer's whole text. A buffer that is only read offers
   *  it; a host whose own row already copies what it shows passes
   *  false. */
  copy?: boolean;
  /** The cluster is Copy alone, on a buffer that is typed in too: a
   *  small value shown in place, whose first line the other actions
   *  would cover. They stay on their chords. */
  copyAlone?: boolean;
  /** Drop the visible action names and keep the icons — the hover
   *  corner overlay inside the buffer; a toolbar row never sets it. */
  iconsOnly?: boolean;
  /** The host shows no buffer right now (a byte dump) — the cluster
   *  rests, disabled-honest. */
  disabled?: boolean;
  style?: React.CSSProperties;
}

const CodeEditorActions: React.FC<CodeEditorActionsProps> = ({
  target,
  language,
  readOnly = false,
  copyAlone = false,
  copy = readOnly || copyAlone,
  iconsOnly = false,
  disabled = false,
  style,
}) => {
  // The cluster owns its names — Find / Replace / Format on every host,
  // the same verbs the keymap and the Settings page use.
  const t = useT();
  const findText = t('shared.codeEditor.find');
  const replaceText = t('shared.codeEditor.replace');
  const formatText = t('shared.codeEditor.format');
  // Live registry hints — rebinding in Settings → Keyboard repaints
  // the tooltips, and the same settings drive the actual Monaco
  // keybindings (see monaco/editor-keybindings.ts).
  const findShortcutLabel = useShortcutLabel('find');
  const replaceShortcutLabel = useShortcutLabel('replace');
  const formatShortcutLabel = useShortcutLabel('format-code');

  // What can be done to the buffer beside reading and copying it: none of it where the cluster is Copy alone.
  const edits = !readOnly && !copyAlone;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, ...style }}>
      {!copyAlone && (
        <Tooltip title={<ShortcutHintTitle label={findShortcutLabel}>{findText}</ShortcutHintTitle>} placement="top">
          <Button
            size="small"
            type="text"
            icon={<SearchOutlined />}
            disabled={disabled}
            onClick={() => target.current?.find()}
            aria-label={findText}
            data-testid="code-editor-find"
          >
            {iconsOnly ? null : findText}
          </Button>
        </Tooltip>
      )}
      {edits && (
        <Tooltip
          title={<ShortcutHintTitle label={replaceShortcutLabel}>{replaceText}</ShortcutHintTitle>}
          placement="top"
        >
          <Button
            size="small"
            type="text"
            icon={<SwapOutlined />}
            disabled={disabled}
            onClick={() => target.current?.replace()}
            aria-label={replaceText}
            data-testid="code-editor-replace"
          >
            {iconsOnly ? null : replaceText}
          </Button>
        </Tooltip>
      )}
      {/* Format stays in the row whatever the language, always live —
          it resolves on the click (the editor detects a structured
          language or shows the reason inline), so the row never has a
          gap or a dead button. */}
      {edits && (
        <Tooltip
          title={<ShortcutHintTitle label={formatShortcutLabel}>{formatText}</ShortcutHintTitle>}
          placement="top"
        >
          <Button
            size="small"
            type="text"
            icon={<AlignLeftOutlined />}
            disabled={disabled}
            onClick={() => target.current?.format()}
            aria-label={formatText}
            data-testid="code-editor-format"
          >
            {iconsOnly ? null : formatText}
          </Button>
        </Tooltip>
      )}
      {copy && (
        <CodeEditorCopyAction
          getText={() => target.current?.text() ?? null}
          iconsOnly={iconsOnly}
          disabled={disabled}
        />
      )}
    </div>
  );
};

export default CodeEditorActions;
