/**
 * Concepts: System Status. The subsystem sections follow the popover's
 * group order — Connection (Sync, Activity), Browser Interceptor
 * (Rules, Permissions, Debug mode), API Requests (Requests, Live),
 * Application (Secrets).
 */

import { Tag } from 'antd';
import React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  LivePillAggregationDiagram,
  LiveWorkflowFreshnessDiagram,
  PermissionsAuditFlowDiagram,
  PermissionsImpactDiagram,
  RequestExecutorOutcomesDiagram,
  RequestExecutorScopeDiagram,
  RulesCapacityDiagram,
  RulesPipelineDiagram,
  SyncLifecycleDiagram,
  SyncTopologyDiagram,
  SystemStatusPopoverDiagram,
  SystemStatusPopupSurfaceDiagram,
  SystemStatusWorkbenchSurfaceDiagram,
  SystemStatusWorstLevelDiagram,
  VaultDriftDetailDiagram,
  VaultHydrationDiagram,
} from '../../diagrams';
import { DiagramFrame, DocHeading, DocParagraph, StateRow, SurfaceContext } from '@openheaders/ui/shared/docs/shared';

/** The wire messages a state row lists, bold and dot-separated. */
const Messages: React.FC<{ items: string[] }> = ({ items }) => (
  <>
    {items.map((item, index) => (
      <React.Fragment key={item}>
        {index > 0 && ' · '}
        <strong>{item}</strong>
      </React.Fragment>
    ))}
  </>
);

const SubsystemHeading: React.FC<{ name: string; subtitle: string }> = ({ name, subtitle }) => (
  <DocHeading level={3}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Tag color="default" style={{ fontSize: 10, margin: 0 }}>
        {name}
      </Tag>
      <span>{subtitle}</span>
    </span>
  </DocHeading>
);

export const SystemStatusSection: React.FC = () => {
  const t = useT();
  return (
    <>
      <SurfaceContext surfaces={['popup', 'side-panel', 'workbench', 'devtools']} />
      <DocParagraph>
        <strong>{t('workbench.docs.body.systemStatus.term')}</strong> {t('workbench.docs.body.systemStatus.intro1')}{' '}
        <code>● System status</code> {t('workbench.docs.body.systemStatus.intro1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.workbenchCaption')}>
        <SystemStatusWorkbenchSurfaceDiagram />
      </DiagramFrame>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.popupCaption')}>
        <SystemStatusPopupSurfaceDiagram />
      </DiagramFrame>
      <DocParagraph>{t('workbench.docs.body.systemStatus.worstLevel1')}</DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.worstLevelCaption')}>
        <SystemStatusWorstLevelDiagram />
      </DiagramFrame>
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.popover1')}{' '}
        <strong>{t('workbench.docs.body.systemStatus.settingsExportPath')}</strong>
        {t('workbench.docs.body.systemStatus.popover1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.popoverCaption')}>
        <SystemStatusPopoverDiagram />
      </DiagramFrame>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.syncName')}
        subtitle={t('workbench.docs.body.systemStatus.syncSubtitle')}
      />
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.sync1Prefix')}
        <code>127.0.0.1:8137</code>
        {t('workbench.docs.body.systemStatus.sync1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.syncTopologyCaption')}>
        <SyncTopologyDiagram />
      </DiagramFrame>
      <DocParagraph>{t('workbench.docs.body.systemStatus.sync2')}</DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.syncLifecycleCaption')}>
        <SyncLifecycleDiagram />
      </DiagramFrame>
      <DocParagraph>{t('workbench.docs.body.systemStatus.sync3')}</DocParagraph>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        <Messages
          items={[
            t('workbench.docs.body.systemStatus.syncGreenSynced'),
            t('workbench.docs.body.systemStatus.syncGreenConnected'),
            t('workbench.docs.body.systemStatus.syncGreenDisabled'),
            t('workbench.docs.body.systemStatus.syncGreenRunningHere'),
          ]}
        />{' '}
        {t('workbench.docs.body.systemStatus.syncGreenExplain')}{' '}
        <Messages
          items={[
            t('workbench.docs.body.systemStatus.syncGreenIdle'),
            t('workbench.docs.body.systemStatus.syncGreenPeers'),
          ]}
        />{' '}
        {t('workbench.docs.body.systemStatus.syncGreenSuffix')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        <Messages
          items={[
            t('workbench.docs.body.systemStatus.syncYellowConnecting'),
            t('workbench.docs.body.systemStatus.syncYellowReconnecting'),
            t('workbench.docs.body.systemStatus.syncYellowHandshaking'),
            t('workbench.docs.body.systemStatus.syncYellowCatchingUp'),
            t('workbench.docs.body.systemStatus.syncYellowRejected'),
            t('workbench.docs.body.systemStatus.syncYellowOff'),
          ]}
        />{' '}
        {t('workbench.docs.body.systemStatus.syncYellowExplain')}{' '}
        <Messages
          items={[
            t('workbench.docs.body.systemStatus.syncYellowPipe'),
            t('workbench.docs.body.systemStatus.syncYellowGit'),
          ]}
        />{' '}
        {t('workbench.docs.body.systemStatus.syncYellowSuffix')}
      </StateRow>
      <StateRow color="error" label={t('workbench.docs.body.systemStatus.stateRedLabel')}>
        <Messages
          items={[
            t('workbench.docs.body.systemStatus.syncRedRejected'),
            t('workbench.docs.body.systemStatus.syncRedTimedOut'),
            t('workbench.docs.body.systemStatus.syncRedCatchUp'),
          ]}
        />{' '}
        {t('workbench.docs.body.systemStatus.syncRedExplain')}{' '}
        <strong>{t('workbench.docs.body.systemStatus.syncRedPipe')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.syncRedSuffix')}
      </StateRow>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.activityName')}
        subtitle={t('workbench.docs.body.systemStatus.activitySubtitle')}
      />
      <DocParagraph>{t('workbench.docs.body.systemStatus.activity1')}</DocParagraph>
      <DocParagraph>{t('workbench.docs.body.systemStatus.activity2')}</DocParagraph>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.activityGreenLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.activityGreenSuffix')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.activityYellowLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.activityYellowMiddle')}
      </StateRow>
      <StateRow color="error" label={t('workbench.docs.body.systemStatus.stateRedLabel')}>
        {t('workbench.docs.body.systemStatus.activityRed')}
      </StateRow>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.rulesName')}
        subtitle={t('workbench.docs.body.systemStatus.rulesSubtitle')}
      />
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.rules1Prefix')} <code>{'{{VAR}}'}</code>{' '}
        {t('workbench.docs.body.systemStatus.rules1Middle')}
        <code> declarativeNetRequest</code> {t('workbench.docs.body.systemStatus.rules1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.rulesPipelineCaption')}>
        <RulesPipelineDiagram />
      </DiagramFrame>
      <DocParagraph>{t('workbench.docs.body.systemStatus.rules2')}</DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.rulesCapacityCaption')}>
        <RulesCapacityDiagram />
      </DiagramFrame>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.rulesGreenActive')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.rulesGreenOr')}{' '}
        <strong>{t('workbench.docs.body.systemStatus.rulesGreenPaused')}</strong>
        {t('workbench.docs.body.systemStatus.rulesGreenSuffix')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        {t('workbench.docs.body.systemStatus.rulesYellowPrefix')} <code>{'{{VAR}}'}</code>{' '}
        {t('workbench.docs.body.systemStatus.rulesYellowRefs')}
        <em>{t('workbench.docs.body.systemStatus.rulesYellowMsgUnresolved')}</em>
        {t('workbench.docs.body.systemStatus.rulesYellowMiddle')}
        <em>{t('workbench.docs.body.systemStatus.rulesYellowMsgDropped')}</em>
        {t('workbench.docs.body.systemStatus.rulesYellowMiddle2')}
        <em>{t('workbench.docs.body.systemStatus.rulesYellowMsgCapacity')}</em>
        {t('workbench.docs.body.systemStatus.rulesYellowSuffix')}
      </StateRow>
      <StateRow color="error" label={t('workbench.docs.body.systemStatus.stateRedLabel')}>
        {t('workbench.docs.body.systemStatus.rulesRedPrefix')}
        <em>{t('workbench.docs.body.systemStatus.rulesRedMsg')}</em>
        {t('workbench.docs.body.systemStatus.rulesRedSuffix')}
      </StateRow>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.permissionsName')}
        subtitle={t('workbench.docs.body.systemStatus.permissionsSubtitle')}
      />
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.permissions1Prefix')} <code>chrome://extensions</code>{' '}
        {t('workbench.docs.body.systemStatus.permissions1Middle')}{' '}
        <em>{t('workbench.docs.body.systemStatus.permissionsLooks')}</em>{' '}
        {t('workbench.docs.body.systemStatus.permissions1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.permissionsImpactCaption')}>
        <PermissionsImpactDiagram />
      </DiagramFrame>
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.permissions2Prefix')}{' '}
        <code>chrome.permissions.contains({"{ origins: ['<all_urls>'] }"})</code>{' '}
        {t('workbench.docs.body.systemStatus.permissions2Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.permissionsAuditCaption')}>
        <PermissionsAuditFlowDiagram />
      </DiagramFrame>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.permissionsGreenLabel')}</strong> —{' '}
        <code>&lt;all_urls&gt;</code> {t('workbench.docs.body.systemStatus.permissionsGreenSuffix')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.permissionsYellowLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.permissionsYellowMiddle')} <code>chrome.permissions</code>
        {t('workbench.docs.body.systemStatus.permissionsYellowSuffix')}
      </StateRow>
      <StateRow color="error" label={t('workbench.docs.body.systemStatus.stateRedLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.permissionsRedLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.permissionsRedMiddle')} <code>chrome://extensions</code>
        {t('workbench.docs.body.systemStatus.permissionsRedSuffix')}
      </StateRow>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.debugModeName')}
        subtitle={t('workbench.docs.body.systemStatus.debugModeSubtitle')}
      />
      <DocParagraph>{t('workbench.docs.body.systemStatus.debugMode1')}</DocParagraph>
      <DocParagraph>{t('workbench.docs.body.systemStatus.debugMode2')}</DocParagraph>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.debugModeGreenOff')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.debugModeGreenOr')}{' '}
        <strong>{t('workbench.docs.body.systemStatus.debugModeGreenOn')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.debugModeGreenSuffix')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.debugModeYellowLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.debugModeYellowMiddle')}
      </StateRow>
      <StateRow color="error" label={t('workbench.docs.body.systemStatus.stateRedLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.debugModeRedLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.debugModeRedMiddle')}
      </StateRow>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.requestsName')}
        subtitle={t('workbench.docs.body.systemStatus.requestsSubtitle')}
      />
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.requests1Prefix')}{' '}
        <strong>{t('workbench.docs.body.systemStatus.requestsSend')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.requests1Middle')}{' '}
        <em>{t('workbench.docs.body.systemStatus.requestsAny')}</em>{' '}
        {t('workbench.docs.body.systemStatus.requests1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.requestsOutcomesCaption')}>
        <RequestExecutorOutcomesDiagram />
      </DiagramFrame>
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.requests2Prefix')} <code>silentStatus: true</code>
        {t('workbench.docs.body.systemStatus.requests2Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.requestsScopeCaption')}>
        <RequestExecutorScopeDiagram />
      </DiagramFrame>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        <strong>
          {t('workbench.docs.body.systemStatus.requestsGreenLabel')} <code>{'<status> <statusText>'}</code>
        </strong>{' '}
        {t('workbench.docs.body.systemStatus.requestsGreenMiddle')} <code>200 OK</code>, <code>404 Not Found</code>,{' '}
        <code>500 Server Error</code>
        {t('workbench.docs.body.systemStatus.requestsGreenSuffix')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        <strong>
          {t('workbench.docs.body.systemStatus.requestsYellowLabel')} <code>{'<message>'}</code>
        </strong>{' '}
        {t('workbench.docs.body.systemStatus.requestsYellowMiddle')} <code>NetworkError</code>, <code>Aborted</code>
        {t('workbench.docs.body.systemStatus.requestsYellowSuffix')}
      </StateRow>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.liveName')}
        subtitle={t('workbench.docs.body.systemStatus.liveSubtitle')}
      />
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.live1Prefix')} <code>2×</code>{' '}
        {t('workbench.docs.body.systemStatus.live1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.liveFreshnessCaption')}>
        <LiveWorkflowFreshnessDiagram />
      </DiagramFrame>
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.live2Prefix')}{' '}
        <strong>{t('workbench.docs.body.systemStatus.liveActiveWorkspace')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.live2Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.liveAggregationCaption')}>
        <LivePillAggregationDiagram />
      </DiagramFrame>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.liveGreenLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.liveGreenMiddle')}{' '}
        <strong>{t('workbench.docs.body.systemStatus.liveGreenNone')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.liveGreenSuffix')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.liveYellowLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.liveYellowMiddle')}
      </StateRow>
      <StateRow color="error" label={t('workbench.docs.body.systemStatus.stateRedLabel')}>
        <strong>{t('workbench.docs.body.systemStatus.liveRedLabel')}</strong>{' '}
        {t('workbench.docs.body.systemStatus.liveRedMiddle')}
      </StateRow>

      <SubsystemHeading
        name={t('workbench.docs.body.systemStatus.secretsName')}
        subtitle={t('workbench.docs.body.systemStatus.secretsSubtitle')}
      />
      <DocParagraph>
        {t('workbench.docs.body.systemStatus.secrets1Prefix')} <code>chrome.storage.local</code>
        {t('workbench.docs.body.systemStatus.secrets1Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.vaultHydrationCaption')}>
        <VaultHydrationDiagram />
      </DiagramFrame>
      <DocParagraph>{t('workbench.docs.body.systemStatus.secrets2')}</DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.systemStatus.vaultDriftCaption')}>
        <VaultDriftDetailDiagram />
      </DiagramFrame>
      <StateRow color="success" label={t('workbench.docs.body.systemStatus.stateGreenLabel')}>
        {t('workbench.docs.body.systemStatus.secretsGreen')}
      </StateRow>
      <StateRow color="warning" label={t('workbench.docs.body.systemStatus.stateYellowLabel')}>
        <strong>
          {t('workbench.docs.body.systemStatus.secretsYellowLabel')} <code>{'<storageKey>'}</code>
        </strong>{' '}
        {t('workbench.docs.body.systemStatus.secretsYellowMiddle')}
      </StateRow>
      <StateRow color="error" label={t('workbench.docs.body.systemStatus.stateRedLabel')}>
        {t('workbench.docs.body.systemStatus.secretsRed')}
      </StateRow>
    </>
  );
};
