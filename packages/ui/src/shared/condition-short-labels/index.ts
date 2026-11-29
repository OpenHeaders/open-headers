/**
 * A rule condition's type in a word or two — what a surface with one
 * narrow cell for a rule's whole match writes before a condition's
 * values: the popup's rule tables, the workbench's rule Overview.
 *
 * The rule editor's full names live with its condition registry
 * (`workbench/components/rule/condition-types`).
 */

import type { ConditionType } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';

export const CONDITION_SHORT_LABEL_KEYS: Readonly<Record<ConditionType, MessageKey>> = {
  'url-filter': 'popup.conditions.short.urlFilter',
  'url-regex': 'popup.conditions.short.urlRegex',
  'request-domains': 'popup.conditions.short.requestDomains',
  'exclude-request-domains': 'popup.conditions.short.excludeRequestDomains',
  'initiator-domains': 'popup.conditions.short.initiatorDomains',
  'exclude-initiator-domains': 'popup.conditions.short.excludeInitiatorDomains',
  'request-methods': 'popup.conditions.short.requestMethods',
  'exclude-request-methods': 'popup.conditions.short.excludeRequestMethods',
  'resource-types': 'popup.conditions.short.resourceTypes',
  'exclude-resource-types': 'popup.conditions.short.excludeResourceTypes',
  'domain-type': 'popup.conditions.short.domainType',
  'response-header': 'popup.conditions.short.responseHeader',
  'exclude-response-header': 'popup.conditions.short.excludeResponseHeader',
};
