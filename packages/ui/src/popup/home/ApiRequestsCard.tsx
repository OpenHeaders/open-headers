import { SisternodeOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { ApiRequestsIcon } from '@openheaders/ui/shared/icons';
import type React from 'react';
import { useCallback } from 'react';
import { usePopupOffers } from '../offers/PopupOffersContext';
import { usePopupKeyActions } from '../shortcuts/KeyboardNavContext';
import CompanionRow from './CompanionRow';
import CreateButton from './CreateButton';
import { countRequests } from './home-counts';
import PillarCard, { type PillarLayout } from './PillarCard';
import { useOpenIntent } from './useOpenIntent';

/** API Requests: what the workspace holds, and Workflows, which chain them. */
const ApiRequestsCard: React.FC<{ layout: PillarLayout }> = ({ layout }) => {
  const t = useT();
  const openIntent = useOpenIntent();
  const { collectionTrees, isReady: requestsReady } = useRequests();
  const { workflows, isReady: workflowsReady } = useLiveWorkflows();
  const { newRequest, newWorkflow } = usePopupOffers();

  const open = useCallback(() => openIntent({ kind: 'open-tool-window', window: 'api-requests' }), [openIntent]);
  usePopupKeyActions({ onOpenApiRequests: open });

  let fact: string | null = null;
  if (requestsReady) {
    const requests = countRequests(collectionTrees);
    fact =
      requests === 0
        ? t('workbench.overview.empty.noRequests')
        : t('popup.home.requestsFact', { requests, collections: collectionTrees.length });
  }
  let workflowsFact: string | null = null;
  if (workflowsReady) {
    workflowsFact =
      workflows.length === 0 ? t('popup.home.noWorkflows') : t('popup.home.workflowsFact', { count: workflows.length });
  }

  return (
    <PillarCard
      pillar="api-requests"
      layout={layout}
      mark={<ApiRequestsIcon />}
      name={t('workbench.toolWindows.apiRequests')}
      fact={fact}
      onOpen={open}
      create={
        newRequest && (
          <CreateButton
            label={t('workbench.sidebar.header.addRequest')}
            worded={layout === 'card'}
            onClick={() => openIntent({ kind: 'create-api-request' })}
          />
        )
      }
    >
      <CompanionRow
        companion="workflows"
        mark={<SisternodeOutlined />}
        name={t('workbench.toolWindows.workflows')}
        fact={workflowsFact}
        onOpen={() => openIntent({ kind: 'open-tool-window', window: 'workflows' })}
      >
        {newWorkflow && (
          <CreateButton
            label={t('workbench.sidebar.header.newWorkflow')}
            worded={false}
            onClick={() => openIntent({ kind: 'create-live-workflow' })}
          />
        )}
      </CompanionRow>
    </PillarCard>
  );
};

export default ApiRequestsCard;
