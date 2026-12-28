/**
 * What a running mock's tab says of the devices on the network (the
 * mocks plan — ruling 6), as one line under the header: the addresses
 * they call it at, each with its copy mark, or the one thing between
 * this device's word and what the place runs.
 *
 * The place's row says how the mock was started. Held against this
 * device's word it leaves four things to say: the mock answers them; the
 * word was turned since Start and applies at the next one; the computer
 * had no network address to answer at; or the place said nothing — a
 * desktop app that reads no such ask. A mock that answers this computer
 * alone, as asked, says nothing.
 */

import type { RunningMockWire } from '@openheaders/core/bridge';
import { otherDeviceAddresses } from '@openheaders/core/mock';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Typography, theme } from 'antd';
import type React from 'react';

export type OtherDevicesStanding = 'answers' | 'pending' | 'no-address' | 'unread';

/** What there is to say, or `null`: `asked` is this device's word, `addresses` what the network calls the mock at. */
export function otherDevicesStanding(
  running: Pick<RunningMockWire, 'otherDevices'>,
  asked: boolean,
  addresses: readonly string[],
): OtherDevicesStanding | null {
  if (running.otherDevices === undefined) return asked ? 'unread' : null;
  if (running.otherDevices !== asked) return 'pending';
  if (!asked) return null;
  return addresses.length > 0 ? 'answers' : 'no-address';
}

interface MockOtherDevicesLineProps {
  running: RunningMockWire;
  /** This device's word for the mock. */
  asked: boolean;
  onStartAgain: () => void;
}

const MockOtherDevicesLine: React.FC<MockOtherDevicesLineProps> = ({ running, asked, onStartAgain }) => {
  const t = useT();
  const { token } = theme.useToken();
  const addresses = otherDeviceAddresses(running);
  const standing = otherDevicesStanding(running, asked, addresses);
  if (standing === null) return null;
  if (standing === 'answers') {
    return (
      <div className="oh-mock-run-line" data-testid="mock-other-devices-line" data-standing={standing}>
        {t('workbench.editors.mock.run.otherDevices')}
        {addresses.map((address) => (
          <Typography.Text
            key={address}
            copyable
            className="oh-mock-run-address"
            style={{ fontFamily: token.fontFamilyCode }}
          >
            {address}
          </Typography.Text>
        ))}
      </div>
    );
  }
  return (
    <div className="oh-mock-run-line" data-testid="mock-other-devices-line" data-standing={standing}>
      {standing === 'unread'
        ? t('workbench.editors.mock.run.otherDevicesUnread')
        : standing === 'pending'
          ? t('workbench.editors.mock.run.otherDevicesPending')
          : t('workbench.editors.mock.run.otherDevicesNoAddress')}
      {standing !== 'unread' && (
        <Button type="link" size="small" data-testid="mock-start-again" onClick={onStartAgain}>
          {t('workbench.editors.mock.run.startAgain')}
        </Button>
      )}
    </div>
  );
};

export default MockOtherDevicesLine;
