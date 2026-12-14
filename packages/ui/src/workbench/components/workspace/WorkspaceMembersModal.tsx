/**
 * WorkspaceMembersModal — owner self-service member management on one
 * server workspace (the access-foundation plan §8 F4), opened from the
 * WorkspaceManager row's Members button on hosts that register the
 * `workspaceMembers` capability (the served web tab).
 *
 * Any granted user sees the member list (the `workspace.read` floor —
 * you may see who else can see what you see); each control that changes
 * something renders only where the person holds its act on this
 * workspace (`workspaceMembersOffers`), and a member's only on rows the
 * plane can touch: owner rows, the operator's row, managed
 * (`origin`-stamped) rows, and unknown future roles all render as
 * plain immutable tags (the forward-tolerant decode law — verbatim,
 * never a refusal). The server re-gates every call regardless; a
 * refusal's error string renders verbatim.
 *
 * Its last line leads to Settings › Roles and permissions, where what
 * each role may do is read (`MembersRolesLink`).
 */

import { DeleteOutlined, UserAddOutlined } from '@ant-design/icons';
import { getCapability } from '@openheaders/core/capabilities';
import type { WorkspaceMemberCandidate, WorkspaceMemberRow } from '@openheaders/core/capabilities';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import {
  App as AntApp,
  Button,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Spin,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { workspaceMembersOffers } from '@openheaders/ui/workbench/offers/workspace-offers';
import MembersRolesLink from './MembersRolesLink';
import PublicShareSection from './PublicShareSection';

const { Text } = Typography;

const ROLE_LABELS: Record<'owner' | 'editor' | 'viewer', MessageKey> = {
  owner: 'workbench.serverAdmin.grants.roleOwner',
  editor: 'workbench.serverAdmin.grants.roleEditor',
  viewer: 'workbench.serverAdmin.grants.roleViewer',
};

type AssignableRole = 'editor' | 'viewer';

const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['editor', 'viewer'];

function isAssignableRole(value: string): value is AssignableRole {
  return value === 'editor' || value === 'viewer';
}

interface WorkspaceMembersModalProps {
  /** Null closes the modal. */
  workspace: ExtensionWorkspace | null;
  onClose: () => void;
  /**
   * Write the workspace's visibility (the access-foundation plan §8
   * F5). Absent = no access section renders. The server gates the
   * flip regardless; the control renders mutable only where the person
   * holds the flip's acts on the workspace. `public` is offered only
   * on hosts that register the `workspacePublicShare` capability
   * (F5b) — elsewhere the value renders as a verbatim immutable tag.
   */
  onVisibilityChange?: (visibility: 'private' | 'internal' | 'public') => Promise<boolean>;
}

interface MembersState {
  loading: boolean;
  error: string | null;
  members: readonly WorkspaceMemberRow[];
  candidates: readonly WorkspaceMemberCandidate[];
}

const EMPTY_STATE: MembersState = { loading: true, error: null, members: [], candidates: [] };

const WorkspaceMembersModal: React.FC<WorkspaceMembersModalProps> = ({ workspace, onClose, onVisibilityChange }) => {
  const t = useT();
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();
  // Resolved once per mount: capabilities are installed at boot, and a
  // per-render resolve would let an implementation returning a fresh
  // object retrigger the load effect on every render.
  const api = useMemo(() => getCapability('workspaceMembers')?.(), []);
  // Public snapshot plane (F5b) — present only on hosts whose server
  // answers the share verbs; gates the `public` Segmented option AND
  // the Public-link section below the access control.
  const publicShare = useMemo(() => getCapability('workspacePublicShare')?.(), []);
  const [state, setState] = useState<MembersState>(EMPTY_STATE);
  const [addUserId, setAddUserId] = useState<string | null>(null);
  const [addRole, setAddRole] = useState<AssignableRole>('editor');
  const [busy, setBusy] = useState(false);

  const workspaceId = workspace?.id ?? null;

  const load = useCallback(async () => {
    if (!api || !workspaceId) return;
    setState((prev) => ({ ...prev, loading: true }));
    const result = await api.list(workspaceId).catch(() => null);
    if (!result || !result.ok) {
      setState({
        loading: false,
        error: result?.error ?? t('workbench.workspace.members.loadFailed'),
        members: [],
        candidates: [],
      });
      return;
    }
    setState({
      loading: false,
      error: null,
      members: result.members ?? [],
      candidates: result.candidates ?? [],
    });
  }, [api, workspaceId, t]);

  useEffect(() => {
    if (workspaceId === null) return;
    setState(EMPTY_STATE);
    setAddUserId(null);
    setAddRole('editor');
    void load();
  }, [workspaceId, load]);

  const held = useHeldActs(workspaceId);
  const offers = useMemo(() => workspaceMembersOffers(held), [held]);

  const runMutation = useCallback(
    async (mutate: () => Promise<{ ok: boolean; error?: string }>, successText: string): Promise<boolean> => {
      setBusy(true);
      try {
        const result = await mutate().catch(() => null);
        if (!result || !result.ok) {
          message.error(result?.error ?? t('workbench.workspace.members.updateFailed'));
          return false;
        }
        message.success(successText);
        await load();
        return true;
      } finally {
        setBusy(false);
      }
    },
    [load, message, t],
  );

  const roleTag = (role: string): string =>
    role === 'owner' || role === 'editor' || role === 'viewer' ? t(ROLE_LABELS[role]) : role;

  // Access section (F5/F5b). The stored value is a plain string (the
  // forward-tolerant decode law): the known authoring values get the
  // Segmented where the flip is held — `public` counts as known only
  // where the host registers the share plane — and anything else
  // renders verbatim as an immutable tag, never coerced.
  const rawVisibility = workspace?.visibility;
  // Absent defaults per `resolveWorkspaceVisibility`'s law: private.
  const knownVisibility: 'private' | 'internal' | 'public' | null =
    rawVisibility === undefined
      ? 'private'
      : rawVisibility === 'private' || rawVisibility === 'internal'
        ? rawVisibility
        : rawVisibility === 'public' && publicShare !== undefined
          ? 'public'
          : null;
  const visibilityOptions: ReadonlyArray<'private' | 'internal' | 'public'> = publicShare
    ? ['private', 'internal', 'public']
    : ['private', 'internal'];
  const VISIBILITY_LABELS: Record<'private' | 'internal' | 'public', MessageKey> = {
    private: 'workbench.workspace.members.visibilityPrivate',
    internal: 'workbench.workspace.members.visibilityInternal',
    public: 'workbench.workspace.members.visibilityPublic',
  };
  const VISIBILITY_HINTS: Record<'private' | 'internal' | 'public', MessageKey> = {
    private: 'workbench.workspace.members.visibilityPrivateHint',
    internal: 'workbench.workspace.members.visibilityInternalHint',
    public: 'workbench.workspace.members.visibilityPublicHint',
  };
  const visibilityLabel = (value: 'private' | 'internal' | 'public'): string => t(VISIBILITY_LABELS[value]);

  const renderVisibilitySection = (): React.ReactNode => {
    if (!onVisibilityChange) return null;
    return (
      <div
        data-testid="workspace-members-visibility"
        style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}
      >
        <Text strong style={{ fontSize: 13 }}>
          {t('workbench.workspace.members.visibilityLabel')}
        </Text>
        {offers.visibility && knownVisibility !== null ? (
          <Segmented
            size="small"
            value={knownVisibility}
            disabled={busy}
            data-testid="workspace-members-visibility-segmented"
            onChange={(value) => {
              const next = value === 'internal' || value === 'public' ? value : 'private';
              if (next === knownVisibility) return;
              void runMutation(
                () => onVisibilityChange(next).then((ok) => ({ ok })),
                t('workbench.workspace.members.visibilityUpdatedToast'),
              );
            }}
            options={visibilityOptions.map((value) => ({ value, label: visibilityLabel(value) }))}
          />
        ) : (
          <Tag data-testid="workspace-members-visibility-tag">
            {knownVisibility !== null ? visibilityLabel(knownVisibility) : rawVisibility}
          </Tag>
        )}
        {knownVisibility !== null && (
          <Text type="secondary" style={{ fontSize: 12, width: '100%' }}>
            {t(VISIBILITY_HINTS[knownVisibility])}
          </Text>
        )}
      </div>
    );
  };

  const renderMember = (member: WorkspaceMemberRow): React.ReactNode => {
    // The plane touches only manual editor/viewer rows of directory
    // principals — everything else renders as an immutable tag.
    const mutable =
      offers.members &&
      !member.operator &&
      member.origin === undefined &&
      isAssignableRole(member.role) &&
      api !== undefined &&
      workspaceId !== null;
    return (
      <div
        key={member.userId}
        data-testid={`workspace-members-row-${member.userId}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 4px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <Space size={6}>
            <Text strong style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {member.displayName}
            </Text>
            {member.operator && <Tag color="gold">{t('workbench.workspace.members.operatorTag')}</Tag>}
            {member.kind === 'service' && <Tag color="geekblue">{t('workbench.serverAdmin.users.serviceTag')}</Tag>}
            {member.origin !== undefined && (
              <Tooltip title={t('workbench.workspace.members.managedTooltip')}>
                <Tag>{t('workbench.workspace.members.managedTag')}</Tag>
              </Tooltip>
            )}
          </Space>
          {member.email && (
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {member.email}
              </Text>
            </div>
          )}
        </div>
        {mutable ? (
          <Space>
            <Select
              size="small"
              value={member.role}
              disabled={busy}
              style={{ width: 110 }}
              data-testid={`workspace-members-role-${member.userId}`}
              onChange={(role: string) => {
                if (!isAssignableRole(role)) return;
                void runMutation(
                  () => api.grant(workspaceId, member.userId, role),
                  t('workbench.workspace.members.updatedToast', { name: member.displayName }),
                );
              }}
              options={ASSIGNABLE_ROLES.map((r) => ({ value: r, label: t(ROLE_LABELS[r]) }))}
            />
            <Popconfirm
              title={t('workbench.workspace.members.removeConfirm', { name: member.displayName })}
              okText={t('workbench.workspace.members.removeOk')}
              okButtonProps={{ danger: true }}
              onConfirm={() =>
                void runMutation(
                  () => api.revoke(workspaceId, member.userId),
                  t('workbench.workspace.members.removedToast', { name: member.displayName }),
                )
              }
            >
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                disabled={busy}
                data-testid={`workspace-members-remove-${member.userId}`}
                aria-label={t('workbench.workspace.members.removeAria')}
              />
            </Popconfirm>
          </Space>
        ) : (
          <Tag style={{ marginInlineEnd: 0 }}>{roleTag(member.role)}</Tag>
        )}
      </div>
    );
  };

  return (
    <Modal
      open={workspace !== null}
      title={workspace ? t('workbench.workspace.members.title', { name: workspace.name }) : ''}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {state.loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
          <Spin />
        </div>
      ) : state.error !== null ? (
        <Text type="danger">{state.error}</Text>
      ) : (
        <>
          {renderVisibilitySection()}
          {publicShare !== undefined && offers.publicLink && knownVisibility === 'public' && workspace !== null && (
            <PublicShareSection api={publicShare} workspaceId={workspace.id} workspaceName={workspace.name} />
          )}
          <div>{state.members.map(renderMember)}</div>
          {offers.members ? (
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              {state.candidates.length > 0 ? (
                <>
                  <Select
                    showSearch
                    placeholder={t('workbench.workspace.members.addPlaceholder')}
                    value={addUserId}
                    disabled={busy}
                    style={{ flex: 1, minWidth: 0 }}
                    data-testid="workspace-members-add-select"
                    onChange={(userId: string) => setAddUserId(userId)}
                    optionFilterProp="label"
                    options={state.candidates.map((c) => ({
                      value: c.userId,
                      label: c.email ? `${c.displayName} — ${c.email}` : c.displayName,
                    }))}
                  />
                  <Select
                    value={addRole}
                    disabled={busy}
                    style={{ width: 110 }}
                    data-testid="workspace-members-add-role"
                    onChange={(role: AssignableRole) => setAddRole(role)}
                    options={ASSIGNABLE_ROLES.map((r) => ({ value: r, label: t(ROLE_LABELS[r]) }))}
                  />
                  <Button
                    type="primary"
                    icon={<UserAddOutlined />}
                    disabled={busy || addUserId === null || !api || workspaceId === null}
                    data-testid="workspace-members-add-btn"
                    onClick={() => {
                      if (!api || workspaceId === null || addUserId === null) return;
                      const candidate = state.candidates.find((c) => c.userId === addUserId);
                      void runMutation(
                        () => api.grant(workspaceId, addUserId, addRole),
                        t('workbench.workspace.members.addedToast', {
                          name: candidate?.displayName ?? addUserId,
                        }),
                      ).then((ok) => {
                        if (ok) setAddUserId(null);
                      });
                    }}
                  >
                    {t('workbench.workspace.members.addButton')}
                  </Button>
                </>
              ) : (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t('workbench.workspace.members.noneToAdd')}
                </Text>
              )}
            </div>
          ) : (
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 12 }}>
              {t('workbench.workspace.members.readOnlyHint')}
            </Text>
          )}
          <MembersRolesLink onClose={onClose} />
        </>
      )}
    </Modal>
  );
};

export default WorkspaceMembersModal;
