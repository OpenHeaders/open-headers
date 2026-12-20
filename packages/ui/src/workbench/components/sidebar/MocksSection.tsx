/**
 * MocksSection — the `api-requests` view's MOCKS group, listing the
 * workspace's mocks: a row a mock, a child row a route. Header `+`
 * creates a new mock with no route; the body is the section's one
 * windowed list (`frame/SectionRows`). Owns only its own
 * `theme.useToken()` read; the node list, the create action, and the
 * expansion state arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tooltip, theme } from 'antd';
import type React from 'react';
import { sectionEmpty } from './frame/EmptySection';
import { SectionRows } from './frame/SectionRows';
import type { SectionList } from './frame/use-section-list';
import type { TreeRow } from './rows/tree-row';
import { SectionHeader } from './SectionHeader';

interface MocksSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  createNewMock?: () => Promise<void>;
  mockNodes: readonly TreeRow[];
  list: SectionList;
}

const MocksSection: React.FC<MocksSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  createNewMock,
  mockNodes,
  list,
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
        <SectionRows
          list={list}
          rows={mockNodes}
          empty={sectionEmpty(t('workbench.sidebar.empty.mocks'), t('workbench.sidebar.empty.mocksHint'), [
            createNewMock && { label: t('workbench.sidebar.empty.newMock'), onClick: () => void createNewMock() },
          ])}
        />
      )}
    </>
  );
};

export default MocksSection;
