/**
 * PanelWorkspaceSelector — slim workspace switcher for the DevTools
 * panel. System surface (always reflects ACTIVE), so row click promotes
 * the workspace to ACTIVE — same semantics as the popup pill.
 *
 * Trigger styling matches `PanelEnvironmentSelector` (24px height,
 * subtle border) so the toolbar reads as a paired control: workspace
 * on the left, environment on the right.
 */

import { DownOutlined } from '@ant-design/icons';
import { describeOrg, orgCatalogue } from '@openheaders/core/identity';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useIdentitySnapshot } from '@openheaders/ui/shared/hooks/useIdentitySnapshot';
import { useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { useSurface } from '@openheaders/ui/shared/surface';
import { WorkspaceOrgBadge } from '@openheaders/ui/shared/workspace-org/WorkspaceOrgBadge';
import { WorkspaceDropdownBody } from '@openheaders/ui/shared/workspace-dropdown/WorkspaceDropdownBody';
import { openWorkspace } from '@openheaders/ui/shared/workspace-intent';
import { renderWorkspacePrefix } from '@openheaders/ui/workbench/components/workspace/workspace-prefix';
import { Button, Dropdown, Space, Typography, theme } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import { usePanelOffers } from '../offers/PanelOffersContext';

const { Text } = Typography;

export const PanelWorkspaceSelector: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const surface = useSurface();
  const { importDoor } = usePanelOffers();
  const { workspaces, activeWorkspaceId, activeWorkspace, setActiveWorkspace } = useWorkspaces();
  const snapshot = useIdentitySnapshot();
  const catalogue = useMemo(() => orgCatalogue(snapshot), [snapshot]);
  const [open, setOpen] = useState(false);

  if (!activeWorkspace) return null;

  return (
    <Dropdown
      open={open}
      onOpenChange={setOpen}
      popupRender={() => (
        <WorkspaceDropdownBody
          open={open}
          workspaces={workspaces}
          selectedId={activeWorkspaceId}
          activeId={activeWorkspaceId}
          mode="system"
          onPromoteActive={(id) => {
            void setActiveWorkspace(id);
          }}
          onExport={() => {
            void openWorkspace({ kind: 'open-export-modal' }, surface.mode);
          }}
          onImport={
            importDoor
              ? () => {
                  void openWorkspace({ kind: 'open-import-modal' }, surface.mode);
                }
              : undefined
          }
          onOpenManager={() => {
            void openWorkspace({ kind: 'open-workspace-manager' }, surface.mode);
          }}
          onOpenBackendSettings={() => {
            void openWorkspace({ kind: 'open-settings', target: { categoryId: 'backendConnections' } }, surface.mode);
          }}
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
        size="small"
        aria-label={t('panel.toolbar.activeWorkspaceAria', { name: activeWorkspace.name })}
        style={{
          padding: '0 8px',
          height: 24,
          display: 'inline-flex',
          alignItems: 'center',
        }}
      >
        <Space size={4}>
          {renderWorkspacePrefix({ icon: activeWorkspace.icon, color: activeWorkspace.color }, token, { size: 12 })}
          {/* Width cap lives in CSS (`.dt-workspace-name`) so the
              responsive tiers can tighten it — 120px default, narrower
              at md, icon-only at sm (panel-responsive.css). */}
          <Text
            className="dt-workspace-name"
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: token.colorText,
              fontSize: 12,
            }}
          >
            {activeWorkspace.name}
          </Text>
          {catalogue.length > 1 && (
            <WorkspaceOrgBadge
              descriptor={describeOrg(snapshot, activeWorkspace.orgId)}
              compact
              suppressTooltip={open}
            />
          )}
          <DownOutlined style={{ fontSize: 9, color: token.colorTextTertiary }} />
        </Space>
      </Button>
    </Dropdown>
  );
};
