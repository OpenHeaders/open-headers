/**
 * RolesPane — the Roles and permissions page in Settings: the page
 * itself under the category's own title.
 */

import type React from 'react';
import type { CategoryPaneProps } from '../../types';
import { Pane, PaneHeader } from '../pane-chrome';
import RolesPage from './RolesPage';

const RolesPane: React.FC<CategoryPaneProps> = ({ category }) => (
  <Pane>
    <PaneHeader category={category} />
    <RolesPage />
  </Pane>
);

export default RolesPane;
