/**
 * The address this server's mocks answer under, read-only: the server's
 * config states it, and the card says where. A server with none takes
 * no mock, and the card names what to state; one that answers this
 * computer alone works its address out, and the card says so. Under the
 * words stands a still of what a joined device shows for the address as
 * it is (`MockPlacePicture`).
 */

import { CopyOutlined } from '@ant-design/icons';
import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCopy } from '../devices/use-copy';
import OpenCard from '../OpenCard';
import MockPlacePicture from './MockPlacePicture';
import type { MocksAddress } from './use-mocks-address';

/** The address's name in the server's config file, and as a variable of its environment. */
const SETTING = 'mocksAddress';
const VARIABLE = 'OH_DAEMON_MOCKS_ADDRESS';

const MocksAddressCard: React.FC<{ mocks: MocksAddress }> = ({ mocks }) => {
  const t = useT();
  const { token } = theme.useToken();
  const copy = useCopy();
  const { address, stated } = mocks;
  const says =
    address === null
      ? t('workbench.serverAdmin.mocksAddress.noneSays', { setting: SETTING, variable: VARIABLE })
      : stated
        ? t('workbench.serverAdmin.mocksAddress.statedSays', { setting: SETTING })
        : t('workbench.serverAdmin.mocksAddress.workedOutSays');

  return (
    <div
      data-testid="server-admin-mocks-address"
      data-state={address === null ? 'none' : stated ? 'stated' : 'worked-out'}
    >
      <OpenCard title={t('workbench.serverAdmin.mocksAddress.sectionTitle')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 24 }}>
          {address === null ? (
            <span style={{ color: token.colorTextTertiary }}>{t('workbench.serverAdmin.mocksAddress.none')}</span>
          ) : (
            <>
              <span
                style={{
                  minWidth: 0,
                  overflowWrap: 'anywhere',
                  fontFamily: token.fontFamilyCode,
                  fontSize: 12,
                  color: token.colorText,
                  userSelect: 'text',
                }}
                data-testid="server-admin-mocks-address-value"
              >
                {address}
              </span>
              <Button
                type="text"
                size="small"
                icon={<CopyOutlined />}
                aria-label={t('shared.action.copy')}
                onClick={() => copy(address)}
                style={{ flex: 'none', color: token.colorPrimary }}
              />
            </>
          )}
        </div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{says}</div>
        <MockPlacePicture hasAddress={address !== null} />
      </OpenCard>
    </div>
  );
};

export default MocksAddressCard;
