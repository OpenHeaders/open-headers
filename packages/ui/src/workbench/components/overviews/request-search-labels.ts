/**
 * What a content hit calls the place it matched: the request editor's
 * own name for the tab the text lives under, per kind of request, and
 * — for the Authorization tab — the editor's name for the type of
 * authorization, never a field's value.
 */

import type { MessageKey } from '@openheaders/i18n';
import { AUTH_TYPE_OPTIONS } from '../request-editor/auth-type-labels';
import type { OverviewRequestType } from './request-overview-model';
import type { RequestSearchTab } from './request-search-docs';

type TabKeys = Partial<Record<RequestSearchTab, MessageKey>>;

const HTTP = {
  docs: 'workbench.editors.request.tab.docs',
  params: 'workbench.editors.request.tab.params',
  authorization: 'workbench.editors.request.tab.authorization',
  headers: 'workbench.editors.request.tab.headers',
  body: 'workbench.editors.request.tab.body',
  scripts: 'workbench.editors.request.tab.scripts',
} satisfies TabKeys;

const GRAPHQL = {
  docs: 'workbench.editors.graphql.tab.docs',
  query: 'workbench.editors.graphql.tab.query',
  authorization: 'workbench.editors.graphql.tab.authorization',
  headers: 'workbench.editors.graphql.tab.headers',
  scripts: 'workbench.editors.graphql.tab.scripts',
} satisfies TabKeys;

const GRPC = {
  docs: 'workbench.editors.grpc.tab.docs',
  message: 'workbench.editors.grpc.tab.message',
  metadata: 'workbench.editors.grpc.tab.metadata',
  authorization: 'workbench.editors.grpc.tab.auth',
  scripts: 'workbench.editors.grpc.tab.scripts',
} satisfies TabKeys;

const WEBSOCKET = {
  docs: 'workbench.editors.websocket.tab.docs',
  message: 'workbench.editors.websocket.tab.message',
  events: 'workbench.editors.websocket.tab.events',
  authorization: 'workbench.editors.websocket.tab.auth',
  headers: 'workbench.editors.websocket.tab.headers',
  params: 'workbench.editors.websocket.tab.params',
  scripts: 'workbench.editors.websocket.tab.scripts',
} satisfies TabKeys;

const MQTT = {
  docs: 'workbench.editors.mqtt.tab.docs',
  message: 'workbench.editors.mqtt.tab.message',
  topics: 'workbench.editors.mqtt.tab.topics',
  authorization: 'workbench.editors.mqtt.tab.auth',
  properties: 'workbench.editors.mqtt.tab.properties',
  lastWill: 'workbench.editors.mqtt.tab.lastWill',
  scripts: 'workbench.editors.mqtt.tab.scripts',
} satisfies TabKeys;

const TAB_KEYS: Readonly<Record<OverviewRequestType, Readonly<Record<string, MessageKey | undefined>>>> = {
  request: HTTP,
  'graphql-request': GRAPHQL,
  'grpc-request': GRPC,
  'websocket-request': WEBSOCKET,
  'mqtt-request': MQTT,
};

/** The editor's name for a tab of a request of this kind; null for a tab that kind's editor has none for. */
export function searchTabLabelKey(type: OverviewRequestType, tab: string): MessageKey | null {
  return TAB_KEYS[type][tab] ?? null;
}

/** The editor's name for a type of authorization; null for one it does not know. */
export function searchAuthLabelKey(authType: string): MessageKey | null {
  return AUTH_TYPE_OPTIONS.find((option) => option.value === authType)?.labelKey ?? null;
}
