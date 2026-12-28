/**
 * The switch for what joined devices run on this server — their
 * requests, and their mocks' Start, Update and Stop: its name led by the
 * API Requests mark, what it does said under it, and a still of what a
 * joined device shows for the switch as it stands (`RequestPlacePicture`).
 * A press is written to the server at once, and the page says how the
 * write went.
 */

import { App as AntApp, Switch } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ApiRequestsIcon } from '../../../../shared/icons';
import NamedLine from '../NamedLine';
import OpenCard from '../OpenCard';
import RequestPlacePicture from './RequestPlacePicture';
import type { DeviceRequests } from './use-device-requests';

const DeviceRequestsCard: React.FC<{ requests: DeviceRequests }> = ({ requests }) => {
  const t = useT();
  const { message } = AntApp.useApp();

  const press = async (next: boolean): Promise<void> => {
    const written = await requests.allow(next);
    if (written.ok) {
      message.success(
        next ? t('workbench.serverAdmin.requests.enabledDone') : t('workbench.serverAdmin.requests.disabledDone'),
      );
    } else {
      message.error(t('workbench.serverAdmin.requests.updateFailed', { message: written.error }));
    }
  };

  return (
    <div data-testid="server-admin-requests">
      <OpenCard title={t('workbench.serverAdmin.requests.sectionTitle')}>
        <NamedLine
          name={t('workbench.serverAdmin.requests.allowLabel')}
          says={t('workbench.serverAdmin.requests.allowDescription')}
          mark={<ApiRequestsIcon style={{ fontSize: 14 }} />}
        >
          <Switch
            size="small"
            style={{ marginTop: 3 }}
            checked={requests.allowed === true}
            disabled={requests.writing}
            loading={requests.writing}
            onChange={(next) => void press(next)}
            aria-label={t('workbench.serverAdmin.requests.allowLabel')}
            data-testid="server-admin-requests-switch"
          />
        </NamedLine>
        <RequestPlacePicture allowed={requests.allowed === true} />
      </OpenCard>
    </div>
  );
};

export default DeviceRequestsCard;
