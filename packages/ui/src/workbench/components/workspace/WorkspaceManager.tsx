/**
 * WorkspaceManager — full-page workspace administration (workbench.html
 * only). Lives in its own tab mode; invoked from the WorkspaceSwitcher
 * dropdown's "Manage workspaces…" item or the command palette.
 *
 * Responsibilities:
 *   - List every workspace with name, color, created timestamp
 *   - Create / rename / delete / duplicate (via the bridge RPCs
 *     exposed on `UseWorkspacesApi`)
 *   - Drag-to-reorder via @dnd-kit — the one workspace dropped is
 *     moved through `moveWorkspace`
 *   - Color picker per workspace (neutral + 8 presets)
 *
 * Business logic lives in the hook; this component renders + delegates.
 * Delete of the last remaining workspace is disabled at the UI level in
 * addition to being rejected by the orchestrator.
 *
 * Each row asks its OWN workspace what the person may do to it, never
 * the workspace the tab is in: a control that writes a workspace is
 * drawn only on a row whose press is held. What makes a new workspace —
 * New workspace, Duplicate, Publish — is offered where some place takes
 * one, and lists only those places.
 *
 * Taking a trust back writes the device's own record and nothing of the
 * workspace: it is on every row whose workspace is trusted, whatever the
 * person may do to the workspace itself.
 */

import { PlusOutlined } from '@ant-design/icons';
import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { getCapability } from '@openheaders/core/capabilities';
import { isLastWorkspaceInOrg, type OrgDescriptor, orgCatalogue } from '@openheaders/core/identity';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { usePublishTargets } from '@openheaders/ui/shared/backend';
import { useIdentitySnapshot } from '@openheaders/ui/shared/hooks/useIdentitySnapshot';
import type { UseWorkspacesApi } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { useHeldActsByWorkspace } from '@openheaders/ui/shared/permissions/useHeldActsByWorkspace';
import { useNewWorkspacePlaces } from '@openheaders/ui/shared/workspace-org/use-new-workspace-places';
import { workspaceRowOffers } from '@openheaders/ui/workbench/offers/workspace-offers';
import { App as AntApp, Button, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useStopTrusting } from '../arrival-trust/useStopTrusting';
import DuplicateWorkspaceModal from './DuplicateWorkspaceModal';
import HomeOrgIdentityCard from './HomeOrgIdentityCard';
import OrgGroupHeader from './OrgGroupHeader';
import PublishWorkspaceModal from './PublishWorkspaceModal';
import WorkspaceFormModal from './WorkspaceFormModal';
import WorkspaceMembersModal from './WorkspaceMembersModal';
import WorkspaceRow from './WorkspaceRow';
import { dropOnTheList } from './workspace-drop';
import { renderWorkspacePrefix } from './workspace-prefix';

const { Title, Text } = Typography;

interface WorkspaceManagerProps {
  api: UseWorkspacesApi;
  /**
   * Editing-scope workspace id — what the active surface considers
   * "active" right now. In global mode this equals the oracle's active
   * workspace id; in per-window-or-tab mode it's the surface's bound
   * workspace, which may differ from the oracle.
   */
  activeWorkspaceId: string | null;
  /**
   * Mode-aware switch gesture. In global mode it writes the oracle; in
   * per-window-or-tab mode it writes only the surface's slice. Sourced
   * from the App-level handler so the dirty-draft confirmation runs.
   */
  onSwitch: (id: string) => void;
}

const WorkspaceManager: React.FC<WorkspaceManagerProps> = ({ api, activeWorkspaceId, onSwitch }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { message, modal } = AntApp.useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ExtensionWorkspace | null>(null);
  const [duplicateTarget, setDuplicateTarget] = useState<ExtensionWorkspace | null>(null);
  const [publishSource, setPublishSource] = useState<ExtensionWorkspace | null>(null);
  const [membersTarget, setMembersTarget] = useState<ExtensionWorkspace | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const snapshot = useIdentitySnapshot();
  const catalogue = useMemo(() => orgCatalogue(snapshot), [snapshot]);
  // Where a new workspace can be made (Duplicate-into's picker; the
  // new-workspace placement row lives on Backup and Sync › Sync). The
  // grouped LIST below keeps the full catalogue, since a workspace that
  // exists still needs its Org section rendered.
  const { places, defaultOrgId, isReady: placesReady } = useNewWorkspacePlaces();
  // Where New workspace lands; `null` while the person's preference is
  // not read yet and where no place takes one.
  const newWorkspaceOrgId = placesReady ? defaultOrgId : null;

  const workspaceIds = useMemo(() => api.workspaces.map((w) => w.id), [api.workspaces]);
  const heldByWorkspace = useHeldActsByWorkspace(workspaceIds);
  const stopTrusting = useStopTrusting();

  // Publish = Duplicate-into pointed at a joined Org. A workspace's own
  // Org is not a target (that's plain Duplicate); with no joined Orgs
  // there is no publish surface at all. A joined Org that takes no new
  // workspace from the person is no target either.
  const publishTargets = usePublishTargets();
  const publishTargetsFor = useCallback(
    (workspace: ExtensionWorkspace) =>
      publishTargets.filter((t) => t.orgId !== workspace.orgId && places.some((place) => place.id === t.orgId)),
    [publishTargets, places],
  );

  // Org is the top-level container — group the workspace list by Org so a
  // foreign-Org workspace never reads as belonging to the home-Org card.
  // `null` (flat list) until the identity holds more than one Org.
  const groups = useMemo(() => {
    if (catalogue.length <= 1) return null;
    const byOrg = new Map<string, ExtensionWorkspace[]>();
    for (const w of api.workspaces) {
      const arr = byOrg.get(w.orgId);
      if (arr) arr.push(w);
      else byOrg.set(w.orgId, [w]);
    }
    const ordered: Array<{ orgId: string; descriptor: OrgDescriptor | null; items: ExtensionWorkspace[] }> = [];
    for (const descriptor of catalogue) {
      const items = byOrg.get(descriptor.id);
      if (items && items.length > 0) ordered.push({ orgId: descriptor.id, descriptor, items });
      byOrg.delete(descriptor.id);
    }
    // Workspaces whose Org isn't in the catalogue still get a group.
    for (const [orgId, items] of byOrg) ordered.push({ orgId, descriptor: null, items });
    return ordered;
  }, [catalogue, api.workspaces]);

  // The ids as drawn, a group a place. The SortableContext id order
  // must match render order.
  const drawnIds = useMemo(
    () => (groups ? groups.map((g) => g.items.map((w) => w.id)) : [api.workspaces.map((w) => w.id)]),
    [groups, api.workspaces],
  );
  const orderedIds = useMemo(() => drawnIds.flat(), [drawnIds]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over) return;
      const drop = dropOnTheList(drawnIds, String(active.id), String(over.id));
      if (drop) void api.moveWorkspace(drop);
    },
    [api, drawnIds],
  );

  const handleDelete = useCallback(
    (workspace: ExtensionWorkspace) => {
      modal.confirm({
        title: t('workbench.workspace.deleteTitle', { name: workspace.name }),
        content: t('workbench.workspace.deleteBody'),
        okText: t('workbench.workspace.deleteOk'),
        okButtonProps: { danger: true },
        onOk: async () => {
          const result = await api.deleteWorkspace(workspace.id);
          if (!result.success) message.error(result.error ?? t('workbench.workspace.deleteFailed'));
          else message.success(t('workbench.workspace.deletedToast', { name: workspace.name }));
        },
      });
    },
    [api, modal, message, t],
  );

  const handleDuplicate = useCallback((workspace: ExtensionWorkspace) => {
    setDuplicateTarget(workspace);
  }, []);

  // Self-service leave (QD) — registered only by hosts whose listed
  // workspaces are grant-held (the served web tab). On success the
  // server's retraction push evicts the workspace from every open tab
  // of this user, so no local removal follows the call.
  const leaveWorkspace = getCapability('leaveWorkspace');
  // Owner self-service member management (F4) — same host posture; the
  // server gates mutations on the caller's owner role per call, so the
  // affordance renders for every row and the modal is honest about
  // what the caller may change.
  const workspaceMembers = getCapability('workspaceMembers');
  const handleLeave = useCallback(
    (workspace: ExtensionWorkspace) => {
      if (!leaveWorkspace) return;
      modal.confirm({
        title: t('workbench.workspace.leaveTitle', { name: workspace.name }),
        content: t('workbench.workspace.leaveBody'),
        okText: t('workbench.workspace.leaveOk'),
        okButtonProps: { danger: true },
        onOk: async () => {
          const result = await leaveWorkspace(workspace.id);
          if (!result.ok) message.error(result.error ?? t('workbench.workspace.leaveFailed'));
          else message.success(t('workbench.workspace.leftToast', { name: workspace.name }));
        },
      });
    },
    [leaveWorkspace, modal, message, t],
  );

  const renderRow = (w: ExtensionWorkspace): React.ReactNode => {
    const offers = workspaceRowOffers(heldByWorkspace.of(w.id));
    return (
      <WorkspaceRow
        key={w.id}
        workspace={w}
        isActive={w.id === activeWorkspaceId}
        mayMove={offers.move}
        canDelete={!isLastWorkspaceInOrg(api.workspaces, w.id)}
        onEdit={offers.edit ? () => setEditTarget(w) : null}
        onDelete={offers.remove ? () => handleDelete(w) : null}
        onDuplicate={places.length > 0 ? () => handleDuplicate(w) : null}
        onPublish={publishTargetsFor(w).length > 0 ? () => setPublishSource(w) : null}
        onMembers={workspaceMembers ? () => setMembersTarget(w) : null}
        onLeave={leaveWorkspace ? () => handleLeave(w) : null}
        onStopTrusting={() => stopTrusting({ kind: 'workspace', workspaceId: w.id })}
        onSwitch={() => onSwitch(w.id)}
        onIdentityChange={
          offers.colorAndIcon
            ? (identity) => {
                // Coerce undefined icon → null so the backend's "clear" path
                // runs instead of "leave unchanged".
                void api.updateWorkspace(w.id, { color: identity.color, icon: identity.icon ?? null });
              }
            : null
        }
        tokenColorBorder={token.colorBorderSecondary}
        tokenColorBg={token.colorBgContainer}
        tokenColorPrimary={token.colorPrimary}
      />
    );
  };

  return (
    <div style={{ padding: 24, maxWidth: 920, margin: '0 auto', height: '100%', overflow: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>
          {t('workbench.workspace.title')}
        </Title>
        {newWorkspaceOrgId !== null && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            {t('workbench.workspace.newWorkspace')}
          </Button>
        )}
      </div>

      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        {t('workbench.workspace.intro')}
      </Text>

      <HomeOrgIdentityCard />

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={orderedIds} strategy={verticalListSortingStrategy}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {groups
              ? groups.map((group) => (
                  <div key={group.orgId} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {/* The home Org is already headed by HomeOrgIdentityCard
                        above; every other Org gets its own section header. */}
                    {!group.descriptor?.isHome && <OrgGroupHeader descriptor={group.descriptor} />}
                    {group.items.map(renderRow)}
                  </div>
                ))
              : api.workspaces.map(renderRow)}
          </div>
        </SortableContext>
      </DndContext>

      <WorkspaceFormModal
        open={createOpen}
        title={t('workbench.workspace.newWorkspace')}
        okText={t('workbench.workspace.createOk')}
        onCancel={() => setCreateOpen(false)}
        onSubmit={async (values) => {
          if (newWorkspaceOrgId === null) return false;
          const ws = await api.createWorkspace({ ...values, orgId: newWorkspaceOrgId });
          if (!ws) {
            message.error(t('workbench.workspace.createFailed'));
            return false;
          }
          message.success(
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, verticalAlign: 'middle' }}>
              {t('workbench.workspace.createdToastPrefix')}
              {renderWorkspacePrefix({ icon: ws.icon, color: ws.color }, token, { size: 16 })}
              {ws.name}
            </span>,
          );
          return true;
        }}
      />

      <DuplicateWorkspaceModal
        source={duplicateTarget}
        places={places}
        onCancel={() => setDuplicateTarget(null)}
        onSubmit={async (values) => {
          if (!duplicateTarget) return false;
          const created = await api.duplicateWorkspace(duplicateTarget.id, values);
          if (!created) {
            message.error(t('workbench.workspace.duplicateFailed'));
            return false;
          }
          message.success(t('workbench.workspace.duplicatedToast', { source: duplicateTarget.name, name: created.name }));
          return true;
        }}
      />

      <WorkspaceMembersModal
        // Live row lookup: a visibility flip lands through the mirror,
        // and the open modal must show the post-write value rather than
        // the record captured when the modal opened.
        workspace={membersTarget ? (api.workspaces.find((w) => w.id === membersTarget.id) ?? membersTarget) : null}
        onClose={() => setMembersTarget(null)}
        onVisibilityChange={async (visibility) => {
          if (!membersTarget) return false;
          const result = await api.updateWorkspace(membersTarget.id, { visibility });
          return result.success;
        }}
      />

      <PublishWorkspaceModal
        source={publishSource}
        targets={publishSource ? publishTargetsFor(publishSource) : []}
        onCancel={() => setPublishSource(null)}
        onSubmit={async (values) => {
          if (!publishSource) return false;
          const created = await api.duplicateWorkspace(publishSource.id, values);
          if (!created) {
            message.error(t('workbench.workspace.publishFailed'));
            return false;
          }
          const target = publishTargets.find((pt) => pt.orgId === values.targetOrgId);
          message.success(
            t('workbench.workspace.publishedToast', {
              name: created.name,
              place: target?.place ?? t('workbench.workspace.selectedOrgFallback'),
            }),
          );
          return true;
        }}
      />

      <WorkspaceFormModal
        open={editTarget !== null}
        title={t('workbench.workspace.editTitle')}
        okText={t('workbench.workspace.saveOk')}
        initial={editTarget ?? undefined}
        onCancel={() => setEditTarget(null)}
        onSubmit={async (values) => {
          if (!editTarget) return false;
          // Explicit null clears the icon on the backend — the picker
          // emits `undefined` when the user selects "No icon", so
          // coerce undefined to null here to distinguish "no change"
          // (field not in the patch) from "clear it" (null).
          const result = await api.updateWorkspace(editTarget.id, { ...values, icon: values.icon ?? null });
          if (result.success) {
            message.success(t('workbench.workspace.updatedToast', { name: result.workspace.name }));
            return true;
          }
          if (result.reason === 'not-found') {
            message.error(t('workbench.workspace.deletedElsewhere'));
            setEditTarget(null);
            return false;
          }
          message.error(
            'message' in result
              ? t('workbench.workspace.updateFailedWithMessage', { message: result.message })
              : t('workbench.workspace.updateFailed'),
          );
          return false;
        }}
      />
    </div>
  );
};

export default WorkspaceManager;
