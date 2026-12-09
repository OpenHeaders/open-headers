/**
 * PlannedCollectionTreeView — the collection a dialog is about to make,
 * drawn as the sidebar will show it: the sidebar's own rows, the
 * collection's row first, every folder open. A folder's row folds it;
 * nothing else is pressable — the tree is a reading, not a picker.
 */

import { FolderOpenOutlined, FolderOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import { folderTag, graphqlTag, grpcTag, iconEl, methodTag, mqttTag, websocketTag } from '../sidebar/icons';
import { TreeNodeRow } from '../sidebar/TreeNodeRow';
import type { TreeNode } from '../sidebar/types';
import type { PlannedCollectionTree, PlannedNode, PlannedRequestLead } from './planned-collection-tree';

const QUIET = 'var(--ant-color-text-tertiary, #999)';
const COLLECTION_ROW_ID = 'planned:collection';
const TREE_HEIGHT = 300;

const inert = { canRename: false, canDelete: false, canAddChild: false };
const noop = (): void => {};

/** The sidebar's own tag for a request of each kind. */
function leadTag(lead: PlannedRequestLead): React.ReactNode {
  switch (lead.kind) {
    case 'http':
      return methodTag(lead.method);
    case 'grpc':
      return grpcTag();
    case 'websocket':
      return websocketTag('raw');
    case 'mqtt':
      return mqttTag();
    case 'graphql':
      return graphqlTag();
  }
}

interface PlannedCollectionTreeViewProps {
  /** The collection's name as typed; blank reads as `namePlaceholder`. */
  name: string;
  namePlaceholder: string;
  tree: PlannedCollectionTree;
  /** The heading over the tree. */
  caption: string;
  /** Under the heading, one quiet line — what the dialog will make, counted. */
  counts: string;
}

const PlannedCollectionTreeView: React.FC<PlannedCollectionTreeViewProps> = ({
  name,
  namePlaceholder,
  tree,
  caption,
  counts,
}) => {
  const { token } = theme.useToken();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());

  const rows = useMemo(() => {
    const named = name.trim() !== '';
    const out: TreeNode[] = [
      {
        id: COLLECTION_ROW_ID,
        kind: 'group',
        label: named ? name : namePlaceholder,
        depth: 0,
        expandable: true,
        icon: iconEl(FolderOpenOutlined, QUIET),
        ...(named ? {} : { labelColor: QUIET }),
        ...inert,
      },
    ];
    if (collapsed.has(COLLECTION_ROW_ID)) return out;
    const walk = (nodes: readonly PlannedNode[], depth: number, parentId: string): void => {
      for (const node of nodes) {
        const id = `planned:${node.key}`;
        if (node.kind === 'request') {
          out.push({
            id,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: false,
            parentId,
            icon: leadTag(node.lead),
            ...inert,
          });
          continue;
        }
        out.push({
          id,
          kind: 'folder',
          label: node.name,
          depth,
          expandable: true,
          parentId,
          icon: folderTag(FolderOutlined),
          ...inert,
        });
        if (!collapsed.has(id)) walk(node.children, depth + 1, id);
      }
    };
    walk(tree.children, 1, COLLECTION_ROW_ID);
    return out;
  }, [tree, name, namePlaceholder, collapsed]);

  const toggle = (id: string): void =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div
      style={{
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusSM,
        background: token.colorFillAlter,
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
      }}
      data-testid="planned-collection-tree"
    >
      <div style={{ padding: '6px 12px 4px' }}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{caption}</div>
        <div style={{ fontSize: 11, color: token.colorTextSecondary }} data-testid="planned-collection-counts">
          {counts}
        </div>
      </div>
      <div style={{ height: TREE_HEIGHT, overflowY: 'auto', overscrollBehavior: 'none' }}>
        {rows.map((row) => (
          <TreeNodeRow
            key={row.id}
            node={row}
            isSelected={false}
            isFocused={false}
            isRenaming={false}
            isExpanded={!collapsed.has(row.id)}
            onClick={row.expandable ? () => toggle(row.id) : noop}
            onDoubleClick={noop}
            onStartRename={noop}
          />
        ))}
      </div>
    </div>
  );
};

export default PlannedCollectionTreeView;
