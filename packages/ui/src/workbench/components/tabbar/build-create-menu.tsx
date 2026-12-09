/**
 * build-create-menu — the pure Ant Design menu-item factory for the tab
 * strip's "+".
 *
 * Two layers: the menu names the two families a new tab can hold, each
 * expanding into its own kinds. Flattening the rule types into the top
 * level (as this menu once did) made the API request — the more common
 * gesture — one row among twelve.
 *
 * Each family holds what the person may make: the request kinds offered
 * with no place named (an HTTP request's draft always is), the rules
 * only where a rule may be made.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { ApiRequestsIcon, RequestRulesIcon } from '@openheaders/ui/shared/icons';
import type { ItemType } from 'antd/es/menu/interface';
import type { CreateOffers } from '../../offers/create-offers';
import { buildRequestKindMenuItems, type RequestKind } from '../../request-kind-menu';
import { buildRuleTypeMenuItems } from '../../rule-type-menu';

interface BuildCreateMenuOptions {
  onCreateRule: (type: string) => void;
  onCreateRequest: (kind: RequestKind) => void;
  createOffers: CreateOffers;
  offersRequestKind: (kind: RequestKind) => boolean;
}

export function buildCreateMenuItems(
  { onCreateRule, onCreateRequest, createOffers, offersRequestKind }: BuildCreateMenuOptions,
  t: Translate,
): ItemType[] {
  return [
    {
      key: 'api-request',
      icon: <ApiRequestsIcon />,
      label: t('workbench.tabbar.createApiRequest'),
      children: buildRequestKindMenuItems(onCreateRequest, t, offersRequestKind),
    },
    ...(createOffers.rule
      ? [
          {
            key: 'rule',
            icon: <RequestRulesIcon />,
            label: t('workbench.tabbar.createRule'),
            children: buildRuleTypeMenuItems(onCreateRule, t),
          },
        ]
      : []),
  ];
}
