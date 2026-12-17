/**
 * Administration dock panel — the administration nav, in sections as
 * every other tool panel has them. The Workspace section lists the
 * pages that speak of the shown workspace; the Organization section
 * lists a server's domains. A click shows that page in the one
 * Administration tab. The panel is navigation, so it renders instantly
 * and the pages own their loading states; the one thing it says of what
 * a page holds is how many lines each Paired devices list has, once
 * that is known (`devices/ledger-counts`).
 *
 * Paired devices opens no page of its own: its row folds over its three
 * lists, each a page one level in, as a folder does in a tree.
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

import { CaretRightOutlined } from '@ant-design/icons';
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
import { rowGuideOffsets, rowPaddingLeft } from '../sidebar/tree-geometry';
import { type AdministrationNavGroup, type AdministrationNavRow, administrationNav } from './administration-nav';
import { useLedgerCounts } from './devices/ledger-counts';
import { isPairedDevicesSection } from './sections';

interface ServerAdminPanelProps {
  /** Title-bar `(i)` popover copy. */
  info: InfoPopoverContent;
  /** The page the Administration tab shows in front, if it is in front. */
  activeSection: AdministrationSection | null;
  onClose: () => void;
  onOpenSection: (section: AdministrationSection) => void;
}

/** What a row of the nav is told: the page in front, the row that holds the keyboard, and where a press goes. */
interface NavProps {
  activeSection: AdministrationSection | null;
  /** The test id of the row the keyboard last stood on. */
  focusedRow: string | null;
  onFocusRow: (testId: string) => void;
  onOpenSection: (section: AdministrationSection) => void;
}

/** One row's look and its press: its guides and caret slot, its icon, its name and, at the far end, its count. */
const NavRowView: React.FC<{
  row: AdministrationNavRow;
  testId: string;
  depth?: number;
  active?: boolean;
  focused: boolean;
  /** Whether a row that folds stands open; none for a row that opens a page. */
  expanded?: boolean;
  count?: number;
  onFocus: () => void;
  onPress: () => void;
}> = ({ row, testId, depth = 0, active = false, focused, expanded, count, onFocus, onPress }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div
      className={`rules-sidebar-item${active ? ' selected' : ''}${focused ? ' focused' : ''}`}
      role="button"
      tabIndex={0}
      aria-current={active ? 'true' : undefined}
      aria-expanded={expanded}
      style={{ color: token.colorText, paddingLeft: rowPaddingLeft(depth) }}
      onFocus={onFocus}
      onClick={onPress}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onPress();
      }}
      data-testid={testId}
    >
      {rowGuideOffsets(depth).map((left, level) => (
        <span key={left} className="rules-sidebar-item-guide" data-guide-level={level} style={{ left }} aria-hidden />
      ))}
      {/* The fold-mark slot every tree row keeps, empty on a leaf: the icon stands where a request's does. */}
      <span className="rules-sidebar-item-caret">
        {expanded !== undefined && (
          <CaretRightOutlined
            style={{
              color: token.colorTextTertiary,
              fontSize: 10,
              transition: 'transform 0.2s',
              transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
            }}
          />
        )}
      </span>
      <span aria-hidden style={{ flex: 'none', display: 'inline-flex', color: token.colorTextSecondary }}>
        {row.icon}
      </span>
      <span className="rules-sidebar-item-label">{t(row.labelKey)}</span>
      {count !== undefined && (
        <span style={{ flex: 'none', paddingRight: 6, color: token.colorTextTertiary }} data-testid={`${testId}-count`}>
          {count}
        </span>
      )}
    </div>
  );
};

const rowTestId = (section: AdministrationSection): string => `server-admin-panel-${section}`;

const ServerAdminNavRow: React.FC<{ row: AdministrationNavRow; depth?: number; count?: number } & NavProps> = ({
  row,
  depth,
  count,
  activeSection,
  focusedRow,
  onFocusRow,
  onOpenSection,
}) => {
  const testId = rowTestId(row.id);
  return (
    <NavRowView
      row={row}
      testId={testId}
      depth={depth}
      count={count}
      active={row.id === activeSection}
      focused={testId === focusedRow}
      onFocus={() => onFocusRow(testId)}
      onPress={() => onOpenSection(row.id)}
    />
  );
};

/** A row that folds over its pages, each one level in with how many lines it holds. */
const ServerAdminNavFold: React.FC<
  { row: AdministrationNavRow; pages: readonly AdministrationNavRow[] } & NavProps
> = ({ row, pages, ...nav }) => {
  const [expanded, setExpanded] = useState(true);
  const counts = useLedgerCounts(nav.activeSection);
  const testId = `${rowTestId(row.id)}-fold`;
  return (
    <>
      <NavRowView
        row={row}
        testId={testId}
        expanded={expanded}
        focused={testId === nav.focusedRow}
        onFocus={() => nav.onFocusRow(testId)}
        onPress={() => setExpanded((open) => !open)}
      />
      {expanded &&
        pages.map((page) => (
          <ServerAdminNavRow
            key={page.id}
            row={page}
            depth={1}
            count={counts !== null && isPairedDevicesSection(page.id) ? counts[page.id] : undefined}
            {...nav}
          />
        ))}
    </>
  );
};

const ServerAdminNavSection: React.FC<{ group: AdministrationNavGroup } & NavProps> = ({ group, ...nav }) => {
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
        group.rows.map((row) =>
          row.pages === undefined ? (
            <ServerAdminNavRow key={row.id} row={row} {...nav} />
          ) : (
            <ServerAdminNavFold key={row.id} row={row} pages={row.pages} {...nav} />
          ),
        )}
    </section>
  );
};

const ServerAdminPanel: React.FC<ServerAdminPanelProps> = ({ info, activeSection, onClose, onOpenSection }) => {
  const t = useT();
  const wiring = useMemo(() => createPanelHeaderWiring({ onHide: onClose }), [onClose]);
  const title = t('workbench.toolWindows.serverAdmin');
  const serverSpeaksForWorkspace = useServerSpeaksFor(useWorkbenchEditingScopeWorkspaceId());
  // The row the keyboard last stood on. It shows only while the nav holds focus, as a tree's cursor does.
  const [focusedRow, setFocusedRow] = useState<string | null>(null);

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
            focusedRow={focusedRow}
            onFocusRow={setFocusedRow}
            onOpenSection={onOpenSection}
          />
        ))}
      </nav>
    </div>
  );
};

export default ServerAdminPanel;
