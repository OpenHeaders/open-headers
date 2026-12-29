/**
 * What a mock's header shows of its run (the mocks plan, rulings 30 and
 * 37): Start where the request bar has Send and Stop as its other face
 * — the request editors' own two buttons; before them the mock's
 * address as a pill — the header's one dot, the address and its copy
 * mark, quiet while the mock is stopped; in a narrow pane what tells it
 * from its place's other mocks alone, its port or its path; and the
 * mock's mark on its tab.
 */

import { CaretRightOutlined, ExportOutlined } from '@ant-design/icons';
import { mockAddressTail } from '@openheaders/core/mock';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, ConfigProvider, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { mockDot } from '../sidebar/icons';
import type { MockRun } from './use-mock-run';
import { useMockPlace, useRunningMock } from './use-running-mocks';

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
  running: boolean;
  /** Start a request at the address — the mark after the copy mark. Absent = no mark. */
  onOpenRequest?: () => void;
  /** The pill's own node, for what opens under it. */
  ref?: React.Ref<HTMLSpanElement>;
}

/**
 * The address a mock answers on, whole and as its port or path alone. Each form is one text with its own
 * copy mark: both copy the whole address. After them, the mark that opens the address in a new request.
 */
export const MockAddress: React.FC<MockAddressProps> = ({ address, running, onOpenRequest, ref }) => {
  const t = useT();
  const { token } = theme.useToken();
  const style = {
    fontSize: 12,
    fontFamily: token.fontFamilyCode,
    ...(running ? {} : { color: token.colorTextTertiary }),
  };
  return (
    <span ref={ref} className="oh-mock-address" data-testid="mock-editor-address">
      {mockDot(running)}
      <Typography.Text copyable className="oh-mock-address-whole" style={style}>
        {address}
      </Typography.Text>
      <Typography.Text copyable={{ text: address }} className="oh-mock-address-port" style={style}>
        {mockAddressTail(address)}
      </Typography.Text>
      {onOpenRequest !== undefined && (
        <Tooltip title={t('workbench.editors.mock.openRequest')}>
          <button
            type="button"
            className="oh-mock-address-open"
            data-testid="mock-open-request"
            aria-label={t('workbench.editors.mock.openRequest')}
            onClick={onOpenRequest}
          >
            <ExportOutlined />
          </button>
        </Tooltip>
      )}
    </span>
  );
};

/** A mock's mark on its tab: the dot, in the running tone while the mock runs in the shown workspace, at the place its Start goes to. */
export const MockTabDot: React.FC<{ mockUid: string }> = ({ mockUid }) => {
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const backendId = useMockPlace(workspaceId, mockUid).target?.backendId ?? null;
  return <>{mockDot(useRunningMock(workspaceId, backendId, mockUid) !== null)}</>;
};
