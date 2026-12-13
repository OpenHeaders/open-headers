import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import NetworkSketch from './NetworkSketch';
import { ActionButton, Method, type NetworkLine, Tick } from './parts';
import RuleSketch, { LIVE_TOKEN } from './RuleSketch';

const CAPTURE = 'token';
const NOW_PASSING: readonly NetworkLine[] = [
  { name: 'me', status: 200, type: 'xhr', time: '4 ms' },
  { name: 'profile', status: 200, type: 'xhr', time: '2 ms' },
];

interface StepNode {
  id: number;
  kind: 'HTTP' | 'MQTT';
  at: readonly [left: number, top: number];
  what: React.ReactNode;
  captures?: string;
  result: string;
}

const Down: React.FC = () => (
  <svg className="onb-down" viewBox="0 0 12 18" aria-hidden="true">
    <path d="M6 0v12" />
    <polygon points="2,11 10,11 6,17" />
  </svg>
);

/**
 * A workflow of HTTP and MQTT steps, after a run, as its graph lays a
 * branching workflow out: the first step over the two that follow it,
 * each line with its condition. Beside it, what the second step
 * captured, the rule that sends it and the requests that pass with it.
 */
const WorkflowSketch: React.FC = () => {
  const t = useT();
  const call = t('workbench.editors.live.run.action.call');
  const always = t('workbench.editors.live.graph.lineAlways');
  const nodes: readonly StepNode[] = [
    { id: 1, kind: 'HTTP', at: [106, 8], what: <><span className="onb-mid">POST</span> {t('onboarding.workflows.authorize')}</>, result: '200 · 4 ms' },
    { id: 3, kind: 'MQTT', at: [14, 96], what: t('onboarding.workflows.signInEvents'), result: t('workbench.editors.live.run.row.readyIn', { duration: '19 ms' }) },
    {
      id: 2,
      kind: 'HTTP',
      at: [198, 96],
      what: <><span className="onb-mid">POST</span> {t('onboarding.workflows.exchangeCode')}</>,
      captures: CAPTURE,
      result: `200 · 5 ms · ${t('workbench.editors.live.run.row.captures', { count: 1 })}`,
    },
  ];
  const exposed = t('workbench.editors.live.graph.exposedAs', { name: CAPTURE }).replace(LIVE_TOKEN, '').trim();

  return (
    <div className="onb-sk" data-sketch="workflow">
      <div className="onb-row onb-wf-top">
        <i className="onb-okdot" />
        <b>{t('onboarding.workflows.name')}</b>
        <span className="onb-mid">{t('workbench.editors.live.run.verdict.passed')}</span>
        <span className="onb-field">{t('workbench.editors.live.workflow.scheduleManual')}</span>
        <ActionButton>{t('workbench.editors.live.workflow.run')}</ActionButton>
      </div>
      <div className="onb-wfx">
        <svg className="onb-xlink" viewBox="0 0 34 108" aria-hidden="true">
          <circle cx="0" cy="97" r="1.8" />
          <path d="M0 97h9q6 0 6-6V15q0-6 6-6h5" />
          <polygon points="25,5 25,13 33,9" />
        </svg>
        <div className="onb-wf-graph">
          <div className="onb-dag">
            <svg viewBox="0 0 372 172" aria-hidden="true">
              <circle cx="186" cy="64" r="1.8" />
              <path d="M186 64v8q0 6-6 6H100q-6 0-6 6v7" />
              <polygon points="90,90 98,90 94,96" />
              <path d="M186 72q0 6 6 6h80q6 0 6 6v7" />
              <polygon points="274,90 282,90 278,96" />
              <text x="102" y="91">{always}</text>
              <text x="286" y="91">{t('workbench.editors.live.graph.lineIf', { condition: '200' })}</text>
            </svg>
            {nodes.map((node) => (
              <div
                key={node.id}
                className={`onb-wf-node${node.id === 1 ? ' is-first' : ''}`}
                style={{ left: node.at[0], top: node.at[1] }}
                data-step={node.id}
              >
                <div className="onb-wf-node-h">
                  <Method name={node.kind} />
                  <b>{`step${node.id}`}</b>
                  <em>{node.kind === 'MQTT' ? t('workbench.editors.live.run.action.listen') : call}</em>
                </div>
                <div className="onb-wf-node-b">
                  <Tick />
                  <div>
                    {node.what}
                    {node.captures && (
                      <>
                        <br />
                        <span className="onb-mid">{t('onboarding.workflows.captures')}</span>{' '}
                        <span className="onb-bolt">⚡</span>
                        <span className="onb-mono">{node.captures}</span>
                      </>
                    )}
                    <br />
                    <span className="onb-wf-result">{node.result}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="onb-wf-over">
          <div className="onb-cap">
            <span className="onb-bolt">⚡</span>
            <span className="onb-mono">{CAPTURE}</span>
            <span className="onb-mid">{exposed}</span>
            <span className="onb-mono onb-ref">{LIVE_TOKEN}</span>
          </div>
          <Down />
          <RuleSketch value={LIVE_TOKEN} compact />
          <Down />
          <NetworkSketch lines={NOW_PASSING} flat />
        </div>
      </div>
    </div>
  );
};

export default WorkflowSketch;
