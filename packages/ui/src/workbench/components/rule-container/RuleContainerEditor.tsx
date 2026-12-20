/**
 * RuleContainerEditor — THE editor of a rule collection or a rule
 * folder: one tab per container, opened as the request container is
 * ({@link RequestContainerEditor}) — a header that names it, then what
 * it holds.
 *
 * A rule collection has two sections, Overview · Variables, and one
 * Save: the variables are the only thing of it a draft can hold
 * ({@link useCollectionVariablesDraft}). A rule folder scopes no
 * variables and has nothing to save, so it has the header alone over
 * its Overview — no row for one section, no Save.
 *
 * Pause / Resume sits in the header, where the rule editor keeps a
 * rule's own switch: it is the whole container's, it is live rather
 * than part of a draft, and it is there in every section — for who may
 * pause. For who may not the header has no button: the tab's icon and
 * the Overview's rows say a paused container is paused.
 */

import { PauseCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { COLLECTION_ENTITY_TYPE, FOLDER_ENTITY_TYPE } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { PauseTarget } from '@openheaders/ui/context/PauseMarkersContext';
import { EntityScopeProvider } from '@openheaders/ui/shared/awareness';
import { useEditorShell } from '@openheaders/ui/shared/editor-shell';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { findFolderByUid } from '@openheaders/ui/shared/variables';
import { Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import type { RequestContainerSection } from '../../types';
import { type ContainerSectionItem, ContainerSections } from '../container/ContainerSections';
import { ContainerTitle } from '../container/ContainerTitle';
import { useContainerSection } from '../container/use-container-section';
import { OverviewStart } from '../overviews/overview-parts';
import RuleOverview from '../overviews/RuleOverview';
import { TabCount, toneDot } from '../request-editor/request-tab-items';
import EditorHeader from '../shell/EditorHeader';
import CollectionVariablesSection from '../variables/CollectionVariablesSection';
import { useCollectionVariablesDraft } from '../variables/use-collection-variables-draft';

/** The Overview's navigation — what its rows and its Add Rule open, threaded from the tab body. */
export interface RuleContainerOverviewActions {
  onSelectRule: (uid: string) => void;
  /** Handed in where a rule may be made in the container. */
  onCreateRule?: (type: string, context: { collectionId: string; folderPath?: string }) => void;
  /** Whether a folder may be made in the container. */
  mayAddFolder?: boolean;
  onOpenFolderOverview: (uid: string, name: string, autoRename?: boolean) => void;
}

interface RuleContainerEditorProps {
  kind: 'collection' | 'folder';
  /** The rule collection's uid or the rule folder's, per `kind`. */
  entityUid: string;
  /** The section an opener asked for; the editor follows every change of it and otherwise keeps its own choice. */
  section?: RequestContainerSection;
  /** The user switched sections — the tab records it so a reopen lands where they left. */
  onSectionChange?: (section: RequestContainerSection) => void;
  /** Rules naming a variable that resolves to nothing — the shell's set, the sidebar's too. */
  unresolvableRuleUids: ReadonlySet<string>;
  overview: RuleContainerOverviewActions;
  /** Whether the person may pause and resume the container. */
  mayPause: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

/** A rule collection's sections; a rule folder has the Overview alone. */
type RuleContainerSection = 'overview' | 'variables';

/** Pause / Resume for every rule under a container — live, and in the pause's own colour once it holds. */
const PauseAction: React.FC<{ target: PauseTarget }> = ({ target }) => {
  const t = useT();
  const { pausedUids, togglePause } = useRules();
  const paused = pausedUids.has(target.uid);
  const tooltip =
    target.type === 'collection'
      ? paused
        ? t('workbench.overview.action.resumeCollectionTooltip')
        : t('workbench.overview.action.pauseCollectionTooltip')
      : paused
        ? t('workbench.overview.action.resumeFolderTooltip')
        : t('workbench.overview.action.pauseFolderTooltip');
  return (
    <Tooltip title={tooltip}>
      <Button
        size="small"
        className={paused ? 'oh-container-pause is-paused' : 'oh-container-pause'}
        data-testid="oh-container-pause"
        icon={paused ? <PlayCircleOutlined /> : <PauseCircleOutlined />}
        onClick={() => togglePause(target)}
      >
        {paused ? t('workbench.overview.action.resume') : t('workbench.overview.action.pause')}
      </Button>
    </Tooltip>
  );
};

type CollectionEditorProps = Omit<RuleContainerEditorProps, 'kind'>;

const RuleCollectionEditor: React.FC<CollectionEditorProps> = ({
  entityUid,
  section,
  onSectionChange,
  unresolvableRuleUids,
  overview,
  mayPause,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const variables = useCollectionVariablesDraft('rule', entityUid);
  const { collection, draft, isDirty } = variables;

  const shell = useEditorShell({
    entityType: COLLECTION_ENTITY_TYPE,
    entityId: entityUid,
    isDirty,
    onSave: variables.save,
    onDirtyChange,
    registerSaveRef,
  });

  // A section a rule collection does not have — a stale ask — lands on the Overview.
  const asked: RuleContainerSection | undefined =
    section === undefined ? undefined : section === 'variables' ? 'variables' : 'overview';
  const [activeSection, showSection] = useContainerSection<RuleContainerSection>(asked, 'overview', onSectionChange);

  const variablesMark = draft.filter((each) => each.name.trim()).length;
  const sectionItems = useMemo(
    (): ContainerSectionItem<RuleContainerSection>[] => [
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

  const pauseTarget = useMemo(
    (): PauseTarget | null =>
      collection === null ? null : { type: 'collection', uid: collection.uid, path: collection.path },
    [collection],
  );

  if (collection === null || pauseTarget === null) {
    return <OverviewStart title={t('workbench.overview.empty.collectionNotFound')} />;
  }

  const headerTitle = (
    <ContainerTitle kind="collection" name={collection.name} entityType={COLLECTION_ENTITY_TYPE} entityId={entityUid} />
  );
  const headerActions = mayPause ? <PauseAction target={pauseTarget} /> : undefined;

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}>
        <EditorHeader title={headerTitle} actions={headerActions} shell={shell.headerProps} />
        <ContainerSections items={sectionItems} active={activeSection} onChange={showSection}>
          {activeSection === 'variables' ? (
            <CollectionVariablesSection
              description={t('workbench.variables.collection.descriptionRule')}
              variables={draft}
              onChange={variables.setDraft}
              conflictsUi={variables.conflictsUi}
            />
          ) : (
            <RuleOverview
              kind="collection"
              uid={entityUid}
              unresolvableRuleUids={unresolvableRuleUids}
              onSelectRule={overview.onSelectRule}
              onCreateRule={overview.onCreateRule}
              mayAddFolder={overview.mayAddFolder}
              onOpenFolderOverview={overview.onOpenFolderOverview}
            />
          )}
        </ContainerSections>
      </div>
    </EntityScopeProvider>
  );
};

type FolderEditorProps = Pick<RuleContainerEditorProps, 'entityUid' | 'unresolvableRuleUids' | 'overview' | 'mayPause'>;

const RuleFolderEditor: React.FC<FolderEditorProps> = ({ entityUid, unresolvableRuleUids, overview, mayPause }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { localCollectionTrees } = useRules();

  const folder = useMemo(
    () =>
      findFolderByUid(entityUid, { ruleTrees: localCollectionTrees, requestTrees: [], templateTrees: [] })?.folder ??
      null,
    [entityUid, localCollectionTrees],
  );
  const pauseTarget = useMemo(
    (): PauseTarget | null => (folder === null ? null : { type: 'folder', uid: folder.uid, path: folder.path }),
    [folder],
  );

  if (folder === null || pauseTarget === null) {
    return <OverviewStart title={t('workbench.overview.empty.folderNotFound')} />;
  }

  const headerTitle = (
    <ContainerTitle kind="folder" name={folder.name} entityType={FOLDER_ENTITY_TYPE} entityId={entityUid} />
  );
  const headerActions = mayPause ? <PauseAction target={pauseTarget} /> : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}>
      <EditorHeader title={headerTitle} actions={headerActions} />
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <RuleOverview
          kind="folder"
          uid={entityUid}
          unresolvableRuleUids={unresolvableRuleUids}
          onSelectRule={overview.onSelectRule}
          onCreateRule={overview.onCreateRule}
          mayAddFolder={overview.mayAddFolder}
          onOpenFolderOverview={overview.onOpenFolderOverview}
        />
      </div>
    </div>
  );
};

const RuleContainerEditor: React.FC<RuleContainerEditorProps> = ({ kind, ...rest }) =>
  kind === 'collection' ? (
    <RuleCollectionEditor {...rest} />
  ) : (
    <RuleFolderEditor
      entityUid={rest.entityUid}
      unresolvableRuleUids={rest.unresolvableRuleUids}
      overview={rest.overview}
      mayPause={rest.mayPause}
    />
  );

export default RuleContainerEditor;
