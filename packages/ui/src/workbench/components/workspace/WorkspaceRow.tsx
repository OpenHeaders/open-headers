/**
 * WorkspaceRow — one workspace of the Workspace Manager's list: the grip
 * that orders it, its colour and icon, its name, and its buttons.
 *
 * A control that writes the workspace is drawn only where the page hands
 * the row its press: with no grip no drag starts from the row, though
 * another row can still be dropped beside it, and a colour and icon that
 * cannot be picked are shown plain.
 *
 * What this device holds back of the workspace is the row's own to read:
 * a workspace held as a whole says "Not trusted" beside its name, and
 * one that is trusted carries the button that takes the trust back.
 * Neither is drawn until the row's record is read. The trust itself is
 * given where a held leaf is open, not here.
 */

import {
  CloudUploadOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  HolderOutlined,
  LogoutOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { Button, Space, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ShieldAlertIcon } from '@openheaders/ui/shared/icons';
import { useArrivalTrust } from '../../hooks/useArrivalTrust';
import WorkspaceIdentityPicker, { type WorkspaceIdentity } from './WorkspaceIdentityPicker';

const { Text } = Typography;

const GRIP_WIDTH = 14;

/** The small outlined word beside a workspace's name, in the tone of what it says. */
function pillStyle(color: string): React.CSSProperties {
  return { fontSize: 11, padding: '1px 6px', border: `1px solid ${color}`, borderRadius: 4, color };
}

interface WorkspaceRowProps {
  workspace: ExtensionWorkspace;
  isActive: boolean;
  /** Whether a drag can start from the row. */
  mayMove: boolean;
  /** False for the last workspace of its place: the button is greyed and says why. */
  canDelete: boolean;
  /** Null where the workspace cannot be edited — the button doesn't render. */
  onEdit: (() => void) | null;
  /** Null where the workspace cannot be deleted — the button doesn't render. */
  onDelete: (() => void) | null;
  /** Null where no place takes a new workspace — the button doesn't render. */
  onDuplicate: (() => void) | null;
  /** Null when no publishable target exists — the button doesn't render. */
  onPublish: (() => void) | null;
  /** Null when the host has no members plane — the button doesn't render. */
  onMembers: (() => void) | null;
  /** Null when the host has no leave verb — the button doesn't render. */
  onLeave: (() => void) | null;
  /** Holds the workspace again on this device. Its button is drawn while the row's own record says it is trusted. */
  onStopTrusting: () => void;
  onSwitch: () => void;
  /** Null where the colour and icon cannot be changed — they are shown, not picked. */
  onIdentityChange: ((next: WorkspaceIdentity) => void) | null;
  tokenColorBorder: string;
  tokenColorBg: string;
  tokenColorPrimary: string;
}

const WorkspaceRow: React.FC<WorkspaceRowProps> = ({
  workspace,
  isActive,
  mayMove,
  canDelete,
  onEdit,
  onDelete,
  onDuplicate,
  onPublish,
  onMembers,
  onLeave,
  onStopTrusting,
  onSwitch,
  onIdentityChange,
  tokenColorBorder,
  tokenColorBg,
  tokenColorPrimary,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const arrivalTrust = useArrivalTrust(workspace.id);
  const held = arrivalTrust?.workspaceHeld === true;
  const trusted = arrivalTrust?.workspaceHeld === false;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: workspace.id,
    disabled: { draggable: !mayMove },
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      data-testid={`workspace-row-${workspace.id}`}
      style={{
        ...style,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 12px',
        border: `1px solid ${isActive ? tokenColorPrimary : tokenColorBorder}`,
        background: tokenColorBg,
        borderRadius: 6,
      }}
    >
      {mayMove ? (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={t('workbench.workspace.dragToReorder')}
          style={{
            cursor: 'grab',
            color: token.colorTextTertiary,
            display: 'inline-flex',
            alignItems: 'center',
            background: 'transparent',
            border: 'none',
            padding: 0,
          }}
        >
          <HolderOutlined />
        </button>
      ) : (
        // The grip's room, so the rows of one list stay in line.
        <span aria-hidden style={{ display: 'inline-flex', width: GRIP_WIDTH }} />
      )}

      {/* Combined identity picker — clicking the icon opens the same
          popover as the create/edit modal, letting the user change
          icon + color inline. */}
      <WorkspaceIdentityPicker
        value={{ icon: workspace.icon, color: workspace.color ?? 'neutral' }}
        onChange={onIdentityChange ?? undefined}
        readOnly={onIdentityChange === null}
        size={28}
      />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Text
            strong
            style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 320 }}
            title={workspace.name}
          >
            {workspace.name}
          </Text>
          {isActive && (
            <Text type="secondary" style={pillStyle(tokenColorPrimary)}>
              {t('workbench.workspace.activePill')}
            </Text>
          )}
          {held && (
            <Text
              type="secondary"
              style={pillStyle(token.colorWarning)}
              data-testid={`workspace-not-trusted-${workspace.id}`}
            >
              {t('workbench.workspace.notTrustedPill')}
            </Text>
          )}
        </div>
        {workspace.description ? (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {workspace.description}
          </Text>
        ) : null}
      </div>

      <Space>
        {!isActive && (
          <Button size="small" onClick={onSwitch}>
            {t('workbench.workspace.switch')}
          </Button>
        )}
        {onEdit && (
          <Tooltip title={t('workbench.workspace.renameAria')}>
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={onEdit}
              aria-label={t('workbench.workspace.renameAria')}
            />
          </Tooltip>
        )}
        {onDuplicate && (
          <Tooltip title={t('workbench.workspace.duplicateAria')}>
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={onDuplicate}
              aria-label={t('workbench.workspace.duplicateAria')}
            />
          </Tooltip>
        )}
        {onPublish && (
          <Tooltip title={t('workbench.workspace.publishAria')}>
            <Button
              size="small"
              icon={<CloudUploadOutlined />}
              onClick={onPublish}
              aria-label={t('workbench.workspace.publishAria')}
            />
          </Tooltip>
        )}
        {onMembers && (
          <Tooltip title={t('workbench.workspace.members.openAria')}>
            <Button
              size="small"
              icon={<TeamOutlined />}
              onClick={onMembers}
              data-testid={`workspace-members-open-${workspace.id}`}
              aria-label={t('workbench.workspace.members.openAria')}
            />
          </Tooltip>
        )}
        {trusted && (
          <Tooltip title={t('workbench.workspace.stopTrustingAria')}>
            <Button
              size="small"
              icon={<ShieldAlertIcon />}
              onClick={onStopTrusting}
              data-testid={`workspace-stop-trusting-${workspace.id}`}
              aria-label={t('workbench.workspace.stopTrustingAria')}
            />
          </Tooltip>
        )}
        {onLeave && (
          <Tooltip title={t('workbench.workspace.leaveAria')}>
            <Button
              size="small"
              icon={<LogoutOutlined />}
              danger
              onClick={onLeave}
              aria-label={t('workbench.workspace.leaveAria')}
            />
          </Tooltip>
        )}
        {/* A disabled button fires no pointer events, so the tooltip hangs
            off a wrapper to still explain the grey state. */}
        {onDelete && (
          <Tooltip title={t(canDelete ? 'workbench.workspace.deleteAria' : 'workbench.workspace.deleteLastInPlace')}>
            <span style={{ display: 'inline-flex' }}>
              <Button
                size="small"
                icon={<DeleteOutlined />}
                danger
                onClick={onDelete}
                disabled={!canDelete}
                aria-label={t('workbench.workspace.deleteAria')}
              />
            </span>
          </Tooltip>
        )}
      </Space>
    </div>
  );
};

export default WorkspaceRow;
