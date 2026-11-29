/**
 * TemplateContainerEditor — THE editor of a template collection or a
 * template folder: one tab per container, opened as the request and the
 * rule containers are ({@link RequestContainerEditor},
 * {@link RuleContainerEditor}) — a header that names it, then what it
 * holds.
 *
 * A template collection has two sections, Overview · Variables, and one
 * Save: the variables are the only thing of it a draft can hold
 * ({@link useCollectionVariablesDraft}). A template folder scopes no
 * variables and has nothing to save, so it has the header alone over
 * its Overview — no row for one section, no Save.
 */

import { TEMPLATE_COLLECTION_ENTITY_TYPE, TEMPLATE_FOLDER_ENTITY_TYPE } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider } from '@openheaders/ui/shared/awareness';
import { useEditorShell } from '@openheaders/ui/shared/editor-shell';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { findFolderByUid } from '@openheaders/ui/shared/variables';
import { theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import type { RequestContainerSection } from '../../types';
import { type ContainerSectionItem, ContainerSections } from '../container/ContainerSections';
import { ContainerTitle } from '../container/ContainerTitle';
import { useContainerSection } from '../container/use-container-section';
import { OverviewEmpty } from '../overviews/overview-parts';
import TemplateOverview from '../overviews/TemplateOverview';
import { TabCount, toneDot } from '../request-editor/request-tab-items';
import EditorHeader from '../shell/EditorHeader';
import CollectionVariablesSection from '../variables/CollectionVariablesSection';
import { useCollectionVariablesDraft } from '../variables/use-collection-variables-draft';

/** The Overview's navigation — what its rows open, threaded from the tab body. */
export interface TemplateContainerOverviewActions {
  onSelectTemplate: (uid: string) => void;
  onOpenFolderOverview: (uid: string, name: string) => void;
}

interface TemplateContainerEditorProps {
  kind: 'collection' | 'folder';
  /** The template collection's uid or the template folder's, per `kind`. */
  entityUid: string;
  /** The section an opener asked for; the editor follows every change of it and otherwise keeps its own choice. */
  section?: RequestContainerSection;
  /** The user switched sections — the tab records it so a reopen lands where they left. */
  onSectionChange?: (section: RequestContainerSection) => void;
  overview: TemplateContainerOverviewActions;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

/** A template collection's sections; a template folder has the Overview alone. */
type TemplateContainerSection = 'overview' | 'variables';

type CollectionEditorProps = Omit<TemplateContainerEditorProps, 'kind'>;

const TemplateCollectionEditor: React.FC<CollectionEditorProps> = ({
  entityUid,
  section,
  onSectionChange,
  overview,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const variables = useCollectionVariablesDraft('template', entityUid);
  const { collection, draft, isDirty } = variables;

  const shell = useEditorShell({
    entityType: TEMPLATE_COLLECTION_ENTITY_TYPE,
    entityId: entityUid,
    isDirty,
    onSave: variables.save,
    onDirtyChange,
    registerSaveRef,
  });

  // A section a template collection does not have — a stale ask — lands on the Overview.
  const asked: TemplateContainerSection | undefined =
    section === undefined ? undefined : section === 'variables' ? 'variables' : 'overview';
  const [activeSection, showSection] = useContainerSection<TemplateContainerSection>(
    asked,
    'overview',
    onSectionChange,
  );

  const variablesMark = draft.filter((each) => each.name.trim()).length;
  const sectionItems = useMemo(
    (): ContainerSectionItem<TemplateContainerSection>[] => [
      { key: 'overview', label: <span>{t('workbench.editors.requestContainer.tab.overview')}</span> },
      {
        key: 'variables',
        label: (
          <span>
            {t('workbench.overview.action.variables')}
            {variablesMark > 0 && <TabCount n={variablesMark} />}
            {toneDot(false, isDirty, false)}
          </span>
        ),
      },
    ],
    [t, variablesMark, isDirty],
  );

  if (collection === null) {
    return <OverviewEmpty description={t('workbench.overview.empty.templateCollectionNotFound')} />;
  }

  const headerTitle = (
    <ContainerTitle
      kind="collection"
      name={collection.name}
      entityType={TEMPLATE_COLLECTION_ENTITY_TYPE}
      entityId={entityUid}
    />
  );

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}>
        <EditorHeader title={headerTitle} shell={shell.headerProps} />
        <ContainerSections items={sectionItems} active={activeSection} onChange={showSection}>
          {activeSection === 'variables' ? (
            <CollectionVariablesSection
              description={t('workbench.variables.collection.descriptionTemplate')}
              variables={draft}
              onChange={variables.setDraft}
              conflictsUi={variables.conflictsUi}
            />
          ) : (
            <TemplateOverview
              kind="collection"
              uid={entityUid}
              onSelectTemplate={overview.onSelectTemplate}
              onOpenFolderOverview={overview.onOpenFolderOverview}
            />
          )}
        </ContainerSections>
      </div>
    </EntityScopeProvider>
  );
};

type FolderEditorProps = Pick<TemplateContainerEditorProps, 'entityUid' | 'overview'>;

const TemplateFolderEditor: React.FC<FolderEditorProps> = ({ entityUid, overview }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { templateCollectionTrees } = useRules();

  const folder = useMemo(
    () =>
      findFolderByUid(entityUid, { ruleTrees: [], requestTrees: [], templateTrees: templateCollectionTrees })
        ?.folder ?? null,
    [entityUid, templateCollectionTrees],
  );

  if (folder === null) {
    return <OverviewEmpty description={t('workbench.overview.empty.folderNotFound')} />;
  }

  const headerTitle = (
    <ContainerTitle kind="folder" name={folder.name} entityType={TEMPLATE_FOLDER_ENTITY_TYPE} entityId={entityUid} />
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}>
      <EditorHeader title={headerTitle} />
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <TemplateOverview
          kind="folder"
          uid={entityUid}
          onSelectTemplate={overview.onSelectTemplate}
          onOpenFolderOverview={overview.onOpenFolderOverview}
        />
      </div>
    </div>
  );
};

const TemplateContainerEditor: React.FC<TemplateContainerEditorProps> = ({ kind, ...rest }) =>
  kind === 'collection' ? (
    <TemplateCollectionEditor {...rest} />
  ) : (
    <TemplateFolderEditor entityUid={rest.entityUid} overview={rest.overview} />
  );

export default TemplateContainerEditor;
