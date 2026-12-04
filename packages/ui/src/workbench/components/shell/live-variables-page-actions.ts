/**
 * What the Live Variables page opens — a row's workflow and its binding
 * for everyone, and its New where the person may make a live variable.
 * Where that create is not offered the page is handed no create at all,
 * and draws no button: a container's Overview follows the same rule.
 */

import type { ComponentProps } from 'react';
import type { UseTabOpenersApi } from '../../hooks/useTabOpeners';
import type { CreateOffers } from '../../offers/create-offers';
import type LiveVariablesEditor from '../variables/LiveVariablesEditor';

export type LiveVariablesPageOpeners = Pick<
  UseTabOpenersApi,
  'openLiveWorkflowEdit' | 'openLiveVariableEdit' | 'openCreateLiveVariable'
>;

export type LiveVariablesPageActions = Pick<
  ComponentProps<typeof LiveVariablesEditor>,
  'onOpenWorkflow' | 'onEditBinding' | 'onCreateLiveVariable'
>;

export function liveVariablesPageActions(
  openers: LiveVariablesPageOpeners,
  offers: CreateOffers,
): LiveVariablesPageActions {
  return {
    onOpenWorkflow: openers.openLiveWorkflowEdit,
    onEditBinding: openers.openLiveVariableEdit,
    ...(offers.liveVariable ? { onCreateLiveVariable: openers.openCreateLiveVariable } : {}),
  };
}
