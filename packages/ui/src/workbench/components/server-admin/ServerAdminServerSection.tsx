/**
 * The Server page — the server itself: the build it runs, the switch for
 * what joined devices run on it, the address its mocks answer under,
 * and the release notes of its build.
 *
 * It stands under the editors' own header row as the other Administration
 * pages do, so its head stands where theirs does; the row holds nothing
 * of the page's own. Under the head the build and the switch stand in a
 * column beside the notes, and over them in a pane too narrow for both
 * (the stylesheet's `.oh-admin-server`). The notes take the height left
 * and scroll inside their box: the page itself does not. Nothing here
 * waits for a Save: the switch is written at once.
 */

import { Spin, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import EditorHeader from '../shell/EditorHeader';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';
import BuildCard from './server/BuildCard';
import DeviceRequestsCard from './server/DeviceRequestsCard';
import MocksAddressCard from './server/MocksAddressCard';
import ReleaseNotes from './server/ReleaseNotes';
import { useDeviceRequests } from './server/use-device-requests';
import { useMocksAddress } from './server/use-mocks-address';
import { useServerBuild } from './server/use-server-build';

const ServerAdminServerSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const build = useServerBuild();
  const requests = useDeviceRequests();
  const mocks = useMocksAddress();

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-server"
    >
      <EditorHeader title={null} />
      <ListPage>
        <AdministrationPageHead
          trail={[t('workbench.serverAdmin.nav.organizationGroup'), t('workbench.serverAdmin.panel.server')]}
          title={t('workbench.serverAdmin.panel.server')}
          description={t('workbench.serverAdmin.server.description')}
        />
        {build === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : (
          <div className="oh-admin-server">
            <div className="oh-admin-server-parts">
              <div className="oh-admin-server-side">
                <BuildCard version={build.version} />
                {requests.allowed !== null && <DeviceRequestsCard requests={requests} />}
                {mocks !== null && <MocksAddressCard mocks={mocks} />}
              </div>
              <ReleaseNotes notes={build.notes} />
            </div>
          </div>
        )}
      </ListPage>
    </div>
  );
};

export default ServerAdminServerSection;
