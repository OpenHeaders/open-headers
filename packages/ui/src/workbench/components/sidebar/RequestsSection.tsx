/**
 * RequestsSection — the `api-requests` view's single REQUESTS section.
 * Header `+` opens the import/create menu; the body is the section's one
 * windowed list (`frame/SectionRows`): the request collection tree with
 * tree dnd, or the empty-state Create link. Owns only its own
 * `theme.useToken()` read; the node tree, its dnd config, the import menu,
 * the create action, and the expansion state arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Dropdown, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { sectionEmpty } from './frame/EmptySection';
import { SectionRows } from './frame/SectionRows';
import type { SectionList } from './frame/use-section-list';
import { SectionHeader } from './SectionHeader';
import type { TreeRow } from './rows/tree-row';
import type { TreeDndConfig } from './tree-dnd/tree-dnd-config';

interface RequestsSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  requestImportMenuItems: MenuProps['items'];
  requestNodes: readonly TreeRow[];
  requestDndConfig: TreeDndConfig | null;
  createNewRequestCollection?: () => Promise<void>;
  onAddSampleCollection?: () => Promise<void>;
  list: SectionList;
}

const RequestsSection: React.FC<RequestsSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  requestImportMenuItems,
  requestNodes,
  requestDndConfig,
  createNewRequestCollection,
  onAddSampleCollection,
  list,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <>
      <SectionHeader
        title={t('workbench.sidebar.section.requests')}
        expanded={sectionsExpanded['api-requests']}
        onToggle={() => toggleSection('api-requests')}
        actions={
          <Dropdown menu={{ items: requestImportMenuItems }} trigger={['click']} placement="bottomRight">
            <PlusOutlined
              style={{ fontSize: 11, color: token.colorTextTertiary, cursor: 'pointer' }}
              onClick={(e) => e.stopPropagation()}
              data-testid="sidebar-create-request"
            />
          </Dropdown>
        }
      />
      {sectionsExpanded['api-requests'] && (
        <SectionRows
          list={list}
          rows={requestNodes}
          dndConfig={requestDndConfig}
          empty={sectionEmpty(
            t('workbench.sidebar.placeholder.requestsEmptyTitle'),
            t(onAddSampleCollection ? 'workbench.sidebar.empty.requestsHintSample' : 'workbench.sidebar.empty.requestsHint'),
            [
              createNewRequestCollection && {
                label: t('workbench.sidebar.empty.newCollection'),
                onClick: () => void createNewRequestCollection(),
              },
              onAddSampleCollection && {
                label: t('workbench.sidebar.empty.sampleCollection'),
                onClick: () => void onAddSampleCollection(),
                testId: 'sidebar-add-sample-collection',
              },
            ],
          )}
        />
      )}
    </>
  );
};

export default RequestsSection;
