/**
 * The Workspace group's pages — the ones that speak of the shown
 * workspace: who is in it and what each role may do. The registry is
 * the single source of truth for the set, the order, the icons and the
 * copy keys, as `sections.tsx` is for a server's domains.
 */

import { SafetyCertificateOutlined } from '@ant-design/icons';
import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import type { WorkspaceAdminSection } from '../../types';

export interface WorkspaceAdminSectionDef {
  readonly id: WorkspaceAdminSection;
  readonly labelKey: MessageKey;
  readonly hintKey: MessageKey;
  readonly icon: React.ReactNode;
}

export const WORKSPACE_ADMIN_SECTIONS: readonly WorkspaceAdminSectionDef[] = [
  {
    id: 'roles',
    labelKey: 'workbench.settings.category.backendRoles.label',
    hintKey: 'workbench.settings.category.backendRoles.description',
    icon: <SafetyCertificateOutlined />,
  },
];

export const WORKSPACE_ADMIN_SECTION_MAP: ReadonlyMap<WorkspaceAdminSection, WorkspaceAdminSectionDef> = new Map(
  WORKSPACE_ADMIN_SECTIONS.map((def) => [def.id, def]),
);
