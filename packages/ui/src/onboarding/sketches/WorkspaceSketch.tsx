import { SisternodeOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ApiRequestsIcon, RequestRulesIcon } from '@openheaders/ui/shared/icons';
import type React from 'react';
import { Json, Method } from './parts';
import { AnswerLine, LOGIN_BODY, RequestLine } from './RequestSketch';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');

/** The workspace's window: its bar, its rail, a tool window's tree, a request open, the Docs cards. */
const WorkspaceSketch: React.FC = () => {
  const t = useT();
  const areas: ReadonlyArray<{ mark: React.ReactNode; name: string }> = [
    { mark: <RequestRulesIcon />, name: t('workbench.toolWindows.httpRules') },
    { mark: <ApiRequestsIcon />, name: t('workbench.toolWindows.apiRequests') },
    { mark: <SisternodeOutlined />, name: t('workbench.toolWindows.workflows') },
  ];
  return (
    <div className="onb-sk" data-sketch="workspace">
      <div className="onb-ws-top">
        <img src={logoUrl} alt="" />
        <span className="onb-ws-name">Open Headers</span>
        <span className="onb-ws-search">
          <span>{t('workbench.shell.topbar.search')}</span>
          <span>⌘K</span>
        </span>
      </div>
      <div className="onb-ws-body">
        <div className="onb-ws-rail">
          <RequestRulesIcon />
          <span className="is-on">
            <ApiRequestsIcon />
          </span>
          <SisternodeOutlined />
        </div>
        <div className="onb-ws-side">
          <b>{t('workbench.toolWindows.apiRequests')}</b>
          <span className="onb-ws-section">{t('workbench.sidebar.section.requests')}</span>
          <div className="onb-ws-item">{t('onboarding.sample.collection')}</div>
          <div className="onb-ws-item is-in is-sel">
            <Method name="POST" />
            {t('onboarding.sample.login')}
          </div>
          <div className="onb-ws-item is-in">
            <Method name="GET" />
            {t('onboarding.sample.profile')}
          </div>
          <div className="onb-ws-item is-in">
            <Method name="GET" />
            {t('onboarding.sample.orders')}
          </div>
        </div>
        <div className="onb-ws-main">
          <RequestLine />
          <Json lines={LOGIN_BODY} />
          <AnswerLine />
          <Json lines={['{', '  "token": "oh_live_4f1c9a27d0",']} />
        </div>
        <div className="onb-ws-docs">
          <b>{t('shared.docs.title')}</b>
          {areas.map((area) => (
            <div key={area.name} className="onb-ws-card">
              <span className="onb-ws-card-tile">{area.mark}</span>
              {area.name}
            </div>
          ))}
          <div className="onb-ws-card">
            <span className="onb-ws-card-tile onb-mono">{'{x}'}</span>
            {t('workbench.sidebar.view.variables')}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkspaceSketch;
