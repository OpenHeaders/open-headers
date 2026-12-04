/**
 * SpecsSection — the `api-requests` view's SPECS group, listing the
 * workspace's API specification documents. Header `+` opens a menu
 * with one row per request kind a spec feeds — the kind's badge, then
 * the format that feeds it (AsyncAPI 3.0 twice: WebSocket and MQTT) —
 * and creates a new spec from that kind's blank scaffold; the body
 * lists the workspace's rules file first, then the spec nodes. While that
 * row shows, the section draws no empty state: the header's `+` is the
 * road to a first spec, as under System Templates.
 * Owns only its own `theme.useToken()` read; the node lists, the create
 * action, and the expansion state arrive as props.
 */

import { PlusOutlined } from '@ant-design/icons';
import { Dropdown, Tooltip, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { requestKindMeta } from '../../request-kind-menu';
import { codeBadge } from '../shared/code-badge';
import { SPEC_FORMAT_LABELS } from '../specs/spec-format-labels';
import { BLANK_ROOTS, type SpecCreateKind } from '../specs/spec-scaffold';
import { SectionHeader } from './SectionHeader';
import type { TreeNode } from './types';
import type { SidebarNodeRenderers } from './useSidebarNodeRenderers';

/** One row per request kind, led by the badge the New Request menu
 *  teaches, so the create menu reads as a mapping, not a glossary. */
const CREATE_KINDS: readonly SpecCreateKind[] = ['http', 'grpc', 'websocket', 'mqtt', 'graphql'];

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
            menu={{
              items: CREATE_KINDS.map((kind) => ({
                key: kind,
                icon: codeBadge(requestKindMeta(kind).code),
                label: SPEC_FORMAT_LABELS[BLANK_ROOTS[kind].format],
                onClick: () => void createNewSpec(kind),
              })),
            }}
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
