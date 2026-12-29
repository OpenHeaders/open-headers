/**
 * SpecsSection — the `api-requests` view's SPECS group, listing the
 * workspace's API specification documents. Header `+` opens a menu
 * with one row per starter text, read as the sidebar row it makes — the
 * format's mark, its name, and at the row's end the kind it feeds — and
 * creates a new spec from that starter. Rows that feed one kind of
 * request stand together, the newest version first, set off from the
 * other kinds by a divider (AsyncAPI's versions twice: under WebSocket,
 * then under MQTT). The body is
 * the section's one windowed list (`frame/SectionRows`): the workspace's
 * rules file first, then the spec nodes. While that row shows, the list
 * is not empty and the section draws no empty state: the header's `+` is
 * the road to a first spec, as under System Templates.
 * Owns only its own `theme.useToken()` read; the rows, the create action,
 * and the expansion state arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import { Dropdown, type MenuProps, Tooltip, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { readDeclaredSpecVersion, specFamilyOf } from '@openheaders/core/spec-version';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { requestKindMeta } from '../../request-kind-menu';
import { specFormatLabel, specFormatMark } from '../specs/spec-format-labels';
import { SPEC_STARTERS, type SpecStarter } from '../specs/spec-scaffold';
import { sectionEmpty } from './frame/EmptySection';
import { SectionRows } from './frame/SectionRows';
import type { SectionList } from './frame/use-section-list';
import { specFormatTag } from './icons';
import type { TreeRow } from './rows/tree-row';
import { SectionHeader } from './SectionHeader';

const familyOf = (starter: SpecStarter) => specFamilyOf(starter.format);

/** The version a starter's spec is written in: its text's own declaration. */
const versionOf = (starter: SpecStarter) => readDeclaredSpecVersion(starter.content, familyOf(starter));

/** The starters, neighbours that feed one kind of request together, whatever their version. */
const CREATE_GROUPS = SPEC_STARTERS.reduce<SpecStarter[][]>((groups, starter) => {
  const last = groups.at(-1);
  if (last !== undefined && last[0].kind === starter.kind) last.push(starter);
  else groups.push([starter]);
  return groups;
}, []);

function createMenuItems(create: (starter: SpecStarter) => void, t: Translate): NonNullable<MenuProps['items']> {
  return CREATE_GROUPS.flatMap((group, at) => {
    const rows: NonNullable<MenuProps['items']> = group.map((starter) => {
      const label = specFormatLabel(starter.format, versionOf(starter));
      const mark = specFormatMark(starter.format, versionOf(starter));
      const feeds = requestKindMeta(starter.kind);
      return {
        key: `${label} ${starter.kind}`,
        icon: specFormatTag(mark.word, mark.version, null),
        label,
        extra: <span title={t(feeds.labelKey)}>{feeds.code}</span>,
        onClick: () => create(starter),
      };
    });
    const setOff = at > 0 && (group.length > 1 || CREATE_GROUPS[at - 1].length > 1);
    return setOff ? [{ type: 'divider', key: `before-${group[0].kind}` }, ...rows] : rows;
  });
}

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
            menu={{ items: createMenuItems((starter) => void createNewSpec(starter), t) }}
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
