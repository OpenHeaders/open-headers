import { BugOutlined, GlobalOutlined, RightOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { Method, type NetworkLine, NetworkRow, STATUS_OK } from './parts';
import { SAMPLE_HOST } from './RuleSketch';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');

/** The sample page's title, as its own site wrote it. */
const SAMPLE_PAGE = 'Orders';

/** The panel's tab, as the browser's developer tools name it. */
const PANEL_TAB = 'Open Headers';

/** The developer tools' own tabs before the panel's, each a bar this wide. */
const DEVTOOLS_TABS: readonly number[] = [44, 36, 52, 40];

const REQUESTS: readonly NetworkLine[] = [
  { name: SAMPLE_HOST, status: 200, type: 'document', time: '3 ms', kind: 'doc' },
  { name: 'app.css', status: 200, type: 'stylesheet', time: '3 ms', kind: 'css' },
  { name: 'me', status: 200, type: 'xhr', time: '4 ms', selected: true },
  { name: 'favicon.ico', status: 204, type: 'image', time: '2 ms', kind: 'img' },
  { name: 'orders', status: 200, type: 'xhr', time: '1 ms' },
];

/** The popup's second action, as its home draws it. */
export const InspectAction: React.FC = () => {
  const t = useT();
  return (
    <div className="onb-sk onb-act" data-sketch="inspect-action">
      <span className="onb-act-tile">
        <BugOutlined />
      </span>
      <span className="onb-act-words">
        <b>{t('popup.home.inspect')}</b>
        <span>{t('popup.home.devtoolsFact')}</span>
      </span>
      <RightOutlined className="onb-chev" />
    </div>
  );
};

/**
 * The popup's row under Browser Interceptor, where the browser has no
 * window for the panel: its button shows the way to the panel.
 */
export const InspectRow: React.FC = () => {
  const t = useT();
  return (
    <div className="onb-sk onb-act is-row" data-sketch="inspect-row">
      <span className="onb-act-tile">
        <BugOutlined />
      </span>
      <span className="onb-act-words">
        <b>{t('shared.awareness.kind.devpanel')}</b>
        <span>{t('popup.home.devtoolsFact')}</span>
      </span>
      <span className="onb-act-btn">{t('popup.home.inspect')}</span>
    </div>
  );
};

/** The panel itself: the tab's requests, the one picked open beside them. */
const PanelBody: React.FC = () => {
  const t = useT();
  return (
    <div className="onb-win-body">
      <div className="onb-win-left">
        <div className="onb-head">{t('panel.toolWindows.network')}</div>
        <div className="onb-net-pad" />
        {REQUESTS.map((line) => (
          <NetworkRow key={line.name} line={line} />
        ))}
      </div>
      <div className="onb-win-right">
        <div className="onb-win-tab">
          <Method name="GET" />
          <span className="onb-grow">{SAMPLE_HOST}/api/me</span>
          <span style={{ color: 'var(--onb-ok)' }}>200</span>
        </div>
        <div className="onb-win-secs">
          <b>{t('panel.inspector.sections.headers')}</b>
          <span>{t('panel.inspector.sections.preview')}</span>
          <span>{t('panel.inspector.sections.response')}</span>
          <span>{t('panel.inspector.sections.timing')}</span>
        </div>
        <div className="onb-win-note">
          <i className="onb-dot" />
          <span>{t('onboarding.inspect.footprint')}</span>
          <span>{t('panel.toolWindows.matchedRules')} →</span>
        </div>
        <div className="onb-kv">
          <span>{t('panel.inspector.headers.general.requestUrl')}:</span>
          http://{SAMPLE_HOST}/api/me
        </div>
        <div className="onb-kv">
          <span>{t('panel.inspector.headers.general.requestMethod')}:</span>
          GET
        </div>
        <div className="onb-kv">
          <span>{t('panel.inspector.headers.general.statusCode')}:</span>
          <span>
            <i className="onb-okdot" />
            {STATUS_OK}
          </span>
        </div>
      </div>
    </div>
  );
};

/** The window Inspect opens: its line, then the panel. */
export const InspectWindow: React.FC = () => {
  const t = useT();
  return (
    <div className="onb-sk" data-sketch="inspect-window">
      <div className="onb-win-strip">
        <span className="onb-mid">{t('panel.heldWindow.follow')}</span>
        <i className="onb-toggle" />
        <span className="onb-vr" />
        <GlobalOutlined />
        <b>{SAMPLE_PAGE}</b>
        <span className="onb-dim">{SAMPLE_HOST}</span>
      </div>
      <PanelBody />
    </div>
  );
};

/** The panel as a tab of the browser's developer tools: their own tabs as bars, then ours, picked. */
export const InspectPanel: React.FC = () => (
  <div className="onb-sk" data-sketch="inspect-panel">
    <div className="onb-win-strip is-dev">
      {DEVTOOLS_TABS.map((width) => (
        <i key={width} style={{ width }} />
      ))}
      <span className="onb-dev-tab">
        <img src={logoUrl} alt="" />
        {PANEL_TAB}
      </span>
    </div>
    <PanelBody />
  </div>
);
