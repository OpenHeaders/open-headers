/**
 * The frame of a Workspace page: the editors' header row — the page's
 * search where an editor's main field stands, its main action where an
 * editor's does — over the family's head (the trail, the title, how many
 * it lists, one sentence) and what the page holds, which takes the
 * height left. The title and the trail are the registry's.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { WorkspaceAdminSection } from '../../types';
import EditorHeader from '../shell/EditorHeader';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';
import { WORKSPACE_ADMIN_SECTION_MAP } from './workspace-sections';

const WorkspacePage: React.FC<{
  section: WorkspaceAdminSection;
  /** The header row's first part: the page's search, where it has one. */
  search?: React.ReactNode;
  /** The header row's main action. */
  actions?: React.ReactNode;
  count?: number;
  shown?: number;
  /** Said after the page's own sentence, where the reader's standing adds one. */
  alsoSays?: string;
  children: React.ReactNode;
}> = ({ section, search = null, actions, count, shown, alsoSays, children }) => {
  const t = useT();
  const { token } = theme.useToken();
  const def = WORKSPACE_ADMIN_SECTION_MAP.get(section);
  if (def === undefined) return null;
  const title = t(def.labelKey);
  const description = t(def.descriptionKey);
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid={`administration-page-${section}`}
    >
      <EditorHeader title={search} actions={actions} />
      <ListPage>
        <AdministrationPageHead
          trail={[t('workbench.serverAdmin.nav.workspaceGroup'), title]}
          title={title}
          count={count}
          shown={shown}
          description={alsoSays === undefined ? description : `${description} ${alsoSays}`}
        />
        {children}
      </ListPage>
    </div>
  );
};

export default WorkspacePage;
