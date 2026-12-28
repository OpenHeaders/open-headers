/**
 * The address a mock answers at, whole, in the type an address is typed
 * in, with the mark that copies it. Whoever holds it may call the mock,
 * so the server says it only to a reader who may read the mock's
 * workspace: to anyone else the cell says who it is shown to.
 */

import { CopyOutlined } from '@ant-design/icons';
import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCopy } from '../devices/use-copy';
import { lineIdOf, type MockLine } from './mock-line';

const ONE_LINE: React.CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const MockAddressCell: React.FC<{ line: MockLine }> = ({ line }) => {
  const t = useT();
  const { token } = theme.useToken();
  const copy = useCopy();
  const { address } = line.mock;
  if (address === undefined) {
    return (
      <span
        style={{ ...ONE_LINE, color: token.colorTextTertiary }}
        data-testid={`server-admin-mock-address-withheld-${lineIdOf(line)}`}
      >
        {t('workbench.serverAdmin.mocks.addressWithheld', { workspace: line.workspace.name })}
      </span>
    );
  }
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }}>
      <span
        title={address}
        style={{ ...ONE_LINE, fontFamily: token.fontFamilyCode, fontSize: 12, color: token.colorTextSecondary }}
        data-testid={`server-admin-mock-address-${lineIdOf(line)}`}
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
    </span>
  );
};

export default MockAddressCell;
