/**
 * CreateWorkflowFromRequestsModal — the request picker behind the
 * request tree's "Create Workflow…" container action (collection /
 * folder `⋯` menu) and a new workflow's "From a collection" start.
 * Renders the container's subtree as a checkable tree with every
 * request a step can be made from pre-checked (`workflow-seed.ts` says
 * which); confirming hands the selected requests — in tree order — to
 * the host, which opens a seeded Live Workflow draft or stages them in
 * the one that is open (`confirm`). Nothing is persisted here: the draft
 * editor owns review + Save, matching the single-request Extract flow.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { TreeNode } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Modal, Tree, Typography } from 'antd';
import type { DataNode } from 'antd/es/tree';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { WorkflowSeedStep } from '../../types';
import { graphqlTag, methodTag, mqttTag } from '../sidebar/icons';
import { collectRequestSeeds, type SeedOffers, seedOfNode } from './workflow-seed';

const { Text } = Typography;

export interface WorkflowFromRequestsTarget {
  /** Container (collection / folder) name — titles the modal and pre-names the draft. */
  name: string;
  /** The container's subtree, as the sidebar renders it. */
  tree: TreeNode[];
}

interface Props {
  /** Non-null opens the modal. */
  target: WorkflowFromRequestsTarget | null;
  /** What confirming does, and so what its button says: a new workflow is made, or steps join the open one. */
  confirm?: 'create' | 'add';
  onCancel: () => void;
  onCreate: (name: string, seedSteps: WorkflowSeedStep[]) => void;
}

function seedTag(seed: WorkflowSeedStep): React.ReactNode {
  if (seed.kind === 'graphql') return graphqlTag();
  return seed.kind === 'mqtt' ? mqttTag() : methodTag(seed.method);
}

function toDataNodes(tree: readonly TreeNode[], offers: SeedOffers): DataNode[] {
  const nodes: DataNode[] = [];
  for (const node of tree) {
    if (node.type === 'folder') {
      const children = toDataNodes(node.children, offers);
      nodes.push({
        key: `folder:${node.uid}`,
        title: <span data-testid={`wf-from-requests-folder-${node.uid}`}>{node.name}</span>,
        selectable: false,
        children,
        // A folder with no requests underneath has nothing to check.
        disabled: children.length === 0,
      });
      continue;
    }
    const seed = seedOfNode(node, offers);
    if (seed === null) continue;
    nodes.push({
      key: node.uid,
      selectable: false,
      title: (
        <span
          data-testid={`wf-from-requests-node-${node.uid}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          {seedTag(seed)}
          {node.name}
        </span>
      ),
    });
  }
  return nodes;
}

const CreateWorkflowFromRequestsModal: React.FC<Props> = ({ target, confirm = 'create', onCancel, onCreate }) => {
  const t = useT();
  const sessionAuthoring = hasCapability('workflowSessionAuthoring');
  const offers = useMemo<SeedOffers>(() => ({ sessionAuthoring }), [sessionAuthoring]);
  const allSeeds = useMemo(() => (target ? collectRequestSeeds(target.tree, offers) : []), [target, offers]);
  const [checkedUids, setCheckedUids] = useState<ReadonlySet<string>>(new Set());

  // Re-arm on every open: all requests pre-checked — unchecking the
  // unwanted few is the lighter gesture for the common case.
  useEffect(() => {
    if (target) setCheckedUids(new Set(collectRequestSeeds(target.tree, offers).map((s) => s.requestUid)));
  }, [target, offers]);

  const treeData = useMemo(() => (target ? toDataNodes(target.tree, offers) : []), [target, offers]);
  const requestUids = useMemo(() => new Set(allSeeds.map((s) => s.requestUid)), [allSeeds]);
  const selected = useMemo(
    () => collectRequestSeeds(target?.tree ?? [], offers, checkedUids),
    [target, offers, checkedUids],
  );

  return (
    <Modal
      open={target !== null}
      title={
        <span style={{ fontSize: 13, fontWeight: 600 }}>
          {t('workbench.editors.live.fromRequests.title', { name: target?.name ?? '' })}
        </span>
      }
      width={440}
      onCancel={onCancel}
      okText={
        <span data-testid="wf-from-requests-create">
          {t(
            confirm === 'add'
              ? 'workbench.editors.live.fromRequests.addButton'
              : 'workbench.editors.live.fromRequests.createButton',
            { count: selected.length },
          )}
        </span>
      }
      okButtonProps={{ size: 'small', disabled: selected.length === 0 }}
      cancelButtonProps={{ size: 'small' }}
      onOk={() => {
        if (target && selected.length > 0) onCreate(target.name, selected);
      }}
      destroyOnHidden
    >
      <div data-testid="wf-from-requests-modal">
        {allSeeds.length === 0 ? (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('workbench.editors.live.fromRequests.empty')}
          </Text>
        ) : (
          <>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
              {t('workbench.editors.live.fromRequests.hint')}
            </Text>
            <Tree
              checkable
              defaultExpandAll
              selectable={false}
              treeData={treeData}
              checkedKeys={[...checkedUids]}
              onCheck={(keys) => {
                const flat = Array.isArray(keys) ? keys : keys.checked;
                setCheckedUids(new Set(flat.map(String).filter((k) => requestUids.has(k))));
              }}
              style={{ maxHeight: 320, overflowY: 'auto', overscrollBehavior: 'none' }}
            />
          </>
        )}
      </div>
    </Modal>
  );
};

export default CreateWorkflowFromRequestsModal;
