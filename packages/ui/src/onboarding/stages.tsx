/**
 * What each card holds between its heading and its buttons: a mark, a
 * heading, a sentence and the sketches that show the thing.
 */

import { AppstoreOutlined, BugOutlined, SisternodeOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ApiRequestsIcon, RequestRulesIcon } from '@openheaders/ui/shared/icons';
import type React from 'react';
import type { OnboardingStepId } from './flow';
import BrowserPinSketch from './sketches/BrowserPinSketch';
import { InspectAction, InspectPanel, InspectRow, InspectWindow } from './sketches/InspectSketch';
import MqttSketch from './sketches/MqttSketch';
import NetworkSketch from './sketches/NetworkSketch';
import type { NetworkLine } from './sketches/parts';
import RequestSketch from './sketches/RequestSketch';
import RuleSketch from './sketches/RuleSketch';
import SiteAccessSketch from './sketches/SiteAccessSketch';
import WorkflowSketch from './sketches/WorkflowSketch';
import WorkspaceSketch from './sketches/WorkspaceSketch';
import type { OnboardingToolbar } from './toolbar';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');

const REFUSED: readonly NetworkLine[] = [
  { name: 'me', status: 401, type: 'xhr', time: '4 ms' },
  { name: 'orders', status: 401, type: 'xhr', time: '2 ms' },
];
const REFUSED_STATUS = '401 Unauthorized';
const LET_IN: readonly NetworkLine[] = [
  { name: 'me', status: 200, type: 'xhr', time: '4 ms' },
  { name: 'orders', status: 200, type: 'xhr', time: '1 ms' },
];

export interface StageProps {
  /** Whether the toolbar holds the button; null where the browser cannot say. */
  pinned: boolean | null;
  /** The browser whose toolbar step 1 draws. */
  toolbar: OnboardingToolbar;
  /** Whether the extension is allowed on every website; null where the browser cannot say. */
  allowed: boolean | null;
  /** Whether "Inspect this tab" opens the panel in a window of its own. */
  inspectsInWindow: boolean;
}

/** The presses that pin the button in each browser, in the order its drawing numbers them. */
const PIN_STEPS: Record<OnboardingToolbar, readonly MessageKey[]> = {
  chrome: ['onboarding.pin.step1', 'onboarding.pin.step2'],
  edge: ['onboarding.pin.step1', 'onboarding.pin.step2'],
  firefox: ['onboarding.pin.step1', 'onboarding.pin.firefox.step2', 'onboarding.pin.firefox.step3'],
};

const Heading: React.FC<{ mark: React.ReactNode; title: string; text: string }> = ({ mark, title, text }) => (
  <>
    {mark}
    <h2 className="onb-serif">{title}</h2>
    <p className="onb-text">{text}</p>
  </>
);

const Tile: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="onb-mark is-tile">{children}</span>
);

const PinStage: React.FC<StageProps> = ({ pinned, toolbar }) => {
  const t = useT();
  return (
    <>
      <Heading
        mark={<img className="onb-mark is-logo" src={logoUrl} alt="" />}
        title={t('onboarding.pin.title')}
        text={t('onboarding.pin.text')}
      />
      <div className="onb-two">
        <div>
          <ol className="onb-pinsteps">
            {PIN_STEPS[toolbar].map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ol>
          {pinned !== null && (
            <div className={`onb-pinstate${pinned ? ' is-on' : ''}`} data-testid="onboarding-pin-state">
              <i />
              {t(pinned ? 'onboarding.pin.pinned' : 'onboarding.pin.notPinned')}
            </div>
          )}
        </div>
        <BrowserPinSketch pinned={pinned === true} toolbar={toolbar} />
      </div>
    </>
  );
};

const AllowStage: React.FC<StageProps> = ({ allowed }) => {
  const t = useT();
  return (
    <>
      <Heading
        mark={<img className="onb-mark is-logo" src={logoUrl} alt="" />}
        title={t('onboarding.allow.title')}
        text={t('onboarding.allow.text')}
      />
      <div className="onb-two">
        <div>
          <ol className="onb-pinsteps">
            <li>{t('onboarding.allow.step1')}</li>
            <li>{t('onboarding.allow.step2')}</li>
          </ol>
          {allowed !== null && (
            <div className={`onb-pinstate${allowed ? ' is-on' : ''}`} data-testid="onboarding-allow-state">
              <i />
              {t(allowed ? 'onboarding.allow.allowed' : 'onboarding.allow.notAllowed')}
            </div>
          )}
        </div>
        <SiteAccessSketch allowed={allowed === true} />
      </div>
    </>
  );
};

const RulesStage: React.FC = () => {
  const t = useT();
  return (
    <>
      <Heading
        mark={<RequestRulesIcon className="onb-mark" />}
        title={t('onboarding.rules.title')}
        text={t('onboarding.rules.text')}
      />
      <div className="onb-prog">
        <div className="onb-prog-l" style={{ '--onb-prog-dot': 'var(--onb-bad)' } as React.CSSProperties}>
          {t('onboarding.rules.before')}
          <span className="onb-fact is-bad">{REFUSED_STATUS}</span>
        </div>
        <NetworkSketch lines={REFUSED} site />
        <div className="onb-prog-l" style={{ '--onb-prog-dot': 'var(--onb-blue)' } as React.CSSProperties}>
          {t('onboarding.rules.turnOn')}
          <span className="onb-fact">{t('onboarding.rules.turnOnFact')}</span>
        </div>
        <RuleSketch value="oh_live_4f1c9a27d0" />
        <div className="onb-prog-l is-last" style={{ '--onb-prog-dot': 'var(--onb-ok)' } as React.CSSProperties}>
          {t('onboarding.rules.after')}
          <span className="onb-fact is-ok">{t('onboarding.rules.afterFact')}</span>
        </div>
        <NetworkSketch lines={LET_IN} site />
      </div>
    </>
  );
};

/**
 * Where the browser has no window for the panel, the card says where the
 * panel is and draws the popup's row whose button shows the way there.
 */
const InspectStage: React.FC<StageProps> = ({ inspectsInWindow }) => {
  const t = useT();
  return (
    <>
      <Heading
        mark={
          <Tile>
            <BugOutlined />
          </Tile>
        }
        title={t('onboarding.inspect.title')}
        text={t(inspectsInWindow ? 'onboarding.inspect.text' : 'onboarding.inspect.textInBrowser')}
      />
      <div className="onb-stack">
        <div className="onb-insp-top">
          {inspectsInWindow ? <InspectAction /> : <InspectRow />}
          <span>{t('onboarding.inspect.where')}</span>
        </div>
        {inspectsInWindow ? <InspectWindow /> : <InspectPanel />}
      </div>
    </>
  );
};

const RequestsStage: React.FC = () => {
  const t = useT();
  return (
    <>
      <Heading
        mark={<ApiRequestsIcon className="onb-mark" />}
        title={t('onboarding.requests.title')}
        text={t('onboarding.requests.text')}
      />
      <div className="onb-duo">
        <div>
          <span className="onb-label">{t('onboarding.requests.httpLabel')}</span>
          <RequestSketch />
        </div>
        <div>
          <span className="onb-label">{t('onboarding.requests.mqttLabel')}</span>
          <MqttSketch />
        </div>
      </div>
    </>
  );
};

const WorkflowsStage: React.FC = () => {
  const t = useT();
  return (
    <>
      <Heading
        mark={
          <Tile>
            <SisternodeOutlined />
          </Tile>
        }
        title={t('onboarding.workflows.title')}
        text={t('onboarding.workflows.text')}
      />
      <div className="onb-stack">
        <WorkflowSketch />
      </div>
    </>
  );
};

const WorkspaceStage: React.FC = () => {
  const t = useT();
  return (
    <>
      <Heading
        mark={<AppstoreOutlined className="onb-mark" />}
        title={t('onboarding.workspace.title')}
        text={t('onboarding.workspace.text')}
      />
      <div className="onb-stack">
        <WorkspaceSketch />
      </div>
    </>
  );
};

export const STAGES: Record<OnboardingStepId, React.FC<StageProps>> = {
  pin: PinStage,
  allow: AllowStage,
  rules: RulesStage,
  inspect: InspectStage,
  requests: RequestsStage,
  workflows: WorkflowsStage,
  workspace: WorkspaceStage,
};
