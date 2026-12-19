/**
 * RequestsSection — the `api-requests` view's single REQUESTS section.
 * Header `+` opens the import/create menu; the body renders the request
 * collection tree with tree dnd (or the empty-state Create
 * link). Owns only its own `theme.useToken()` read; the node tree, its
 * dnd config, the import menu, the create action, and the expansion state
 * arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Dropdown, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { SectionHeader } from './SectionHeader';
import type { TreeRow } from './rows/tree-row';
import type { TreeDndConfig } from './tree-dnd/tree-dnd-config';
import type { SidebarNodeRenderers } from './useSidebarNodeRenderers';

interface RequestsSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  requestImportMenuItems: MenuProps['items'];
  requestNodes: readonly TreeRow[];
  requestDndConfig: TreeDndConfig | null;
  createNewRequestCollection?: () => Promise<void>;
  onAddSampleCollection?: () => Promise<void>;
  renderTreeDndNodes: SidebarNodeRenderers['renderTreeDndNodes'];
}

const RequestsSection: React.FC<RequestsSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  requestImportMenuItems,
  requestNodes,
  requestDndConfig,
  createNewRequestCollection,
  onAddSampleCollection,
  renderTreeDndNodes,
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
        <div className="oh-scroll-topline" style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'none' }}>
          {renderTreeDndNodes(
            requestNodes,
            requestDndConfig,
            createNewRequestCollection && (() => void createNewRequestCollection()),
            onAddSampleCollection && {
              label: t('shared.sampleCollection.add'),
              onClick: () => void onAddSampleCollection(),
              testId: 'sidebar-add-sample-collection',
            },
          )}
        </div>
      )}
    </>
  );
};

export default RequestsSection;
