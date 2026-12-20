/**
 * WorkflowsSection — the `workflows` view's single WORKFLOWS section.
 * Header `+` force-expands the section then opens a new workflow draft;
 * the body lists the workflow nodes (or the empty-state Create link) in
 * the section's one windowed list (`frame/SectionRows`), as tall as its
 * rows where the view has the room.
 * Owns only its own `theme.useToken()` read; the node list, the create
 * callback, and the expansion state/setter arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import { Tooltip, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { sectionEmpty } from './frame/EmptySection';
import { SectionRows } from './frame/SectionRows';
import type { SectionList } from './frame/use-section-list';
import type { TreeRow } from './rows/tree-row';
import { SectionHeader } from './SectionHeader';

interface WorkflowsSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  setSectionsExpanded: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onCreateWorkflow?: () => void;
  workflowNodes: readonly TreeRow[];
  list: SectionList;
}

const WorkflowsSection: React.FC<WorkflowsSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  setSectionsExpanded,
  onCreateWorkflow,
  workflowNodes,
  list,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <>
      <SectionHeader
        title={t('workbench.sidebar.section.workflows')}
        expanded={sectionsExpanded.workflows}
        onToggle={() => toggleSection('workflows')}
        actions={
          onCreateWorkflow && (
            <Tooltip title={t('workbench.sidebar.header.newWorkflow')} placement="bottom">
              <PlusOutlined
                style={{ fontSize: 11, color: token.colorTextTertiary, cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSectionsExpanded((prev) => ({ ...prev, workflows: true }));
                  onCreateWorkflow();
                }}
              />
            </Tooltip>
          )
        }
      />
      {sectionsExpanded.workflows && (
        <SectionRows
          list={list}
          rows={workflowNodes}
          empty={sectionEmpty(t('workbench.sidebar.empty.workflows'), t('workbench.sidebar.empty.workflowsHint'), [
            onCreateWorkflow && { label: t('workbench.sidebar.header.newWorkflow'), onClick: () => onCreateWorkflow() },
          ])}
          fills={false}
        />
      )}
    </>
  );
};

export default WorkflowsSection;
