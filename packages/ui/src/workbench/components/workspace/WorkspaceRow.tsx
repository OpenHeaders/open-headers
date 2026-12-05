/**
 * WorkspaceRow — one workspace of the Workspace Manager's list: the grip
 * that orders it, its colour and icon, its name, and its buttons.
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
import WorkspaceIdentityPicker, { type WorkspaceIdentity } from './WorkspaceIdentityPicker';

const { Text } = Typography;

interface WorkspaceRowProps {
  workspace: ExtensionWorkspace;
  isActive: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  /** Null when no publishable target exists — the button doesn't render. */
  onPublish: (() => void) | null;
  /** Null when the host has no members plane — the button doesn't render. */
  onMembers: (() => void) | null;
  /** Null when the host has no leave verb — the button doesn't render. */
  onLeave: (() => void) | null;
  onSwitch: () => void;
  onIdentityChange: (next: WorkspaceIdentity) => void;
  tokenColorBorder: string;
  tokenColorBg: string;
  tokenColorPrimary: string;
}

const WorkspaceRow: React.FC<WorkspaceRowProps> = ({
  workspace,
  isActive,
  canDelete,
  onEdit,
  onDelete,
  onDuplicate,
  onPublish,
  onMembers,
  onLeave,
  onSwitch,
  onIdentityChange,
  tokenColorBorder,
  tokenColorBg,
  tokenColorPrimary,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: workspace.id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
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

      {/* Combined identity picker — clicking the icon opens the same
          popover as the create/edit modal, letting the user change
          icon + color inline. */}
      <WorkspaceIdentityPicker
        value={{ icon: workspace.icon, color: workspace.color ?? 'neutral' }}
        onChange={onIdentityChange}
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
            <Text
              type="secondary"
              style={{
                fontSize: 11,
                padding: '1px 6px',
                border: `1px solid ${tokenColorPrimary}`,
                borderRadius: 4,
                color: tokenColorPrimary,
              }}
            >
              {t('workbench.workspace.activePill')}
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
        <Tooltip title={t('workbench.workspace.renameAria')}>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={onEdit}
            aria-label={t('workbench.workspace.renameAria')}
          />
        </Tooltip>
        <Tooltip title={t('workbench.workspace.duplicateAria')}>
          <Button
            size="small"
            icon={<CopyOutlined />}
            onClick={onDuplicate}
            aria-label={t('workbench.workspace.duplicateAria')}
          />
        </Tooltip>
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
      </Space>
    </div>
  );
};

export default WorkspaceRow;
