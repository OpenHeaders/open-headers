/**
 * Workflows: Overview.
 *
 * The names on this page are the app's own, read from where the app
 * draws them: the view from the sidebar, a step's sections and the
 * workflow's from their `(i)` cards, the schedule's kinds from its
 * list. The kinds of step that work on a connection are said only where
 * the host offers them.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  Anchor,
  Callout,
  DocCard,
  DocLink,
  DocParagraph,
  DocTerms,
  SurfaceContext,
} from '@openheaders/ui/shared/docs/shared';
import type React from 'react';

type TermKeys = readonly { name: MessageKey; says: MessageKey }[];

/** What is set on a step, each with what its `(i)` says. */
const STEP_SECTIONS: TermKeys = [
  { name: 'workbench.editors.live.sections.dependsOn', says: 'workbench.editors.live.deps.byDefault' },
  { name: 'workbench.editors.live.sections.runCondition', says: 'workbench.editors.live.gate.description' },
  {
    name: 'workbench.editors.live.sections.successCriteria',
    says: 'workbench.editors.live.criteria.successDescription',
  },
  { name: 'workbench.editors.live.sections.poll', says: 'workbench.editors.live.sections.pollInfo' },
  { name: 'workbench.editors.live.sections.retryPolicy', says: 'workbench.editors.live.sections.retryDescription' },
  { name: 'workbench.editors.live.sections.timeout', says: 'workbench.editors.live.sections.timeoutDescription' },
  { name: 'workbench.editors.live.captures.title', says: 'workbench.editors.live.captures.description' },
];

/** Where a run is read, each with what the app says of it. */
const RUN_PLACES: TermKeys = [
  { name: 'workbench.editors.live.panel.lastRun', says: 'workbench.editors.live.overview.lastRunInfo' },
  {
    name: 'workbench.editors.live.overview.attentionTitle',
    says: 'workbench.editors.live.overview.attentionDescription',
  },
  {
    name: 'workbench.editors.live.overview.environmentsTitle',
    says: 'workbench.editors.live.overview.environmentsDescription',
  },
  { name: 'workbench.editors.live.panel.tabHistory', says: 'workbench.editors.live.history.description' },
  { name: 'workbench.toolWindows.workflowStatus', says: 'workbench.toolWindows.info.workflowStatus.summary' },
];

export const WorkflowsOverviewSection: React.FC = () => {
  const t = useT();
  const terms = (keys: TermKeys) => keys.map((each) => ({ name: t(each.name), says: t(each.says) }));
  return (
    <>
      <SurfaceContext surfaces={['workbench']} />
      <DocParagraph>{t('workbench.docs.body.workflows.intro')}</DocParagraph>

      <Anchor id="workflows-sidebar">
        <DocCard title={t('workbench.docs.body.workflows.sidebarTitle')}>
          <DocParagraph>
            {t('workbench.docs.body.workflows.sidebar1', {
              view: t('workbench.sidebar.view.workflows'),
              requests: t('workbench.sidebar.view.apiRequests'),
              createWorkflow: t('workbench.sidebar.menu.createWorkflow'),
            })}
          </DocParagraph>
          <DocParagraph>{t('workbench.docs.body.workflows.sidebar2')}</DocParagraph>
        </DocCard>
      </Anchor>

      <Anchor id="workflows-steps">
        <DocCard title={t('workbench.editors.live.overview.stepsTitle')}>
          <DocParagraph>{t('workbench.docs.body.workflows.steps1')}</DocParagraph>
          <DocTerms terms={terms(STEP_SECTIONS)} />
          <div style={{ marginTop: 8 }}>
            {hasCapability('workflowSessionAuthoring') && (
              <DocParagraph>
                {t('workbench.docs.body.workflows.stepsSession', {
                  listen: t('workbench.editors.live.run.action.listen'),
                  send: t('workbench.editors.live.run.action.send'),
                  wait: t('workbench.editors.live.graph.kindWait'),
                })}
              </DocParagraph>
            )}
            <DocParagraph>
              <DocLink to="variables-workflows">{t('workbench.docs.body.variables.workflowsHeading')}</DocLink>{' '}
              {t('workbench.docs.body.workflows.stepsReads')}
            </DocParagraph>
          </div>
        </DocCard>
      </Anchor>

      <Anchor id="workflows-runs">
        <DocCard title={t('workbench.editors.live.history.title')}>
          <DocParagraph>
            {t('workbench.docs.body.workflows.runs1', {
              run: t('workbench.editors.live.workflow.run'),
              interval: t('workbench.editors.live.refreshPolicy.interval'),
              manual: t('workbench.editors.live.refreshPolicy.manual'),
            })}
          </DocParagraph>
          <DocParagraph>{t('workbench.docs.body.workflows.runs2')}</DocParagraph>
          <DocParagraph>
            {t('workbench.docs.body.workflows.runs3', { status: t('workbench.toolWindows.workflowStatus') })}
          </DocParagraph>
          <DocTerms terms={terms(RUN_PLACES)} />
        </DocCard>
      </Anchor>

      <Callout kind="note">{t('workbench.docs.body.overview.more')}</Callout>
    </>
  );
};
