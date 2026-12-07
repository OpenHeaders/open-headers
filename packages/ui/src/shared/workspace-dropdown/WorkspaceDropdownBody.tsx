/**
 * WorkspaceDropdownBody — shared dropdown body for picking a workspace.
 *
 * Used by:
 *   - Workbench `WorkspaceSwitcher` (TopBar) in `mode='workbench'`:
 *     row click switches THIS tab's editing scope; the per-row check
 *     icon promotes a workspace to ACTIVE without switching this tab.
 *     Selected and active can differ — that's the flexible workbench
 *     surface.
 *   - Popup / sidepanel / devpanel pills in `mode='system'`:
 *     those surfaces always follow ACTIVE, so the only meaningful
 *     gesture is "set active". Row click promotes the workspace to
 *     ACTIVE; the per-row check icon is hidden because it would be
 *     redundant. Selected ≡ active here.
 *
 * Org switcher (Phase U5.9): when {@link WorkspaceDropdownBodyProps.orgGrouping}
 * is supplied the list is GROUPED by Org — every Org, no filter — so a
 * workbench tab can roam to any workspace in any Org. Clicking an Org
 * header switches to that Org (per the surface's mode). A footer shows
 * the globally active workspace + its Org.
 */

import {
  CheckCircleFilled,
  CheckCircleOutlined,
  CloudSyncOutlined,
  ExportOutlined,
  ImportOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import type { OrgDescriptor } from '@openheaders/core/identity';
import { resolveOrgActiveWorkspace } from '@openheaders/core/identity';
import { getHostStorage, OH } from '@openheaders/core/storage';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { InputRef } from 'antd';
import { Button, Divider, Input, Popover, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { renderWorkspacePrefix } from '../../workbench/components/workspace/workspace-prefix';
import { openServerPage, serverPageForOrg } from '../workspace-org/server-page';
import { orgStateText, orphanedOrgAnnotation, useOrgSyncAnnotations } from '../backend';
import { OrgIcon } from '../workspace-org/OrgIcon';
import { useOrgPlace } from '../workspace-org/use-org-place';
import { WorkspaceOrgBadge } from '../workspace-org/WorkspaceOrgBadge';
import './WorkspaceDropdownBody.css';

const { Text } = Typography;

export type WorkspaceDropdownMode = 'workbench' | 'system';

export interface WorkspaceDropdownBodyProps {
  /**
   * The hosting dropdown's open state. The body stays mounted across
   * open/close, so when a click closes the dropdown while the pointer
   * rests on a hover hint (the header's landing tooltip, the check-icon
   * tooltip, the ACTIVE tag explainer), no mouseout ever fires and the
   * hint would linger over whatever the click revealed. All hover hints
   * inside the body force-hide while this is false.
   */
  open?: boolean;
  workspaces: ExtensionWorkspace[];
  /** Editing-scope (selected) workspace id for this surface. */
  selectedId: string | null;
  /** Globally active workspace id (the one popup/sidepanel/devpanel follow). */
  activeId: string | null;
  mode: WorkspaceDropdownMode;
  /**
   * Switch the editing-scope workspace for this surface (workbench
   * mode). Not invoked in system mode — system surfaces follow ACTIVE,
   * so {@link onPromoteActive} handles row clicks instead.
   */
  onSwitch?: (id: string) => void;
  /** Promote the given workspace to ACTIVE. */
  onPromoteActive: (id: string) => void;
  onExport: () => void;
  /** Opens the import hub. Absent where an import may not land in the shown workspace: no entry is drawn. */
  onImport?: () => void;
  onOpenManager: () => void;
  onClose: () => void;
  /**
   * Optional extra search-row content (e.g. a settings popover trigger
   * for the workbench surface). Rendered to the right of the search
   * input.
   */
  searchRowExtra?: React.ReactNode;
  /**
   * Org switcher (U5.9). When supplied, the list is grouped by Org —
   * every Org, no filter — so tabs roam free. An Org header switches to
   * that Org: it resolves the Org's remembered / default / first
   * workspace and routes it through the surface's normal pick handler.
   * A footer shows the globally active workspace + its Org.
   */
  orgGrouping?: {
    /** Every Org the identity belongs to, local → personal → team. */
    catalogue: OrgDescriptor[];
    /** Resolve an `orgId` to its descriptor; `null` pre-bootstrap. */
    describe: (orgId: string) => OrgDescriptor | null;
  };
  /**
   * Opens Settings › Backup and Sync › Sync. When supplied, the dropdown
   * carries its one entry row into Backup and Sync (the plan D2 — the
   * VS Code gear-menu shape); the row always shows, whatever is
   * connected. Omit it to hide the row entirely.
   */
  onOpenBackendSettings?: () => void;
  /**
   * Placement for the "ACTIVE" tag explainer popover. Narrow surfaces
   * (popup / sidepanel) prefer `top` — `right` would overflow the
   * viewport on a 350-400px window. Wide surfaces (workbench /
   * devpanel) keep the default `right` so the popover doesn't cover the
   * rows above it.
   */
  popoverPlacement?: 'top' | 'right';
}

/** Title + body content block for any popover this dropdown renders. */
function renderPopoverBlock(title: string, body: string): React.ReactNode {
  return (
    <div style={{ maxWidth: 260 }}>
      <Text strong style={{ fontSize: 12 }}>
        {title}
      </Text>
      <div>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {body}
        </Text>
      </div>
    </div>
  );
}

const baseRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '5px 8px',
  cursor: 'pointer',
  borderRadius: 4,
  minWidth: 240,
};

export const WorkspaceDropdownBody: React.FC<WorkspaceDropdownBodyProps> = ({
  open = true,
  workspaces,
  selectedId,
  activeId,
  mode,
  onSwitch,
  onPromoteActive,
  onExport,
  onImport,
  onOpenManager,
  onClose,
  searchRowExtra,
  orgGrouping,
  onOpenBackendSettings,
  popoverPlacement = 'right',
}) => {
  const { token } = theme.useToken();
  const t = useT();
  // `undefined` keeps antd's hover behavior; `false` force-hides every
  // hover hint the moment the surrounding dropdown closes.
  const hintOpen = open ? undefined : false;
  const placeOf = useOrgPlace();
  const annotateOrg = useOrgSyncAnnotations();
  const [searchText, setSearchText] = useState('');
  const searchRef = useRef<InputRef>(null);

  // The per-Org `orgId → workspaceId` maps that resolve which workspace
  // an Org-switch lands on. Used both to label the Org header (naming
  // the workspace it switches to) and to perform the switch — one
  // snapshot keeps the two in sync. Subscribed (not one-shot): the
  // dropdown body stays mounted across open/close, and `OH.orgActiveWorkspace`
  // is rewritten on every workspace switch — a one-shot load would go
  // stale and the header would name the wrong target.
  const [orgPrefs, setOrgPrefs] = useState<{
    remembered: Record<string, string>;
    defaults: Record<string, string>;
  }>({ remembered: {}, defaults: {} });

  useEffect(() => {
    const storage = getHostStorage();
    if (!storage) return;
    let cancelled = false;
    const hydrate = (): void => {
      void Promise.all([storage.get(OH.orgActiveWorkspace), storage.get(OH.preferencesDefaultWorkspace)]).then(
        ([remembered, defaults]) => {
          if (!cancelled) setOrgPrefs({ remembered: remembered ?? {}, defaults: defaults ?? {} });
        },
      );
    };
    hydrate();
    const unsubscribers = [
      storage.subscribe(OH.orgActiveWorkspace, hydrate),
      storage.subscribe(OH.preferencesDefaultWorkspace, hydrate),
    ];
    return () => {
      cancelled = true;
      for (const unsubscribe of unsubscribers) unsubscribe?.();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchText.toLowerCase().trim();
    if (!q) return workspaces;
    return workspaces.filter((w) => w.name.toLowerCase().includes(q));
  }, [workspaces, searchText]);

  // Org is the top-level container — group the (already search-filtered)
  // list by Org, ordered by the catalogue. No filtering: every Org's
  // workspaces are reachable so a tab can switch to anything. The header
  // shows even with a single Org: it names where the workspaces live and
  // signals that the binding can be extended. A joined Org that granted
  // nothing yet keeps its group too — the switcher is where a person
  // looks for the place — with the fact and the way to the server's own
  // page under it; only a search hides the empty group. `null` (flat
  // list) only when there is no catalogue at all (pre-bootstrap).
  const searching = searchText.trim().length > 0;
  const groups = useMemo(() => {
    if (!orgGrouping || orgGrouping.catalogue.length < 1) return null;
    const byOrg = new Map<string, ExtensionWorkspace[]>();
    for (const w of filtered) {
      const arr = byOrg.get(w.orgId);
      if (arr) arr.push(w);
      else byOrg.set(w.orgId, [w]);
    }
    const ordered: Array<{ orgId: string; descriptor: OrgDescriptor | null; items: ExtensionWorkspace[] }> = [];
    for (const descriptor of orgGrouping.catalogue) {
      const items = byOrg.get(descriptor.id) ?? [];
      if (items.length > 0 || !searching) ordered.push({ orgId: descriptor.id, descriptor, items });
      byOrg.delete(descriptor.id);
    }
    // Workspaces whose Org isn't in the catalogue (e.g. the pre-bootstrap
    // sentinel) still get a group so they're never unreachable.
    for (const [orgId, items] of byOrg) ordered.push({ orgId, descriptor: null, items });
    return ordered;
  }, [orgGrouping, filtered, searching]);

  const activeWorkspace = useMemo(
    () => (activeId ? (workspaces.find((w) => w.id === activeId) ?? null) : null),
    [workspaces, activeId],
  );

  const handleClose = (): void => {
    setSearchText('');
    onClose();
  };

  // One segment of the compact action row (Export | Manage | Import) —
  // equal-width, centered, non-wrapping so a crowded row widens the
  // shrink-to-fit popup instead of breaking words.
  const footerSegment = (icon: React.ReactNode, label: string, onClick: () => void) => (
    <div
      role="menuitem"
      className="oh-env-row"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        flex: 1,
        whiteSpace: 'nowrap',
        padding: '5px 8px',
        cursor: 'pointer',
        borderRadius: token.borderRadiusSM,
        color: token.colorTextSecondary,
      }}
      onClick={() => {
        onClick();
        handleClose();
      }}
    >
      {icon}
      <Text style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{label}</Text>
    </div>
  );

  const pickWorkspace = (id: string, isSelected: boolean, isActive: boolean): void => {
    if (mode === 'workbench') {
      if (!isSelected) onSwitch?.(id);
    } else {
      if (!isActive) onPromoteActive(id);
    }
    handleClose();
  };

  // The workspace an Org-header click would switch to — its remembered →
  // default → first workspace (`resolveOrgActiveWorkspace`).
  const resolveOrgTarget = (orgId: string): ExtensionWorkspace | null => {
    const id = resolveOrgActiveWorkspace(orgId, workspaces, orgPrefs.remembered, orgPrefs.defaults);
    return id ? (workspaces.find((w) => w.id === id) ?? null) : null;
  };

  // Switching to an Org routes its resolved target through the surface's
  // normal pick handler — per-tab in workbench, global active in system.
  const handleSwitchOrg = (orgId: string): void => {
    const targetWs = resolveOrgTarget(orgId);
    if (!targetWs) return;
    pickWorkspace(targetWs.id, targetWs.id === selectedId, targetWs.id === activeId);
  };

  // Under a group header a row indents past the header's Org icon (12px
  // glyph + 6px gap), so the workspaces read as the header's children.
  const renderRow = (w: ExtensionWorkspace, grouped: boolean): React.ReactNode => {
    const isSelected = w.id === selectedId;
    const isActive = w.id === activeId;
    const rowStyle: React.CSSProperties = {
      ...baseRowStyle,
      ...(grouped ? { paddingLeft: 26 } : {}),
      ...(isSelected ? { background: token.colorPrimaryBg, color: token.colorPrimaryText } : {}),
    };
    return (
      <div
        key={w.id}
        role="menuitem"
        aria-current={isSelected ? 'true' : undefined}
        className="oh-env-row"
        style={rowStyle}
        onClick={() => pickWorkspace(w.id, isSelected, isActive)}
      >
        {renderWorkspacePrefix({ icon: w.icon, color: w.color }, token, { size: 16 })}
        <Text
          style={{
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontSize: 13,
            color: 'inherit',
            fontWeight: isSelected ? 500 : 400,
          }}
        >
          {w.name}
        </Text>
        {isActive && (
          <Popover
            placement={popoverPlacement}
            mouseEnterDelay={0.3}
            zIndex={token.zIndexPopupBase + 100}
            open={hintOpen}
            content={renderPopoverBlock(
              t('shared.workspaceDropdown.activePopoverTitle'),
              t('shared.workspaceDropdown.activePopoverBody'),
            )}
          >
            <Text
              style={{
                fontSize: 10,
                color: isSelected ? token.colorPrimaryText : token.colorTextTertiary,
                flexShrink: 0,
                letterSpacing: 0.5,
                cursor: 'help',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {t('shared.workspaceDropdown.activeTag')}
            </Text>
          </Popover>
        )}
        {mode === 'workbench' ? (
          <div className="oh-env-row-actions">
            <Tooltip
              title={
                isActive
                  ? t('shared.workspaceDropdown.checkActiveTooltip')
                  : t('shared.workspaceDropdown.setActiveTooltip')
              }
              placement="top"
              mouseEnterDelay={0.3}
              open={hintOpen}
            >
              <span
                role="button"
                tabIndex={-1}
                aria-label={
                  isActive
                    ? t('shared.workspaceDropdown.checkActiveTooltip')
                    : t('shared.workspaceDropdown.makeActiveAria', { name: w.name })
                }
                className="oh-env-row-action"
                style={isActive ? { opacity: 1, cursor: 'default' } : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isActive) return;
                  onPromoteActive(w.id);
                  handleClose();
                }}
              >
                {isActive ? (
                  <CheckCircleFilled style={{ fontSize: 14, color: token.colorPrimary }} />
                ) : (
                  <CheckCircleOutlined style={{ fontSize: 14, color: token.colorTextTertiary }} />
                )}
              </span>
            </Tooltip>
          </div>
        ) : (
          isActive && <CheckCircleFilled style={{ fontSize: 14, color: token.colorPrimary, flexShrink: 0 }} />
        )}
      </div>
    );
  };

  // Under an empty group: the fact, and the server's own page where the
  // person sees what they hold and an admin grants.
  const renderNoAccessRow = (orgId: string, descriptor: OrgDescriptor): React.ReactNode => {
    const url = serverPageForOrg(orgId);
    return (
      <div
        style={{ ...baseRowStyle, cursor: 'default', paddingLeft: 26, justifyContent: 'space-between' }}
        data-testid={`workspace-dropdown-no-access-${orgId}`}
      >
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('shared.workspaceDropdown.noAccessRow')}
        </Text>
        {url !== null && (
          // A long place name clips inside the button; the title carries it whole.
          <Button
            size="small"
            title={t('shared.workspaceDropdown.openPlace', { place: descriptor.name })}
            style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            data-testid={`workspace-dropdown-open-place-${orgId}`}
            onClick={() => {
              openServerPage(url);
              onClose();
            }}
          >
            {t('shared.workspaceDropdown.openPlace', { place: descriptor.name })}
          </Button>
        )}
      </div>
    );
  };

  const renderOrgHeader = (orgId: string, descriptor: OrgDescriptor | null, empty = false): React.ReactNode => {
    // A null descriptor in grouped mode means the Org left the identity
    // snapshot — its backend record was removed with local copies kept.
    const label = descriptor ? placeOf(descriptor) : t('shared.workspaceDropdown.orphanedOrgHeader');
    // The header names the place, so only a state worth warning about
    // reads beside it — a healthy or connecting wire says nothing.
    const annotation = descriptor ? annotateOrg(orgId) : orphanedOrgAnnotation();
    const state = annotation ? orgStateText(t, annotation) : null;
    // Name the workspace the switch lands on, inline in the header —
    // the consequence of the click is visible before hovering. Shown
    // only when the click actually moves somewhere; the "why" (the
    // remembered → default → first chain of `resolveOrgActiveWorkspace`)
    // lives in a one-line tooltip on the annotation.
    const targetWs = resolveOrgTarget(orgId);
    const currentId = mode === 'workbench' ? selectedId : activeId;
    const landingWs = targetWs && targetWs.id !== currentId ? targetWs : null;
    const landsOnWhy = landingWs
      ? orgPrefs.remembered[orgId] === landingWs.id
        ? t('shared.workspaceDropdown.orgSwitch.landsOnLastUsed', { name: landingWs.name })
        : orgPrefs.defaults[orgId] === landingWs.id
          ? t('shared.workspaceDropdown.orgSwitch.landsOnDefault', { name: landingWs.name })
          : t('shared.workspaceDropdown.orgSwitch.landsOnFirst', { name: landingWs.name })
      : null;
    const ariaLabel = targetWs
      ? t('shared.workspaceDropdown.orgSwitch.ariaWithTarget', { label, name: targetWs.name })
      : t('shared.workspaceDropdown.orgSwitch.aria', { label });
    // An empty group's header names the place and nothing more — there
    // is no workspace to switch to.
    return (
      <div
        role={empty ? undefined : 'button'}
        aria-label={empty ? undefined : ariaLabel}
        className={empty ? undefined : 'oh-env-row'}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          margin: '2px 0 0',
          borderRadius: 4,
          cursor: empty ? 'default' : 'pointer',
        }}
        onClick={empty ? undefined : () => handleSwitchOrg(orgId)}
      >
        {descriptor && (
          <OrgIcon descriptor={descriptor} size={12} style={{ color: token.colorTextTertiary }} />
        )}
        <Text
          style={{
            flex: 1,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 0.3,
            textTransform: 'uppercase',
            color: token.colorTextTertiary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </Text>
        {landingWs && (
          <Tooltip title={landsOnWhy} placement="top" mouseEnterDelay={0.4} open={hintOpen}>
            <Text
              style={{
                fontSize: 10,
                color: token.colorTextTertiary,
                maxWidth: 120,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {t('shared.workspaceDropdown.orgSwitch.landsOnInline', { name: landingWs.name })}
            </Text>
          </Tooltip>
        )}
        {state && (
          <Text
            style={{
              fontSize: 10,
              color: token.colorWarningText,
              maxWidth: 190,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {state}
          </Text>
        )}
      </div>
    );
  };

  return (
    <div
      style={{
        background: token.colorBgElevated,
        borderRadius: token.borderRadiusLG,
        boxShadow: token.boxShadowSecondary,
        padding: '6px 4px',
        minWidth: 320,
        maxWidth: 460,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{ padding: '0 4px 6px', display: 'flex', alignItems: 'center', gap: 4 }}>
        <Input
          ref={searchRef}
          size="small"
          placeholder={t('shared.workspaceDropdown.searchPlaceholder')}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          allowClear
          style={{ fontSize: 12, flex: 1 }}
          autoFocus
        />
        {searchRowExtra}
      </div>

      <Divider style={{ margin: '4px 0' }} />

      {filtered.length === 0 && (
        <div style={{ padding: '8px 8px 10px', textAlign: 'center' }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {searchText.trim() ? t('shared.workspaceDropdown.noMatch') : t('shared.workspaceDropdown.empty')}
          </Text>
        </div>
      )}

      {/* A host with a short window says how much room the rows have (`--oh-workspace-list-room`). */}
      <div
        data-testid="workspace-dropdown-rows"
        style={{ maxHeight: groups ? 'min(220px, var(--oh-workspace-list-room, 220px))' : 108, overflowY: 'auto' }}
      >
        {groups
          ? groups.map((group) => (
              <div key={group.orgId}>
                {renderOrgHeader(group.orgId, group.descriptor, group.items.length === 0)}
                {group.items.length === 0 && group.descriptor !== null
                  ? renderNoAccessRow(group.orgId, group.descriptor)
                  : group.items.map((w) => renderRow(w, true))}
              </div>
            ))
          : filtered.map((w) => renderRow(w, false))}
      </div>

      {orgGrouping && orgGrouping.catalogue.length > 1 && activeWorkspace && (
        <>
          <Divider style={{ margin: '4px 0' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '2px 8px' }}>
            <Text type="secondary" style={{ fontSize: 11, flexShrink: 0 }}>
              {t('shared.workspaceDropdown.activeFooterLabel')}
            </Text>
            <Text style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeWorkspace.name}
            </Text>
            <WorkspaceOrgBadge descriptor={orgGrouping.describe(activeWorkspace.orgId)} compact suppressTooltip={!open} />
          </div>
        </>
      )}

      {onOpenBackendSettings && (
        <>
          <Divider style={{ margin: '4px 0' }} />
          {/* The one entry row into Backup and Sync — always shown (the
              CTA-scaffold law), whatever is connected; the Sync page
              carries the guidance the old reach ladder spelled out. */}
          <div
            role="menuitem"
            className="oh-env-row"
            style={{ ...baseRowStyle, color: token.colorTextSecondary }}
            onClick={() => {
              onOpenBackendSettings();
              handleClose();
            }}
          >
            <CloudSyncOutlined style={{ fontSize: 12 }} />
            <Text style={{ fontSize: 13 }}>{t('shared.workspaceDropdown.backupAndSync')}</Text>
          </div>
        </>
      )}

      <Divider style={{ margin: '4px 0' }} />

      {/* Compact action shortcuts — one row, segments split by vertical
          dividers (same treatment as the env selector's scope row).
          Deliberately the LAST row so the destructive-adjacent data
          actions sit at the popup's edge, away from the switch rows. */}
      <div style={{ display: 'flex', alignItems: 'stretch' }}>
        {footerSegment(<ExportOutlined style={{ fontSize: 12 }} />, t('shared.workspaceDropdown.export'), onExport)}
        <Divider orientation="vertical" style={{ height: 'auto', margin: '4px 0', alignSelf: 'stretch' }} />
        {footerSegment(
          <SettingOutlined style={{ fontSize: 12 }} />,
          t('shared.workspaceDropdown.manage'),
          onOpenManager,
        )}
        {onImport && (
          <>
            <Divider orientation="vertical" style={{ height: 'auto', margin: '4px 0', alignSelf: 'stretch' }} />
            {footerSegment(<ImportOutlined style={{ fontSize: 12 }} />, t('shared.workspaceDropdown.import'), onImport)}
          </>
        )}
      </div>
    </div>
  );
};
