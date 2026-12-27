/**
 * What a request's editor shows of the mock its address lands on (the
 * mocks plan, ruling 39): a chip after the address — the mock's dot and
 * name, the warning tone while a send would not be answered by it — and
 * the card a press opens: the mock's name with the way to its tab, its
 * address with a copy mark, the one thing in the way, and Start for a
 * mock that does not run.
 *
 * Start is offered, never pressed for the person: a send starts no
 * mock. A request to a stopped mock is sent as any other — something
 * else may answer on its port — and where nothing answers, the Response
 * pane says the mock is not running, with Start (`MockNotRunningNote`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Popover, Typography, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useRequestExecutionPlaces } from '../../execution-place/local-place';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';
import { mockDot } from '../sidebar/icons';
import { MockRunButton } from './MockRunControls';
import { mockReadRefusalSentence, mockRunFailureSentence } from './mock-run-words';
import type { RequestMockLanding } from './use-mock-landing';
import { useMockRun } from './use-mock-run';
import { useRunningMocks } from './use-running-mocks';

const { Text } = Typography;

/** Start, where it is the person's to press: the desktop app takes the mock. */
const MockLandingStart: React.FC<{ workspaceId: string | null; mockUid: string }> = ({ workspaceId, mockUid }) => {
  const { token } = theme.useToken();
  const t = useT();
  const places = useRequestExecutionPlaces(workspaceId);
  const place = useExecutionPlace({ kind: 'mock', preference: places.placeOf(mockUid) ?? 'auto' });
  const run = useMockRun(workspaceId, mockUid, place.target);
  if (place.state !== 'ready' || place.place === 'workspace-server') return null;
  return (
    <>
      <MockRunButton
        running={false}
        busy={run.busy}
        blocked={false}
        onStart={() => void run.start()}
        onStop={() => void run.stop()}
      />
      {run.failure !== null && (
        <div data-testid="mock-landing-failure" style={{ flexBasis: '100%', fontSize: 11, color: token.colorError }}>
          {mockRunFailureSentence(run.failure, t)}
        </div>
      )}
    </>
  );
};

interface MockLandingProps {
  landing: RequestMockLanding;
  workspaceId: string | null;
}

const MockLandingCard: React.FC<MockLandingProps & { onOpen: (() => void) | undefined }> = ({
  landing,
  workspaceId,
  onOpen,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const refused = useRunningMocks(workspaceId).refused;
  const { mock, address, standing } = landing;
  const line =
    standing === 'not-running'
      ? t('workbench.editors.mock.landing.notRunning')
      : standing === 'unreachable'
        ? t('workbench.editors.mock.landing.unreachable')
        : standing === 'unasked' && refused !== null
          ? mockReadRefusalSentence(refused, t)
          : null;
  return (
    <div
      data-testid="mock-landing-card"
      data-standing={standing}
      style={{ width: 300, display: 'flex', flexDirection: 'column', gap: 8 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        {mockDot(standing === 'running')}
        <Text strong ellipsis style={{ fontSize: 12, flex: 1, minWidth: 0 }}>
          {mock.name}
        </Text>
        {onOpen !== undefined && (
          <Button
            type="link"
            size="small"
            data-testid="mock-landing-open"
            onClick={onOpen}
            style={{ fontSize: 11, padding: 0, height: 'auto', whiteSpace: 'nowrap' }}
          >
            {t('workbench.editors.mock.landing.open')}
          </Button>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
        <Text copyable data-testid="mock-landing-address" style={{ fontSize: 12, fontFamily: token.fontFamilyCode }}>
          {address}
        </Text>
        {standing === 'not-running' && <MockLandingStart workspaceId={workspaceId} mockUid={mock.uid} />}
      </div>
      {line !== null && (
        <Text type="secondary" data-testid="mock-landing-line" style={{ fontSize: 11 }}>
          {line}
        </Text>
      )}
    </div>
  );
};

interface MockLandingChipProps extends MockLandingProps {
  /** Show the mock's tab; absent where this surface opens none. */
  onOpenMock?: (uid: string, name: string) => void;
}

const MockLandingChip: React.FC<MockLandingChipProps> = ({ landing, workspaceId, onOpenMock }) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { mock, standing } = landing;
  const words =
    standing === 'not-running'
      ? t('workbench.editors.mock.landing.chipNotRunning', { name: mock.name })
      : t('workbench.editors.mock.landing.chip', { name: mock.name });
  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
      content={
        <MockLandingCard
          landing={landing}
          workspaceId={workspaceId}
          onOpen={
            onOpenMock === undefined
              ? undefined
              : () => {
                  setOpen(false);
                  onOpenMock(mock.uid, mock.name);
                }
          }
        />
      }
    >
      <button
        type="button"
        className="oh-mock-landing-chip"
        data-testid="mock-landing-chip"
        data-standing={standing}
        aria-label={words}
      >
        {mockDot(standing === 'running')}
        {/* The whole words where the pane has room, the mock's name alone where it has less: the tone says the rest. */}
        <span className="oh-mock-landing-chip-words">{words}</span>
        <span className="oh-mock-landing-chip-name">{mock.name}</span>
      </button>
    </Popover>
  );
};

/**
 * What the Response pane says under a send nothing answered, where the
 * request lands on a mock that does not run: the one sentence, and
 * Start.
 */
export const MockNotRunningNote: React.FC<MockLandingProps> = ({ landing, workspaceId }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div
      data-testid="mock-not-running-note"
      style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}
    >
      <Text style={{ fontSize: 12, color: token.colorWarning }}>
        {t('workbench.editors.mock.landing.noAnswer', { name: landing.mock.name })}
      </Text>
      <MockLandingStart workspaceId={workspaceId} mockUid={landing.mock.uid} />
    </div>
  );
};

export default MockLandingChip;
