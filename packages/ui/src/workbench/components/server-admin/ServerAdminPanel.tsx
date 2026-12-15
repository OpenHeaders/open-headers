/**
 * Administration dock panel — the administration nav, in sections as
 * every other tool panel has them. The Workspace section lists the
 * pages that speak of the shown workspace; the Organization section
 * lists a server's domains. A click shows that page in the one
 * Administration tab. The panel itself holds no admin data: it is pure
 * navigation, so it renders instantly and the pages own their loading
 * states.
 *
 * A row is its icon and its name on one line, a tree row's own look —
 * what each domain covers lives in the title bar's `(i)`. The row whose
 * page is in front reads as selected, and the row that holds the
 * keyboard is the panel's cursor: the two colour as every tree's rows
 * do, the one vivid blue where they meet. Where the desktop app runs a
 * section's pages, the section's heading says so once, and each row's
 * page leads there.
 *
 * Where the host has a server-admin plane the window only exists for
 * admins (`availableToolWindows` filters it on the shared admin-status
 * store), so the body renders no second gate — an admin revoked
 * mid-session keeps the nav but every domain page answers with its
 * denied state.
 */

import { theme } from 'antd';
import { useMemo, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { DesktopAppBadge } from '@openheaders/ui/shared/desktop-teaser';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { useServerSpeaksFor } from '@openheaders/ui/shared/permissions/useServerSpeaksFor';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import type { AdministrationSection } from '../../types';
import { SectionHeader } from '../sidebar/SectionHeader';
import { rowPaddingLeft } from '../sidebar/tree-geometry';
import { type AdministrationNavGroup, type AdministrationNavRow, administrationNav } from './administration-nav';

interface ServerAdminPanelProps {
  /** Title-bar `(i)` popover copy. */
  info: InfoPopoverContent;
  /** The page the Administration tab shows in front, if it is in front. */
  activeSection: AdministrationSection | null;
  onClose: () => void;
  onOpenSection: (section: AdministrationSection) => void;
}

const ServerAdminNavRow: React.FC<{
  row: AdministrationNavRow;
  active: boolean;
  focused: boolean;
  onFocusSection: (section: AdministrationSection) => void;
  onOpenSection: (section: AdministrationSection) => void;
}> = ({ row, active, focused, onFocusSection, onOpenSection }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div
      className={`rules-sidebar-item${active ? ' selected' : ''}${focused ? ' focused' : ''}`}
      role="button"
      tabIndex={0}
      aria-current={active ? 'true' : undefined}
      style={{ color: token.colorText, paddingLeft: rowPaddingLeft(0) }}
      onFocus={() => onFocusSection(row.id)}
      onClick={() => onOpenSection(row.id)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onOpenSection(row.id);
      }}
      data-testid={`server-admin-panel-${row.id}`}
    >
      {/* The fold-mark slot every tree row keeps, empty on a leaf: the icon stands where a request's does. */}
      <span className="rules-sidebar-item-caret" />
      <span aria-hidden style={{ flex: 'none', display: 'inline-flex', color: token.colorTextSecondary }}>
        {row.icon}
      </span>
      <span className="rules-sidebar-item-label">{t(row.labelKey)}</span>
    </div>
  );
};

const ServerAdminNavSection: React.FC<{
  group: AdministrationNavGroup;
  activeSection: AdministrationSection | null;
  focusedSection: AdministrationSection | null;
  onFocusSection: (section: AdministrationSection) => void;
  onOpenSection: (section: AdministrationSection) => void;
}> = ({ group, activeSection, focusedSection, onFocusSection, onOpenSection }) => {
  const t = useT();
  const [expanded, setExpanded] = useState(true);
  return (
    <section data-testid={`server-admin-panel-group-${group.id}`}>
      <SectionHeader
        title={t(group.labelKey)}
        expanded={expanded}
        onToggle={() => setExpanded((open) => !open)}
        actions={group.rows.some((row) => row.gated) ? <DesktopAppBadge compact /> : undefined}
        testid={`server-admin-panel-group-heading-${group.id}`}
      />
      {expanded &&
        group.rows.map((row) => (
          <ServerAdminNavRow
            key={row.id}
            row={row}
            active={row.id === activeSection}
            focused={row.id === focusedSection}
            onFocusSection={onFocusSection}
            onOpenSection={onOpenSection}
          />
        ))}
    </section>
  );
};

const ServerAdminPanel: React.FC<ServerAdminPanelProps> = ({ info, activeSection, onClose, onOpenSection }) => {
  const t = useT();
  const wiring = useMemo(() => createPanelHeaderWiring({ onHide: onClose }), [onClose]);
  const title = t('workbench.toolWindows.serverAdmin');
  const serverSpeaksForWorkspace = useServerSpeaksFor(useWorkbenchEditingScopeWorkspaceId());
  // The row the keyboard last stood on. It shows only while the nav holds focus, as a tree's cursor does.
  const [focusedSection, setFocusedSection] = useState<AdministrationSection | null>(null);

  return (
    <div
      className="rules-right-panel rules-right-panel--server-admin"
      style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
      data-testid="server-admin-panel"
    >
      <PanelHeader title={title} info={info} wiring={wiring} />
      <nav aria-label={title} className="rules-sidebar-content" style={{ paddingBottom: 6 }}>
        {administrationNav(serverSpeaksForWorkspace).map((group) => (
          <ServerAdminNavSection
            key={group.id}
            group={group}
            activeSection={activeSection}
            focusedSection={focusedSection}
            onFocusSection={setFocusedSection}
            onOpenSection={onOpenSection}
          />
        ))}
      </nav>
    </div>
  );
};

export default ServerAdminPanel;
