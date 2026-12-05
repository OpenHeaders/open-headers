/**
 * Band 3 of the Sync page (the Backup and Sync UX plan §5.2, Q4): where
 * newly-created workspaces go — the Org they bind to by default. Owned
 * here alone; Manage workspaces dropped its copy. The row lists the
 * places a new workspace can be made in (`useNewWorkspacePlaces`) and
 * shows that reader's default — the person's preference where that
 * place takes one, else the first that does; with one place to choose
 * from there is nothing to choose, so the row does not render.
 */

import { Select, Space } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useOrgBindingPrefs } from '../../../shared/hooks/useOrgBindingPrefs';
import { OrgIcon } from '../../../shared/workspace-org/OrgIcon';
import { useNewWorkspacePlaces } from '../../../shared/workspace-org/use-new-workspace-places';
import { useOrgPlace } from '../../../shared/workspace-org/use-org-place';
import FieldRow from '../fields/FieldRow';
import { PaneSection } from './pane-chrome';

export const BackendPlacementRow: React.FC = () => {
  const t = useT();
  const placeOf = useOrgPlace();
  const { places, defaultOrgId, isReady } = useNewWorkspacePlaces();
  const { setDefaultNewWorkspaceOrgId } = useOrgBindingPrefs();
  if (!isReady || places.length <= 1) return null;

  return (
    <PaneSection title={t('workbench.settings.backendPane.placement.section')}>
      <FieldRow
        settingKey="backend.newWorkspacePlace"
        label={t('workbench.settings.backendPane.placement.label')}
        description={t('workbench.settings.backendPane.placement.description')}
        resettable={false}
      >
        <Select
          size="small"
          value={defaultOrgId ?? undefined}
          onChange={(orgId) => void setDefaultNewWorkspaceOrgId(orgId)}
          style={{ minWidth: 220 }}
          // The selected option renders bolder than the trigger, so a
          // popup matched to the trigger's width clips the longest place.
          popupMatchSelectWidth={false}
          options={places.map((descriptor) => ({
            value: descriptor.id,
            label: (
              <Space size={6}>
                <OrgIcon descriptor={descriptor} size={13} />
                {placeOf(descriptor)}
              </Space>
            ),
          }))}
        />
      </FieldRow>
    </PaneSection>
  );
};
