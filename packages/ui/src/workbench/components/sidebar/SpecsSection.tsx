/**
 * SpecsSection — the `api-requests` view's SPECS group, listing the
 * workspace's API specification documents. Header `+` opens a menu
 * with one row per starter text, read as the sidebar row it makes — the
 * format's mark, its name, and at the row's end the kind it feeds (an
 * AsyncAPI version twice: WebSocket and MQTT) — and creates a new spec
 * from that starter. Rows of one spec type stand together, its newest
 * version first, set off from the other types by a divider. The body
 * lists the workspace's rules file first, then the spec nodes. While that
 * row shows, the section draws no empty state: the header's `+` is the
 * road to a first spec, as under System Templates.
 * Owns only its own `theme.useToken()` read; the node lists, the create
 * action, and the expansion state arrive as props.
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
import { specFormatTag } from './icons';
import type { TreeRow } from './rows/tree-row';
import { SectionHeader } from './SectionHeader';
import type { SidebarNodeRenderers } from './useSidebarNodeRenderers';

const familyOf = (starter: SpecStarter) => specFamilyOf(starter.format);

/** The version a starter's spec is written in: its text's own declaration. */
const versionOf = (starter: SpecStarter) => readDeclaredSpecVersion(starter.content, familyOf(starter));

/** The starters, neighbours of one spec type together: a type is a family, whatever its version. */
const CREATE_GROUPS = SPEC_STARTERS.reduce<SpecStarter[][]>((groups, starter) => {
  const last = groups.at(-1);
  if (last !== undefined && familyOf(last[0]) === familyOf(starter)) last.push(starter);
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
    return setOff ? [{ type: 'divider', key: `before-${familyOf(group[0])}` }, ...rows] : rows;
  });
}

interface SpecsSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  createNewSpec?: (starter?: SpecStarter) => Promise<void>;
  /** The rules file's row; none where it is not shown (no workspace, or a filter that leaves it out). */
  rulesFileRows: readonly TreeRow[];
  specNodes: readonly TreeRow[];
  renderTreeNodeRow: SidebarNodeRenderers['renderTreeNodeRow'];
  renderNodes: SidebarNodeRenderers['renderNodes'];
}

const SpecsSection: React.FC<SpecsSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  createNewSpec,
  rulesFileRows,
  specNodes,
  renderTreeNodeRow,
  renderNodes,
}) => {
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
        <div className="oh-scroll-topline" style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'none' }}>
          {rulesFileRows.length === 0
            ? renderNodes(specNodes, createNewSpec && (() => void createNewSpec()))
            : [...rulesFileRows, ...specNodes].map(renderTreeNodeRow)}
        </div>
      )}
    </>
  );
};

export default SpecsSection;
