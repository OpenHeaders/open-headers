/**
 * The tour's drawings of the two pillars and what rides with each, as
 * the app itself draws them: a rule switched on for a page in the
 * browser, the DevTools panel's rows, a request with its answer, a
 * workflow's chain. They are pictures — nothing in them is pressed.
 * Addresses, methods, codes and timings are the technical plane and
 * stay literal.
 */

import { BugOutlined, SisternodeOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { buildRuleIcon } from '@openheaders/ui/workbench/components/shared/rule-icon';
import { Switch } from 'antd';
import type React from 'react';

/** The page drawn where the person is on one rules cannot run on. */
const SAMPLE_SITE = 'app.openheaders.com';
const REQUEST_ADDRESS = 'api.openheaders.com/login';
const REQUEST_BODY = '{ "user": "{{user}}", "pass": "{{pass}}" }';
const RESPONSE_LINE = '200 OK · 124 ms';
const FIRST_ROW_TIME = '12 ms';
const SECOND_ROW_TIME = '3 ms';

/** The mark of the rule the tour draws, as a rule row carries it. */
export const TourRuleMark: React.FC = () =>
  buildRuleIcon({ ruleType: 'header', isActive: true, direction: 'request', compactArrow: true });

/** A page in the browser with a rule switched on for it. */
export const RuleExample: React.FC<{ site: string | null; withEffect?: boolean }> = ({ site, withEffect }) => {
  const t = useT();
  return (
    <div className="oh-tour-example" data-example="rule">
      <div className="oh-tour-address">
        <span className="oh-tour-address-globe" />
        <span className="oh-tour-address-host">{site ?? SAMPLE_SITE}</span>
        {site && <span className="oh-tour-address-note">{t('popup.tour.pageYouAreOn')}</span>}
      </div>
      <div className="oh-tour-rule">
        <TourRuleMark />
        <span className="oh-tour-rule-name">{t('popup.tour.ruleName')}</span>
        <Switch size="small" checked tabIndex={-1} aria-hidden className="oh-tour-still" />
      </div>
      {withEffect && <div className="oh-tour-said">{t('popup.tour.ruleEffect')}</div>}
    </div>
  );
};

/** The DevTools panel: the tab's requests, the rule's mark on the one it changed. */
export const PanelExample: React.FC = () => {
  const t = useT();
  return (
    <div className="oh-tour-example" data-example="panel">
      <div className="oh-tour-rides">
        <span className="oh-home-tile oh-home-tile-small">
          <BugOutlined />
        </span>
        <span className="oh-tour-rides-name">{t('shared.awareness.kind.devpanel')}</span>
        <span className="oh-tour-rides-fact">
          <span className="oh-tour-live" />
          {t('popup.tour.panelLive')}
        </span>
      </div>
      <div className="oh-tour-rows">
        <div className="oh-tour-row">
          <span className="oh-tour-ok">200</span>
          <span className="oh-tour-method">GET</span>
          <span className="oh-tour-row-url">/api/me</span>
          <TourRuleMark />
          <span className="oh-tour-row-time">{FIRST_ROW_TIME}</span>
        </div>
        <div className="oh-tour-row">
          <span className="oh-tour-ok">304</span>
          <span className="oh-tour-method">GET</span>
          <span className="oh-tour-row-url">cdn.openheaders.com/app.css</span>
          <span className="oh-tour-row-time">{SECOND_ROW_TIME}</span>
        </div>
      </div>
    </div>
  );
};

/** A request sent by hand, and its answer. */
export const RequestExample: React.FC<{ withBody?: boolean }> = ({ withBody }) => {
  const t = useT();
  return (
    <div className="oh-tour-example" data-example="request">
      <div className="oh-tour-request">
        <span className="oh-tour-method">POST</span>
        <span className="oh-tour-request-url">{REQUEST_ADDRESS}</span>
        <span className="oh-tour-send">{t('workbench.editors.request.send.label')}</span>
      </div>
      {withBody && <div className="oh-tour-line">{REQUEST_BODY}</div>}
      <div className="oh-tour-line oh-tour-ok">{RESPONSE_LINE}</div>
    </div>
  );
};

/** The steps of the workflow the tour draws, in order. */
export function useTourWorkflowSteps(): string[] {
  const t = useT();
  return [t('popup.tour.stepLogin'), t('popup.tour.stepProfile'), t('popup.tour.stepOrders')];
}

/** Workflows: the request chained with others, run on a schedule. */
export const WorkflowExample: React.FC = () => {
  const t = useT();
  const steps = useTourWorkflowSteps();
  return (
    <div className="oh-tour-example" data-example="workflow">
      <div className="oh-tour-rides">
        <span className="oh-home-tile oh-home-tile-small">
          <SisternodeOutlined />
        </span>
        <span className="oh-tour-rides-name">{t('workbench.toolWindows.workflows')}</span>
        <span className="oh-tour-rides-fact">{t('popup.tour.everyHour')}</span>
      </div>
      <div className="oh-tour-chain">
        {steps.map((name, index) => (
          <span key={name} className="oh-tour-chain-step">
            {index > 0 && <span className="oh-tour-chain-arrow">→</span>}
            <span className="oh-tour-node">
              <span className="oh-tour-node-number">{index + 1}</span>
              {name}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
};
