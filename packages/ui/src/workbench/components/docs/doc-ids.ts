/**
 * The rule editor's way to its Docs pages: which page or part each
 * condition type and each action answers its "?" with. Pure data — no
 * React, no DOM.
 */

import type { WorkbenchDocId } from './registry';

const CONDITION_DOC_ID: Record<string, WorkbenchDocId> = {
  'url-filter': 'url-pattern',
  'url-regex': 'url-regex',
  'request-domains': 'request-domains',
  'exclude-request-domains': 'exclude-domains',
  'initiator-domains': 'initiator-domains',
  'exclude-initiator-domains': 'initiator-domains',
  'request-methods': 'methods',
  'exclude-request-methods': 'methods',
  'resource-types': 'condition-resource-types',
  'exclude-resource-types': 'condition-resource-types',
  'domain-type': 'domain-type',
  'response-header': 'headers',
  'exclude-response-header': 'headers',
};

const ACTION_DOC_ID: Record<string, WorkbenchDocId> = {
  // Header operations
  override: 'override',
  add: 'append',
  remove: 'remove',
  merge: 'merge',
  // Rule type sections
  block: 'block',
  redirect: 'redirect',
  'query-param': 'query-param',
  inject: 'inject',
  delay: 'delay',
  'request-body': 'request-body',
  response: 'response',
  // Query param operations
  'qp-add': 'qp-add',
  'qp-override': 'qp-override',
  'qp-remove': 'qp-remove',
  'qp-remove-all': 'qp-remove-all',
  // Inject types
  'inject-script': 'inject-script',
  'inject-css': 'inject-css',
  // Request-body types
  'request-body-static': 'request-body-static',
  'request-body-dynamic': 'request-body-dynamic',
  'request-body-graphql': 'request-body-graphql',
  // Response types
  'response-static': 'response-static',
  'response-dynamic': 'response-dynamic',
  'response-graphql': 'response-graphql',
  // Redirect
  'redirect-url': 'redirect-url',
  'redirect-regex': 'redirect-regex',
};

/** The page or part a condition type or an action answers its "?" with. */
export function getDocId(type: string, kind: 'condition' | 'action'): WorkbenchDocId {
  if (kind === 'condition') return CONDITION_DOC_ID[type] ?? 'conditions';
  return ACTION_DOC_ID[type] ?? 'header-actions';
}
