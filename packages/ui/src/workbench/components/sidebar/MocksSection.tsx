/**
 * MocksSection — the `api-requests` view's MOCKS group, listing the
 * workspace's mocks: a row a mock, a child row a route. Header `+`
 * creates a new mock with no route. Owns only its own
 * `theme.useToken()` read; the node list, the create action, and the
 * expansion state arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tooltip, theme } from 'antd';
import type React from 'react';
import type { TreeRow } from './rows/tree-row';
import { SectionHeader } from './SectionHeader';
import type { SidebarNodeRenderers } from './useSidebarNodeRenderers';

interface MocksSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  createNewMock?: () => Promise<void>;
  mockNodes: readonly TreeRow[];
  renderNodes: SidebarNodeRenderers['renderNodes'];
}

const MocksSection: React.FC<MocksSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  createNewMock,
  mockNodes,
  renderNodes,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <>
      <SectionHeader
        title={t('workbench.sidebar.section.mocks')}
        expanded={sectionsExpanded.mocks}
        onToggle={() => toggleSection('mocks')}
        actions={
          createNewMock && (
            <Tooltip title={t('workbench.sidebar.header.createNewMock')} placement="bottom">
              <PlusOutlined
                style={{ fontSize: 11, color: token.colorTextTertiary, cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  void createNewMock();
                }}
                data-testid="sidebar-create-mock"
              />
            </Tooltip>
          )
        }
      />
      {sectionsExpanded.mocks && (
        <div className="oh-scroll-topline" style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'none' }}>
          {renderNodes(mockNodes, createNewMock && (() => void createNewMock()))}
        </div>
      )}
    </>
  );
};

export default MocksSection;
