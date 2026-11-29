/**
 * What a content hit calls the place it matched in a rule: the rule
 * editor's own label for the field of its Actions the text lives in,
 * per type of rule. The editor has no tabs — every field is under
 * Actions — so the field's label is the place; a query-param rule's
 * rows carry no label of their own and are its Actions.
 */

import type { RuleType } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import type { RuleSearchField } from './rule-search-docs';

type FieldKeys = Partial<Record<RuleSearchField, MessageKey>>;

const FIELD_KEYS = {
  header: {
    requestHeaders: 'workbench.editors.rule.fields.header.requestTab',
    responseHeaders: 'workbench.editors.rule.fields.header.responseTab',
  },
  redirect: { redirectTo: 'workbench.editors.rule.fields.redirect.redirectsTo' },
  'query-param': { params: 'workbench.editors.rule.fields.actionsTitle' },
  inject: {
    code: 'workbench.editors.rule.fields.inject.code',
    sourceUrl: 'workbench.editors.rule.fields.inject.sourceUrl',
  },
  'request-body': {
    graphqlFilter: 'workbench.editors.rule.fields.graphqlFilterLabel',
    requestBody: 'workbench.editors.rule.fields.requestBody.bodyLabel',
  },
  response: {
    contentType: 'workbench.editors.rule.fields.response.contentType',
    graphqlFilter: 'workbench.editors.rule.fields.graphqlFilterLabel',
    responseHeaders: 'workbench.editors.rule.fields.response.headersLabel',
    responseBody: 'workbench.editors.rule.fields.response.bodyLabel',
  },
  ws: {
    filter: 'workbench.editors.rule.fields.message.frameFilter',
    replacement: 'workbench.editors.rule.fields.message.replacementFrame',
    injected: 'workbench.editors.rule.fields.message.injectedFrame',
  },
  sse: {
    eventName: 'workbench.editors.rule.fields.message.eventName',
    filter: 'workbench.editors.rule.fields.message.dataFilter',
    replacement: 'workbench.editors.rule.fields.message.replacementEvent',
    injected: 'workbench.editors.rule.fields.message.injectedEvent',
  },
  auth: {
    username: 'workbench.editors.rule.fields.auth.username',
    password: 'workbench.editors.rule.fields.auth.password',
  },
  block: {},
  delay: {},
} satisfies Record<RuleType, FieldKeys>;

const KEYS_BY_TYPE: Readonly<Record<string, Readonly<Record<string, MessageKey | undefined>> | undefined>> = FIELD_KEYS;

/** The editor's label for a field of a rule of this type; null for a field that type's editor has none for. */
export function ruleFieldLabelKey(type: string, field: string): MessageKey | null {
  return KEYS_BY_TYPE[type]?.[field] ?? null;
}
