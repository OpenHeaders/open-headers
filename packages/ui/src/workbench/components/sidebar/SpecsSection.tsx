/**
 * SpecsSection — the `api-requests` view's SPECS group, listing the
 * workspace's API specification documents. Header `+` opens a menu
 * with one row per starter text (`spec-starter-menu`) and creates a new
 * spec from that starter. The body is
 * the section's one windowed list (`frame/SectionRows`): the workspace's
 * rules file first, then the spec nodes. While that row shows, the list
 * is not empty and the section draws no empty state: the header's `+` is
 * the road to a first spec, as under System Templates.
 * Owns only its own `theme.useToken()` read; the rows, the create action,
 * and the expansion state arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import { Dropdown, Tooltip, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { SpecStarter } from '../specs/spec-scaffold';
import { starterMenuItems } from '../specs/spec-starter-menu';
import { sectionEmpty } from './frame/EmptySection';
import { SectionRows } from './frame/SectionRows';
import type { SectionList } from './frame/use-section-list';
import type { TreeRow } from './rows/tree-row';
import { SectionHeader } from './SectionHeader';

interface SpecsSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  createNewSpec?: (starter?: SpecStarter) => Promise<void>;
  /**
   * The section's one list: the rules file's row where it is shown (a
   * workspace, and no filter that leaves it out), then the specs.
   */
  rows: readonly TreeRow[];
  list: SectionList;
}

const SpecsSection: React.FC<SpecsSectionProps> = ({ sectionsExpanded, toggleSection, createNewSpec, rows, list }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  return (
    <>
      <SectionHeader
        title={t('workbench.sidebar.section.specs')}
        expanded={sectionsExpanded.specs}
        onToggle={() => toggleSection('specs')}
        actions={
          createNewSpec && (
          <Dropdown
            trigger={['click']}
            onOpenChange={setCreateMenuOpen}
            menu={{ items: starterMenuItems((starter) => void createNewSpec(starter), t) }}
          >
            <Tooltip
              title={t('workbench.sidebar.header.createNewSpec')}
              placement="bottom"
              open={createMenuOpen ? false : undefined}
            >
              <PlusOutlined
                style={{ fontSize: 11, color: token.colorTextTertiary, cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                }}
                data-testid="sidebar-create-spec"
              />
            </Tooltip>
          </Dropdown>
          )
        }
      />
      {sectionsExpanded.specs && (
        <SectionRows
          list={list}
          rows={rows}
          empty={sectionEmpty(t('workbench.sidebar.empty.specs'), t('workbench.sidebar.empty.specsHint'), [
            createNewSpec && { label: t('workbench.sidebar.empty.newSpec'), onClick: () => void createNewSpec() },
          ])}
        />
      )}
    </>
  );
};

export default SpecsSection;
