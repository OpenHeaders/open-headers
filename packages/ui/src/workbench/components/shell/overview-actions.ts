/**
 * What a container's Overview opens — its rows for everyone, and its Add
 * where the person may make the thing there. The Add is the container
 * row's own "+" in the sidebar, so it follows the same offer: where that
 * create is not offered the Overview is handed no create at all, and
 * draws no button. A request container's "Create Workflow…" is its row's
 * menu entry of the same name, by the same rule, and so is the Add folder
 * a container that holds nothing offers.
 */

import type { UseTabOpenersApi } from '../../hooks/useTabOpeners';
import type { CreateOffers } from '../../offers/create-offers';
import type { RequestContainerOverviewActions } from '../request-container/RequestContainerEditor';
import type { RuleContainerOverviewActions } from '../rule-container/RuleContainerEditor';

export type RuleOverviewOpeners = Pick<UseTabOpenersApi, 'openEditTab' | 'openCreateTab' | 'openFolderOverview'>;

export type RequestOverviewOpeners = Pick<
  UseTabOpenersApi,
  | 'openRequestEditTab'
  | 'openGrpcRequestEditTab'
  | 'openWebSocketRequestEditTab'
  | 'openMqttRequestEditTab'
  | 'openGraphqlRequestEditTab'
  | 'openCreateRequestTab'
  | 'openCreateGrpcRequestTab'
  | 'openCreateWebSocketRequestTab'
  | 'openCreateMqttRequestTab'
  | 'openCreateGraphqlRequestTab'
  | 'openRequestFolderOverview'
  | 'openCreateLiveWorkflow'
>;

export function ruleOverviewActions(openers: RuleOverviewOpeners, offers: CreateOffers): RuleContainerOverviewActions {
  return {
    onSelectRule: openers.openEditTab,
    onOpenFolderOverview: openers.openFolderOverview,
    ...(offers.rule ? { onCreateRule: openers.openCreateTab } : {}),
    ...(offers.ruleFolder ? { mayAddFolder: true } : {}),
  };
}

export function requestOverviewActions(
  openers: RequestOverviewOpeners,
  offers: CreateOffers,
): RequestContainerOverviewActions {
  return {
    onSelectRequest: openers.openRequestEditTab,
    onSelectGrpcRequest: openers.openGrpcRequestEditTab,
    onSelectWebSocketRequest: openers.openWebSocketRequestEditTab,
    onSelectMqttRequest: openers.openMqttRequestEditTab,
    onSelectGraphqlRequest: openers.openGraphqlRequestEditTab,
    onOpenFolderOverview: openers.openRequestFolderOverview,
    ...(offers.request
      ? {
          onCreateRequest: openers.openCreateRequestTab,
          onCreateGrpcRequest: openers.openCreateGrpcRequestTab,
          onCreateWebSocketRequest: openers.openCreateWebSocketRequestTab,
          onCreateMqttRequest: openers.openCreateMqttRequestTab,
          onCreateGraphqlRequest: openers.openCreateGraphqlRequestTab,
        }
      : {}),
    ...(offers.workflow ? { onCreateWorkflow: openers.openCreateLiveWorkflow } : {}),
    ...(offers.requestFolder ? { mayAddFolder: true } : {}),
  };
}
