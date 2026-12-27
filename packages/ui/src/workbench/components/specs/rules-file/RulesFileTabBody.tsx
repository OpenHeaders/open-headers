/**
 * RulesFileTabBody — one workspace's rules file in its tab
 * (`RulesFileTab`): the text, its Save and how it stands.
 *
 * A workspace has one rules file or none. With none the tab shows the
 * start page, whose rows each put their text in the editor; nothing is
 * written until Save, and until a key is typed the tab says the file is
 * not made yet (`rules-file-started`). With one, the text follows the saved one until
 * the person types in it (`use-rules-file-draft`), and Save writes it
 * whole — an emptied text too, which is never a removal.
 *
 * Where the host reads a rules file, the text is asked about after each
 * pause in typing, saved or not (`use-rules-file-check`), and the strip
 * under it says how it stands. Save, the unsaved mark and the read-only
 * line come from the editor shell, as in every editor.
 */

import { SPEC_RULES_TEXT_MAX_LENGTH } from '@openheaders/core/schemas';
import { SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID } from '@openheaders/core/sync';
import { getNumberFormat } from '@openheaders/i18n';
import { App, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect } from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider, PresenceBadge, useLocalInstanceId } from '@openheaders/ui/shared/awareness';
import { useEditorShell } from '@openheaders/ui/shared/editor-shell';
import { useSpecRulesMutator } from '@openheaders/ui/shared/hooks/mutators/useSpecRulesMutator';
import { useSpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import EditorHeader from '../../shell/EditorHeader';
import { TEXT_PAUSE_MS } from '../text-pause';
import RulesFileEditor from './RulesFileEditor';
import RulesFileEmptyState from './RulesFileEmptyState';
import RulesFileSaysLine from './RulesFileSaysLine';
import { rulesFileMark } from './rules-file-mark';
import { setRulesFileStarted } from './rules-file-started';
import { useRulesFileCheck } from './use-rules-file-check';
import { useRulesFileDraft } from './use-rules-file-draft';
import { useSettledText } from './use-settled-text';

const SURFACE_ID = 'workbench';

export interface RulesFileTabBodyProps {
  workspaceId: string | null;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

const RulesFileTabBody: React.FC<RulesFileTabBodyProps> = ({ workspaceId, onDirtyChange, registerSaveRef }) => {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { t, locale } = useLocale();
  const localInstanceId = useLocalInstanceId();
  const file = useSpecRulesFile(workspaceId);
  const draft = useRulesFileDraft(file);
  const check = useRulesFileCheck(useSettledText(draft.text, TEXT_PAUSE_MS));
  const { saveText } = useSpecRulesMutator({ workspaceId, surfaceId: SURFACE_ID });

  const { text, isDirty, nothingTyped } = draft;

  // A started text nobody typed in is a rules file not made yet: the tab's pill and the row say so.
  useEffect(() => {
    if (workspaceId === null || !nothingTyped) return;
    setRulesFileStarted(workspaceId, true);
    return () => setRulesFileStarted(workspaceId, false);
  }, [workspaceId, nothingTyped]);
  const handleSave = useCallback(async () => {
    if (text === null || !isDirty) return;
    const result = await saveText(text);
    if (result.ok) return;
    message.error(
      result.reason === 'too-long'
        ? t('workbench.editors.spec.rulesFile.tooLong', {
            max: getNumberFormat(locale).format(SPEC_RULES_TEXT_MAX_LENGTH),
          })
        : t('workbench.editors.spec.rulesFile.saveFailed'),
    );
  }, [text, isDirty, saveText, message, t, locale]);

  const handleSaveSync = useCallback(() => {
    void handleSave();
  }, [handleSave]);

  const shell = useEditorShell({
    entityType: SPEC_RULES_ENTITY_TYPE,
    entityId: SPEC_RULES_ID,
    isDirty,
    nothingTyped,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  // Starting a rules file leads to its Save, so it is offered where Save is.
  const maySave = shell.headerProps.saveStanding === 'held';

  const headerTitle = (
    <>
      {rulesFileMark(false)}
      <Typography.Text strong style={{ fontSize: 13 }} data-testid="rules-file-header-name">
        {t('workbench.sidebar.singleton.rulesFile')}
      </Typography.Text>
      <PresenceBadge entityType={SPEC_RULES_ENTITY_TYPE} entityId={SPEC_RULES_ID} excludeInstanceId={localInstanceId} />
    </>
  );

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div
        style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
        data-testid="rules-file-tab"
      >
        <EditorHeader title={headerTitle} shell={shell.headerProps} />
        {text !== null && <RulesFileSaysLine />}
        {text !== null ? (
          <RulesFileEditor
            text={text}
            onChange={draft.setText}
            standing={check.standing}
            onCheckAgain={check.checkAgain}
          />
        ) : (
          // Until the page knows whether the workspace has a rules file, the tab says neither.
          file.known && <RulesFileEmptyState mayStart={maySave} onStart={draft.start} />
        )}
      </div>
    </EntityScopeProvider>
  );
};

export default RulesFileTabBody;
