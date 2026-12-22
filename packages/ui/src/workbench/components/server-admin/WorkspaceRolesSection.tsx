/**
 * Workspace › Roles and permissions: the roles page under the family's
 * head, its tables scrolling inside the page as a list does.
 */

import type React from 'react';
import RolesPage from '../../settings/components/roles/RolesPage';
import WorkspacePage from './WorkspacePage';

const WorkspaceRolesSection: React.FC = () => (
  <WorkspacePage section="roles">
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
      <RolesPage />
    </div>
  </WorkspacePage>
);

export default WorkspaceRolesSection;
