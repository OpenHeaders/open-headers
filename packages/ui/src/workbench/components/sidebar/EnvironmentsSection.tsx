/**
 * EnvironmentsSection — the shared ENVIRONMENTS footer rendered below the
 * per-view sections in every sidebar view. Header `+` creates a new
 * environment; the body lists the environment nodes (or the empty-state
 * Create link) in the section's one windowed list (`frame/SectionRows`).
 * Owns only its own `theme.useToken()` read; the node list, the create
 * action, and the expansion state arrive as props.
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

interface EnvironmentsSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  createNewEnvironment?: () => Promise<void>;
  environmentNodes: readonly TreeRow[];
  list: SectionList;
}

const EnvironmentsSection: React.FC<EnvironmentsSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  createNewEnvironment,
  environmentNodes,
  list,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <>
      <SectionHeader
        title={t('workbench.sidebar.section.environments')}
        expanded={sectionsExpanded.environments}
        onToggle={() => toggleSection('environments')}
        actions={
          createNewEnvironment && (
            <Tooltip title={t('workbench.sidebar.header.createNewEnvironment')} placement="bottom">
              <PlusOutlined
                style={{ fontSize: 11, color: token.colorTextTertiary, cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  void createNewEnvironment();
                }}
              />
            </Tooltip>
          )
        }
      />
      {sectionsExpanded.environments && (
        <SectionRows
          list={list}
          rows={environmentNodes}
          empty={sectionEmpty(
            t('workbench.sidebar.empty.environments'),
            t('workbench.sidebar.empty.environmentsHint'),
            [
              createNewEnvironment && {
                label: t('workbench.sidebar.empty.newEnvironment'),
                onClick: () => void createNewEnvironment(),
              },
            ],
          )}
        />
      )}
    </>
  );
};

export default EnvironmentsSection;
