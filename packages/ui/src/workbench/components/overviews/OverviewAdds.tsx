/**
 * OverviewAdds — the Overview of a container that holds nothing yet: it
 * says so (`OverviewStart`) and offers what the person may put in it, in
 * the rows of the editor's landing (`ActionRow`) — the container's own
 * kind of thing, of a sort picked from its menu, and a folder.
 *
 * A row is drawn only where it is handed. A row's second line follows
 * the landing's own setting, so the two lists read alike.
 */

import { FolderOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Dropdown, type MenuProps } from 'antd';
import type React from 'react';
import { useSettingValue } from '../../settings/hooks';
import ActionRow from '../shell/ActionRow';
import { OverviewStart } from './overview-parts';

/** The container's own kind of thing: the row opens the sorts of it to pick from. */
export interface OverviewAddOfKind {
  icon: React.ReactNode;
  label: string;
  description: string;
  menuItems: MenuProps['items'];
}

/** A folder inside the container. */
export interface OverviewAddFolder {
  description: string;
  onAdd: () => void;
}

interface OverviewAddsProps {
  title: string;
  add?: OverviewAddOfKind;
  folder?: OverviewAddFolder;
}

export const OverviewAdds: React.FC<OverviewAddsProps> = ({ title, add, folder }) => {
  const t = useT();
  const showHints = useSettingValue('general.showEmptyStateHints');
  if (add === undefined && folder === undefined) return <OverviewStart title={title} />;
  return (
    <OverviewStart title={title}>
      {add === undefined ? null : (
        <Dropdown menu={{ items: add.menuItems }} trigger={['click']}>
          <ActionRow
            icon={add.icon}
            label={add.label}
            description={add.description}
            showDescription={showHints}
            hasMenu
            data-testid="oh-overview-add"
          />
        </Dropdown>
      )}
      {folder === undefined ? null : (
        <ActionRow
          icon={<FolderOutlined />}
          label={t('workbench.sidebar.placeholder.addFolder')}
          description={folder.description}
          showDescription={showHints}
          onClick={folder.onAdd}
          data-testid="oh-overview-add-folder"
        />
      )}
    </OverviewStart>
  );
};
