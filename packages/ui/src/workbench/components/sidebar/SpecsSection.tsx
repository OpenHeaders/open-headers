/**
 * SpecsSection — the `api-requests` view's SPECS group, listing the
 * workspace's API specification documents. Header `+` opens a menu
 * with one row per request kind a spec feeds, read as the sidebar row
 * it makes — the format's mark, its name, and at the row's end the kind
 * it feeds (AsyncAPI 3.0 twice: WebSocket and MQTT) — and creates a new
 * spec from that kind's blank scaffold. Rows of one spec type stand
 * together, set off from the other types by a divider. The body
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
import { BLANK_ROOTS, type SpecCreateKind } from '../specs/spec-scaffold';
import { specFormatTag } from './icons';
import { SectionHeader } from './SectionHeader';
import type { TreeNode } from './types';
import type { SidebarNodeRenderers } from './useSidebarNodeRenderers';

/** One row per request kind a spec feeds, in the New Request menu's order. */
const CREATE_KINDS: readonly SpecCreateKind[] = ['http', 'grpc', 'websocket', 'mqtt', 'graphql'];

const familyOf = (kind: SpecCreateKind) => specFamilyOf(BLANK_ROOTS[kind].format);

/** The version a kind's blank spec is written in: its scaffold's own declaration. */
const versionOf = (kind: SpecCreateKind) => readDeclaredSpecVersion(BLANK_ROOTS[kind].content, familyOf(kind));

/** The kinds, neighbours of one spec type together: a type is a family, whatever its version. */
const CREATE_GROUPS = CREATE_KINDS.reduce<SpecCreateKind[][]>((groups, kind) => {
  const last = groups.at(-1);
  if (last !== undefined && familyOf(last[0]) === familyOf(kind)) last.push(kind);
  else groups.push([kind]);
  return groups;
}, []);

function createMenuItems(create: (kind: SpecCreateKind) => void, t: Translate): NonNullable<MenuProps['items']> {
  return CREATE_GROUPS.flatMap((group, at) => {
    const rows: NonNullable<MenuProps['items']> = group.map((kind) => {
      const { format } = BLANK_ROOTS[kind];
      const mark = specFormatMark(format, versionOf(kind));
      const feeds = requestKindMeta(kind);
      return {
        key: kind,
        icon: specFormatTag(mark.word, mark.version, null),
        label: specFormatLabel(format, versionOf(kind)),
        extra: <span title={t(feeds.labelKey)}>{feeds.code}</span>,
        onClick: () => create(kind),
      };
    });
    const setOff = at > 0 && (group.length > 1 || CREATE_GROUPS[at - 1].length > 1);
    return setOff ? [{ type: 'divider', key: `before-${group[0]}` }, ...rows] : rows;
  });
}

interface SpecsSectionProps {
  sectionsExpanded: Record<string, boolean>;
  toggleSection: (key: string) => void;
  createNewSpec?: (kind?: SpecCreateKind) => Promise<void>;
  /** The rules file's row; null where it is not shown (no workspace, or a filter that leaves it out). */
  rulesFileNode: TreeNode | null;
  specNodes: TreeNode[];
  renderTreeNodeRow: SidebarNodeRenderers['renderTreeNodeRow'];
  renderNodes: SidebarNodeRenderers['renderNodes'];
}

const SpecsSection: React.FC<SpecsSectionProps> = ({
  sectionsExpanded,
  toggleSection,
  createNewSpec,
  rulesFileNode,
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
            menu={{ items: createMenuItems((kind) => void createNewSpec(kind), t) }}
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
          {rulesFileNode === null
            ? renderNodes(specNodes, createNewSpec && (() => void createNewSpec()))
            : [rulesFileNode, ...specNodes].map(renderTreeNodeRow)}
        </div>
      )}
    </>
  );
};

export default SpecsSection;
