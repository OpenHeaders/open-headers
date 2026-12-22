/**
 * RolesSide — one side of the Roles and permissions pane, a workspace's
 * roles or a server's, drawn in the view the pane is read in. The three
 * views lay the same roles and the same acts out; which one draws is the
 * pane's choice alone.
 */

import type { Act } from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import type { RolesView } from '../../../settings/schema/roles';
import RolesByRoleCards from './RolesByRoleCards';
import RolesPermissionsTable from './RolesPermissionsTable';
import RolesSummaryTable from './RolesSummaryTable';
import type { RoleCard } from './roles-by-role';
import type { RolesPermissions } from './roles-permissions';
import type { RolesSummary } from './roles-summary';

/** A side's three views as data. */
export interface RolesSideViews<A extends Act> {
  readonly summary: RolesSummary<A>;
  readonly permissions: RolesPermissions<A>;
  readonly cards: readonly RoleCard[];
}

interface RolesSideProps<A extends Act> {
  /** Which side this is: it ends each view's test id. */
  side: 'workspace' | 'server';
  view: RolesView;
  views: RolesSideViews<A>;
  /** The ids of the roles the reader holds. */
  mine: ReadonlySet<string>;
  /** The one line of "Anyone with the link", on the side that has that column. */
  linkLine?: MessageKey;
}

function RolesSide<A extends Act>({ side, view, views, mine, linkLine }: RolesSideProps<A>): React.ReactElement {
  switch (view) {
    case 'summary':
      return (
        <RolesSummaryTable summary={views.summary} mine={mine} linkLine={linkLine} testId={`roles-summary-${side}`} />
      );
    case 'permissions':
      return (
        <RolesPermissionsTable
          permissions={views.permissions}
          mine={mine}
          linkLine={linkLine}
          testId={`roles-permissions-${side}`}
        />
      );
    case 'byRole':
      return <RolesByRoleCards cards={views.cards} mine={mine} linkLine={linkLine} testId={`roles-by-role-${side}`} />;
  }
}

export default RolesSide;
