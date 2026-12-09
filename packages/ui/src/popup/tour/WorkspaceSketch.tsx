import { FundViewOutlined, SisternodeOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ApiRequestsIcon, BranchIcon, RequestRulesIcon, VariablesIcon } from '@openheaders/ui/shared/icons';
import type React from 'react';
import { TourRuleMark, useTourWorkflowSteps } from './TourExamples';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');

const Area: React.FC<{ mark: React.ReactNode; name: string; children: React.ReactNode }> = ({ mark, name, children }) => (
  <>
    <div className="oh-tour-area">
      <span className="oh-home-tile oh-home-tile-small">{mark}</span>
      {name}
    </div>
    {children}
  </>
);

/**
 * The tour's last drawing: the workspace in a tab of its own, holding
 * what the earlier steps showed — the rule, the request, the workflow —
 * and naming three more of its areas by their own names and marks.
 */
const WorkspaceSketch: React.FC<{ site: string | null }> = ({ site }) => {
  const t = useT();
  const steps = useTourWorkflowSteps();
  return (
    <div className="oh-tour-workspace">
      <div className="oh-tour-tabs">
        <span className="oh-tour-tabs-dots">
          <i />
          <i />
          <i />
        </span>
        {site && <span className="oh-tour-tab oh-tour-tab-other">{site}</span>}
        <span className="oh-tour-tab">
          <img src={logoUrl} alt="" />
          Open Headers
        </span>
      </div>
      <div className="oh-tour-areas">
        <Area mark={<RequestRulesIcon />} name={t('workbench.toolWindows.httpRules')}>
          <div className="oh-tour-item oh-tour-item-shown">
            <TourRuleMark />
            <span className="oh-tour-item-name">{t('popup.tour.ruleName')}</span>
          </div>
        </Area>
        <Area mark={<ApiRequestsIcon />} name={t('workbench.toolWindows.apiRequests')}>
          <div className="oh-tour-item oh-tour-item-shown">
            <span className="oh-tour-method">POST</span>
            <span className="oh-tour-item-name">{steps[0]}</span>
          </div>
        </Area>
        <Area mark={<SisternodeOutlined />} name={t('workbench.toolWindows.workflows')}>
          <div className="oh-tour-item">
            <span className="oh-tour-item-name">{steps.join(' → ')}</span>
          </div>
        </Area>
      </div>
      <div className="oh-tour-also">
        <span className="oh-tour-also-label">{t('popup.tour.alsoThere')}</span>
        <span className="oh-tour-also-area">
          <VariablesIcon />
          {t('workbench.toolWindows.variables')}
        </span>
        <span className="oh-tour-also-area">
          <BranchIcon />
          {t('workbench.toolWindows.git')}
        </span>
        <span className="oh-tour-also-area">
          <FundViewOutlined />
          {t('workbench.toolWindows.trafficMonitor')}
        </span>
      </div>
    </div>
  );
};

export default WorkspaceSketch;
