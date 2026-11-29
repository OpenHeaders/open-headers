/**
 * CollectionVariablesEditor — the tab that edits a TEMPLATE
 * collection's scoped variables (`template-collection-vars`).
 *
 * The other families keep their collection's variables as a section of
 * the collection's own tab: a request collection's in
 * {@link RequestContainerEditor}, a rule collection's in
 * {@link RuleContainerEditor}. The draft and its Save are
 * {@link useCollectionVariablesDraft}'s, the surface is
 * {@link CollectionVariablesSection}'s — this editor is the header over
 * them.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider, PresenceBadge, useLocalInstanceId } from '@openheaders/ui/shared/awareness';
import { useEditorShell } from '@openheaders/ui/shared/editor-shell';
import { Typography, theme } from 'antd';
import type React from 'react';
import { scopeBadge } from '../shared/scope-colors';
import EditorHeader from '../shell/EditorHeader';
import CollectionVariablesSection from './CollectionVariablesSection';
import { useCollectionVariablesDraft } from './use-collection-variables-draft';

const { Text } = Typography;

interface CollectionVariablesEditorProps {
  /** The template collection's uid. */
  collectionUid: string;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

const CollectionVariablesEditor: React.FC<CollectionVariablesEditorProps> = ({
  collectionUid,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const variables = useCollectionVariablesDraft('template', collectionUid);
  const { collection, entityType } = variables;

  const shell = useEditorShell({
    entityType,
    entityId: collectionUid,
    isDirty: variables.isDirty,
    onSave: variables.save,
    onDirtyChange,
    registerSaveRef,
  });

  const localInstanceId = useLocalInstanceId();

  if (!collection) {
    return (
      <div style={{ padding: 24, background: token.colorBgContainer }}>
        <Text type="secondary">{t('workbench.variables.collection.notFound')}</Text>
      </div>
    );
  }

  const headerTitle = (
    <>
      {scopeBadge('collection', 14)}
      <Typography.Text strong style={{ fontSize: 13 }}>
        {t('workbench.variables.collection.title', { name: collection.name })}
      </Typography.Text>
      <PresenceBadge
        entityType={entityType}
        entityId={collectionUid}
        excludeInstanceId={localInstanceId}
        style={{ marginLeft: 6 }}
      />
    </>
  );

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}>
        <EditorHeader title={headerTitle} shell={shell.headerProps} />
        <div style={{ flex: 1, minHeight: 0 }}>
          <CollectionVariablesSection
            description={t('workbench.variables.collection.descriptionTemplate')}
            variables={variables.draft}
            onChange={variables.setDraft}
            conflictsUi={variables.conflictsUi}
          />
        </div>
      </div>
    </EntityScopeProvider>
  );
};

export default CollectionVariablesEditor;
