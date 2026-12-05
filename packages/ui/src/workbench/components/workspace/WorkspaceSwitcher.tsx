/**
 * WorkspaceSwitcher — TopBar dropdown for picking the editing-scope
 * workspace of this workbench tab. Thin wrapper around
 * `WorkspaceDropdownBody` in `mode='workbench'`: row click switches
 * THIS tab; per-row check icon promotes a workspace to ACTIVE without
 * switching this tab.
 *
 * Org switcher (U5.9): the dropdown groups workspaces by Org and the
 * trigger shows the selected workspace's Org badge.
 */

import { DownOutlined } from '@ant-design/icons';
import { describeOrg, orgCatalogue } from '@openheaders/core/identity';
import { useActiveWorkspaceId } from '@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { App, Button, Dropdown, Space, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useMemo, useState } from 'react';
import { instanceLabel, instanceLabelPlural } from '@openheaders/ui/shared/host-vocabulary';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useIdentitySnapshot } from '../../../shared/hooks/useIdentitySnapshot';
import { WorkspaceDropdownBody } from '../../../shared/workspace-dropdown/WorkspaceDropdownBody';
import { WorkspaceOrgBadge } from '../../../shared/workspace-org/WorkspaceOrgBadge';
import { renderWorkspacePrefix } from './workspace-prefix';

const { Text } = Typography;

interface WorkspaceSwitcherProps {
  workspaces: ExtensionWorkspace[];
  /** The editing-scope workspace id — what THIS tab is editing. */
  activeWorkspaceId: string | null;
  /** Switch the editing-scope workspace for this tab. */
  onSwitch: (id: string) => void;
  onOpenManager: () => void;
  /** Open the back-end Settings category (the reach-nudge footer target). */
  onOpenBackendSettings: () => void;
  onExport: () => void;
  onImport?: () => void;
  /** Promote a workspace id to ACTIVE (popup/sidepanel/devpanel follow). */
  setActiveWorkspace: (id: string) => Promise<boolean>;
}

const WorkspaceSwitcher: React.FC<WorkspaceSwitcherProps> = ({
  workspaces,
  activeWorkspaceId,
  onSwitch,
  onOpenManager,
  onOpenBackendSettings,
  onExport,
  onImport,
  setActiveWorkspace,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { modal, message } = App.useApp();
  const [open, setOpen] = useState(false);
  const activeGlobalId = useActiveWorkspaceId();

  const snapshot = useIdentitySnapshot();
  const catalogue = useMemo(() => orgCatalogue(snapshot), [snapshot]);

  const selected = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const promoteWorkspaceToActive = useCallback(
    (id: string) => {
      const target = workspaces.find((w) => w.id === id);
      if (!target) return;
      modal.confirm({
        title: t('workbench.workspace.makeActiveTitle', { name: target.name }),
        content: t('workbench.workspace.makeActiveBody', { units: instanceLabelPlural(), name: target.name }),
        okText: t('workbench.workspace.makeActiveOk'),
        cancelText: t('workbench.workspace.cancel'),
        onOk: async () => {
          const ok = await setActiveWorkspace(target.id);
          if (ok) message.success(t('workbench.workspace.nowActiveToast', { name: target.name }));
        },
      });
    },
    [workspaces, modal, message, setActiveWorkspace, t],
  );

  if (!selected) return null;

  return (
    <Dropdown
        open={open}
        onOpenChange={setOpen}
        popupRender={() => (
          <WorkspaceDropdownBody
            open={open}
            workspaces={workspaces}
            selectedId={activeWorkspaceId}
            activeId={activeGlobalId}
            mode="workbench"
            onSwitch={onSwitch}
            onPromoteActive={promoteWorkspaceToActive}
            onExport={onExport}
            onImport={onImport}
            onOpenManager={onOpenManager}
            onOpenBackendSettings={onOpenBackendSettings}
            onClose={() => setOpen(false)}
            orgGrouping={{
              catalogue,
              describe: (orgId) => describeOrg(snapshot, orgId),
            }}
          />
        )}
        trigger={['click']}
        placement="bottomLeft"
      >
        <Button
          type="text"
          size="small"
          aria-label={t('workbench.workspace.switcherAria', { unit: instanceLabel(), name: selected.name })}
          style={{
            padding: '0 8px',
            height: 28,
            display: 'inline-flex',
            alignItems: 'center',
            color: token.colorText,
          }}
        >
          <Space size={6}>
            {renderWorkspacePrefix({ icon: selected.icon, color: selected.color }, token, { size: 18 })}
            <Text style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {selected.name}
            </Text>
            {catalogue.length > 1 && (
              <WorkspaceOrgBadge descriptor={describeOrg(snapshot, selected.orgId)} compact suppressTooltip={open} />
            )}
            <DownOutlined style={{ fontSize: 10, color: token.colorTextTertiary }} />
          </Space>
        </Button>
      </Dropdown>
  );
};

export default WorkspaceSwitcher;
