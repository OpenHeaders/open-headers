/**
 * RulesSection — the `http-rules` view's RULES + TEMPLATES sections.
 * RULES header `+` opens the create-rule menu; its body renders the rule
 * collection tree with tree dnd. TEMPLATES header `+` creates a
 * user-template collection; its body is ONE list — the system templates,
 * then the workspace's own, which a drag moves — with one empty state
 * when it holds no row. Each body is a windowed list
 * (`frame/SectionRows`). Owns only its own `theme.useToken()` read; rows,
 * dnd configs, menus, and create actions arrive as props. A `+` and an
 * empty state's Create are drawn only where their create is handed in; a
 * tree with no dnd config is not moved.
 */

import { PlusOutlined } from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Dropdown, Tooltip, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { sectionEmpty } from './frame/EmptySection';
import { SectionRows } from './frame/SectionRows';
import type { SectionList } from './frame/use-section-list';
import { SectionHeader } from './SectionHeader';
import type { TreeRow } from './rows/tree-row';
import type { TreeDndConfig } from './tree-dnd/tree-dnd-config';

interface RulesSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  createMenuItems: MenuProps['items'];
  rulesNodes: readonly TreeRow[];
  rulesDndConfig: TreeDndConfig | null;
  createNewCollection?: () => Promise<void>;
  /** The Templates section's one list: the system rows, then the workspace's own. */
  templateNodes: readonly TreeRow[];
  templateDndConfig: TreeDndConfig | null;
  createNewTemplateCollection?: () => Promise<void>;
  list: SectionList;
}

const RulesSection: React.FC<RulesSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  createMenuItems,
  rulesNodes,
  rulesDndConfig,
  createNewCollection,
  templateNodes,
  templateDndConfig,
  createNewTemplateCollection,
  list,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <>
      <SectionHeader
        title={t('workbench.sidebar.section.rules')}
        expanded={sectionsExpanded.rules}
        onToggle={() => toggleSection('rules')}
        actions={
          createMenuItems &&
          createMenuItems.length > 0 && (
            <Dropdown menu={{ items: createMenuItems }} trigger={['click']} placement="bottomRight">
              <PlusOutlined
                style={{ fontSize: 11, color: token.colorTextTertiary, cursor: 'pointer' }}
                onClick={(e) => e.stopPropagation()}
              />
            </Dropdown>
          )
        }
      />
      {sectionsExpanded.rules && (
        <SectionRows
          list={list}
          rows={rulesNodes}
          dndConfig={rulesDndConfig}
          empty={sectionEmpty(t('workbench.sidebar.empty.rules'), t('workbench.sidebar.empty.rulesHint'), [
            createNewCollection && {
              label: t('workbench.sidebar.empty.newCollection'),
              onClick: () => void createNewCollection(),
            },
          ])}
        />
      )}

      <SectionHeader
        title={t('workbench.sidebar.section.templates')}
        expanded={sectionsExpanded.templates}
        onToggle={() => toggleSection('templates')}
        actions={
          createNewTemplateCollection && (
            <Tooltip title={t('workbench.sidebar.header.newTemplateCollection')} placement="bottom">
              <PlusOutlined
                style={{ fontSize: 11, color: token.colorTextTertiary, cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  void createNewTemplateCollection();
                }}
              />
            </Tooltip>
          )
        }
      />
      {sectionsExpanded.templates && (
        <SectionRows list={list} rows={templateNodes} dndConfig={templateDndConfig} />
      )}
    </>
  );
};

export default RulesSection;
