/**
 * SpecEditorToolbar — the row between a spec tab's header and its text:
 * the format and syntax marks on the left, both at the picker's size in
 * every spec (`SpecFormatMark`); on the right Go to symbol,
 * then the buttons every text's row holds (`TextToolbarButtons`: the
 * shared Find / Replace / Format cluster, the Editor menu and Copy),
 * each an icon and a name (the Response body row's shape). Nothing here
 * floats over the text. The row is the text's: a tab that shows its
 * Visual face draws none.
 *
 * On a text that says its own syntax (YAML or JSON) the syntax mark is
 * the compose bars' picker: it shows what the text is, and picking the
 * other one converts the text. On a text that can be upgraded the format
 * mark is that picker too: its other line asks for the upgrade.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { GoToIcon } from '@openheaders/ui/shared/icons';
import { Button } from 'antd';
import type React from 'react';
import type { LanguageId } from '../../languages/registry';
import type { CodeEditorActionsTarget } from '../shared/CodeEditorActions';
import { EncodingPicker, type EncodingPickerOption } from '../shared/EncodingPicker';
import { SpecFormatMark, SpecPlainMark } from './SpecFormatMark';
import { SPEC_TEXT_SYNTAX_LABELS, type SpecTextSyntax } from './spec-text-syntax';
import TextToolbarButtons from './TextToolbarButtons';

const SYNTAX_OPTIONS: ReadonlyArray<EncodingPickerOption<SpecTextSyntax>> = [
  { value: 'yaml', label: SPEC_TEXT_SYNTAX_LABELS.yaml, icon: 'yaml' },
  { value: 'json', label: SPEC_TEXT_SYNTAX_LABELS.json, icon: 'json' },
];

interface SpecEditorToolbarProps {
  /** The spec's format as its text says it: its family's name and the version the text declares. */
  formatLabel: string;
  /** The format the text can be upgraded to, as a mark says it; null for a text no upgrade is offered for. */
  upgradeTo: string | null;
  onUpgrade: () => void;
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
  formatLabel,
  upgradeTo,
  onUpgrade,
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
  const t = useT();

  return (
    <div
      style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, rowGap: 4, paddingBottom: 6 }}
      data-testid="spec-toolbar"
    >
      <SpecFormatMark label={formatLabel} upgradeTo={upgradeTo} onUpgrade={onUpgrade} testId="spec-format" />
      {syntax === null ? (
        <SpecPlainMark testId="spec-syntax">{syntaxLabel}</SpecPlainMark>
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
      <TextToolbarButtons
        language={language}
        actionsTarget={actionsTarget}
        wrap={wrap}
        onWrapChange={onWrapChange}
        getText={getText}
      >
        <Button size="small" type="text" icon={<GoToIcon />} onClick={onGoToSymbol} data-testid="spec-go-to-symbol">
          {t('workbench.editors.spec.toolbar.goToSymbol')}
        </Button>
      </TextToolbarButtons>
    </div>
  );
};

export default SpecEditorToolbar;
