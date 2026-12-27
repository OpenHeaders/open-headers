/**
 * What a mock's header shows of its run (the mocks plan, rulings 30 and
 * 37): Start where the request bar has Send and Stop as its other face
 * — the request editors' own two buttons; before them the mock's
 * address as a pill — the header's one dot, the address and its copy
 * mark, quiet while the mock is stopped, the port alone in a narrow
 * pane; and the mock's mark on its tab.
 */

import { CaretRightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, ConfigProvider, Typography, theme } from 'antd';
import type React from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { mockDot } from '../sidebar/icons';
import type { MockRun } from './use-mock-run';
import { useRunningMock } from './use-running-mocks';

interface MockRunButtonProps {
  running: boolean;
  busy: MockRun['busy'];
  /** No place runs the mock from here: Start is off under its hint. */
  blocked: boolean;
  onStart: () => void;
  onStop: () => void;
}

export const MockRunButton: React.FC<MockRunButtonProps> = ({ running, busy, blocked, onStart, onStop }) => {
  const t = useT();
  const { token } = theme.useToken();
  if (running) {
    return (
      <ConfigProvider theme={{ token: { colorError: token.colorErrorActive } }}>
        <Button
          type="primary"
          danger
          size="small"
          icon={<span aria-hidden="true" className="oh-wf-stop-square" style={{ display: 'inline-block' }} />}
          data-testid="mock-stop"
          disabled={busy === 'stopping'}
          onClick={onStop}
          style={{ fontSize: 11 }}
        >
          {t('workbench.editors.request.send.stop')}
        </Button>
      </ConfigProvider>
    );
  }
  return (
    <Button
      type="primary"
      size="small"
      icon={<CaretRightOutlined />}
      data-testid="mock-start"
      disabled={blocked}
      loading={busy === 'starting'}
      onClick={onStart}
      style={{ fontSize: 11 }}
    >
      {t('workbench.editors.mock.run.start')}
    </Button>
  );
};

interface MockAddressProps {
  address: string;
  port: number;
  running: boolean;
}

/** The address a mock answers on. Each form is one text with its own copy mark: both copy the whole address. */
export const MockAddress: React.FC<MockAddressProps> = ({ address, port, running }) => {
  const { token } = theme.useToken();
  const style = {
    fontSize: 12,
    fontFamily: token.fontFamilyCode,
    ...(running ? {} : { color: token.colorTextTertiary }),
  };
  return (
    <span className="oh-mock-address" data-testid="mock-editor-address">
      {mockDot(running)}
      <Typography.Text copyable className="oh-mock-address-whole" style={style}>
        {address}
      </Typography.Text>
      <Typography.Text copyable={{ text: address }} className="oh-mock-address-port" style={style}>
        {`:${port}`}
      </Typography.Text>
    </span>
  );
};

/** A mock's mark on its tab: the dot, in the running tone while the mock runs in the shown workspace. */
export const MockTabDot: React.FC<{ mockUid: string }> = ({ mockUid }) => {
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  return <>{mockDot(useRunningMock(workspaceId, mockUid) !== null)}</>;
};
