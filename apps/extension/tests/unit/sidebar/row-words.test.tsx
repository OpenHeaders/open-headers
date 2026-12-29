// @vitest-environment jsdom
/**
 * The word a sidebar row ends with, on the rows that read their
 * references: a rule held back only by a live variable no run has
 * filled says "no value yet" where a miss says "unresolved"; a
 * WebSocket and an MQTT row read theirs as the other kinds do; a
 * request that reads a step's capture waits for a run and is no miss.
 * And how the word stands beside the name: marked as the part that
 * gives way, said whole on hover, inside the one box the two share.
 */

import type { CollectionTree, Request, Rule } from '@openheaders/core/types';
import { buildEmptyMqttRequest, buildEmptyWebSocketRequest } from '@openheaders/core/utils';
import { VariableResolver } from '@openheaders/core/variables';
import { TreeNodeRow } from '@openheaders/ui/workbench/components/sidebar/TreeNodeRow';
import { useRequestTree } from '@openheaders/ui/workbench/components/sidebar/trees/requests/use-request-tree';
import { useRulesTree } from '@openheaders/ui/workbench/components/sidebar/trees/rules/use-rules-tree';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { cleanup, render } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVERY_ROW_CONTROL } from '../../helpers/row-offers';
import { facesOf } from '../../helpers/sidebar-tree';
import { makeTree } from '../arrival-trust/_trees';

vi.mock('@openheaders/ui/workbench/hooks/useCopyRequestSnippet', () => ({ useCopyRequestSnippet: () => vi.fn() }));
vi.mock('@openheaders/ui/workbench/hooks/useConvertRequestToGraphql', () => ({
  useConvertRequestToGraphql: () => vi.fn(),
}));

afterEach(cleanup);

const NO_VALUE = '{{live.accessToken}}';
const GHOST = '{{live.ghost}}';
const CAPTURE = '{{step.signIn.accessToken}}';

/** A surface's resolver: told that `accessToken` exists and holds no value. */
function toldResolver(): VariableResolver {
  const resolver = new VariableResolver();
  resolver.setLiveNamesWithoutValue(new Set(['accessToken']));
  return resolver;
}
const RESOLVER = toldResolver();

const nothing = (): void => {};
const everyRowOpen = (): boolean => true;

const Rows: React.FC<{ nodes: TreeNode[] }> = ({ nodes }) => (
  <>
    {nodes.map((node) => (
      <TreeNodeRow
        key={node.id}
        node={node}
        isSelected={false}
        isFocused={false}
        isRenaming={false}
        isExpanded
        onClick={nothing}
        onDoubleClick={nothing}
        onStartRename={nothing}
      />
    ))}
  </>
);

/** A drawn row, found by its name. */
function rowNamed(host: HTMLElement, name: string): HTMLElement {
  const label = [...host.querySelectorAll<HTMLElement>('.rules-sidebar-item-label')].find(
    (each) => each.textContent === name,
  );
  const row = label?.closest<HTMLElement>('.rules-sidebar-item');
  if (!row) throw new Error(`no row named ${name}`);
  return row;
}

interface Word {
  text: string;
  inNoValueInk: boolean;
}

/** The word a row ends with, `null` where it carries none. */
function wordOf(host: HTMLElement, name: string): Word | null {
  const word = rowNamed(host, name).querySelector<HTMLElement>('.rules-sidebar-item-word');
  return word === null
    ? null
    : { text: word.textContent ?? '', inNoValueInk: word.classList.contains('oh-ref-no-value-word') };
}

// ── Rules ───────────────────────────────────────────────────────────

const COLLECTION_PATH = 'rules/staging-col00001';
const bearerRule = (uid: string, name: string, value: string): Rule => ({
  schemaVersion: 5,
  uid,
  path: `${COLLECTION_PATH}/${uid}`,
  name,
  enabled: true,
  published: true,
  conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['openheaders.io'] }],
  type: 'header',
  action: {
    requestHeaders: [{ uid: 'hmd00001', operation: 'override', headerName: 'Authorization', value }],
    responseHeaders: [],
  },
});
const RULES: Rule[] = [
  bearerRule('rule0001', 'Token kept fresh', `Bearer ${NO_VALUE}`),
  bearerRule('rule0002', 'Token of no variable', `Bearer ${GHOST}`),
  bearerRule('rule0003', 'Token of a step', `Bearer ${CAPTURE}`),
  bearerRule('rule0004', 'Token written out', 'Bearer static'),
];
const RULE_TREES: CollectionTree[] = [
  makeTree(
    'col00001',
    RULES.map((rule) => ({
      type: 'rule' as const,
      uid: rule.uid,
      name: rule.name,
      path: rule.path,
      ruleType: 'header' as const,
      enabled: true,
    })),
    { name: 'Staging overrides', path: COLLECTION_PATH },
  ),
];

type RulesActions = Parameters<typeof useRulesTree>[1];
const RULES_ACTIONS: RulesActions = {
  setExpandedKeys: nothing,
  toggleExpand: nothing,
  setRenamingId: nothing,
  confirmDelete: nothing,
  handleToggleRule: nothing,
  togglePause: nothing,
  clearPauseOverride: nothing,
  clearNestedPauseOverrides: nothing,
  updateLocalRule: nothing,
  createLocalFolder: async () => null,
  renameLocalFolder: nothing,
  deleteLocalFolder: nothing,
  renameLocalCollection: nothing,
  deleteLocalCollection: nothing,
  onCreateRule: nothing,
  onSelectRule: nothing,
};

const RuleRows: React.FC<{ dirty?: boolean }> = ({ dirty = false }) => (
  <Rows
    nodes={facesOf(
      useRulesTree(
        {
          offers: EVERY_ROW_CONTROL.rules,
          sectionOpen: true,
          rules: RULES,
          localCollectionTrees: RULE_TREES,
          localCollections: RULE_TREES,
          pauseMarkers: new Map(),
          pausedUids: new Set(),
          // What the shell's set holds: every rule whose references do not all resolve.
          unresolvableRuleUids: new Set(['rule0001', 'rule0002', 'rule0003']),
          resolver: RESOLVER,
          dirtyRuleUids: dirty ? new Set(['rule0001']) : undefined,
          isExpandedKey: everyRowOpen,
          filterText: '',
        },
        RULES_ACTIONS,
      ),
    )}
  />
);

function renderRules(dirty?: boolean): HTMLElement {
  return render(
    <AntApp>
      <RuleRows dirty={dirty} />
    </AntApp>,
  ).container;
}

describe('a rule’s row', () => {
  it('says no value yet where only a live variable with no value holds the rule back', () => {
    const host = renderRules();
    expect(wordOf(host, 'Token kept fresh')).toEqual({ text: 'no value yet', inNoValueInk: true });
  });

  it('says unresolved for a name no variable has, and for a step’s capture: no workflow runs a rule', () => {
    const host = renderRules();
    expect(wordOf(host, 'Token of no variable')).toEqual({ text: 'unresolved', inNoValueInk: false });
    expect(wordOf(host, 'Token of a step')).toEqual({ text: 'unresolved', inNoValueInk: false });
    expect(wordOf(host, 'Token written out')).toBeNull();
  });
});

// ── Requests ────────────────────────────────────────────────────────

const REQUESTS_PATH = 'requests/notes-rcl00001';
const httpRequest = (uid: string, name: string, token: string): Request => ({
  schemaVersion: 5,
  uid,
  path: `${REQUESTS_PATH}/${uid}`,
  name,
  method: 'GET',
  url: 'https://api.openheaders.io/notes',
  headers: [],
  params: [],
  auth: { type: 'bearer', token },
  body: { type: 'none' },
});
const socket = (uid: string, name: string, url: string) => ({
  ...buildEmptyWebSocketRequest({ uid, path: `${REQUESTS_PATH}/${uid}`, name, flavor: 'raw' }),
  url,
});
const topics = (uid: string, name: string, url: string) => ({
  ...buildEmptyMqttRequest({ uid, path: `${REQUESTS_PATH}/${uid}`, name }),
  url,
});

const HTTP = [httpRequest('req00001', 'Create a note (step)', CAPTURE), httpRequest('req00002', 'Ghost note', GHOST)];
const SOCKETS = [
  socket('wsr00001', 'Note events', `wss://api.openheaders.io/events?token=${NO_VALUE}`),
  socket('wsr00002', 'Ghost events', `wss://api.openheaders.io/events?token=${GHOST}`),
  socket('wsr00003', 'Plain events', 'wss://api.openheaders.io/events'),
];
const MQTT = [
  topics('mqr00001', 'Note topics', `wss://api.openheaders.io/mqtt?token=${NO_VALUE}`),
  topics('mqr00002', 'Ghost topics', `wss://api.openheaders.io/mqtt?token=${GHOST}`),
];
const REQUEST_TREES: CollectionTree[] = [
  makeTree(
    'rcl00001',
    [
      ...HTTP.map(({ uid, name, path }) => ({ type: 'request' as const, uid, name, path, method: 'GET' as const })),
      ...SOCKETS.map(({ uid, name, path }) => ({
        type: 'websocket-request' as const,
        uid,
        name,
        path,
        flavor: 'raw' as const,
      })),
      ...MQTT.map(({ uid, name, path }) => ({ type: 'mqtt-request' as const, uid, name, path })),
    ],
    { name: 'Notes API', path: REQUESTS_PATH },
  ),
];

type RequestsActions = Parameters<typeof useRequestTree>[1];
const REQUESTS_ACTIONS: RequestsActions = {
  renameResponseExample: nothing,
  duplicateResponseExample: nothing,
  deleteResponseExample: nothing,
  renameGrpcResponseExample: nothing,
  duplicateGrpcResponseExample: nothing,
  deleteGrpcResponseExample: nothing,
  renameWsResponseExample: nothing,
  duplicateWsResponseExample: nothing,
  deleteWsResponseExample: nothing,
  renameMqttResponseExample: nothing,
  duplicateMqttResponseExample: nothing,
  deleteMqttResponseExample: nothing,
  setExpandedKeys: nothing,
  toggleExpand: nothing,
  setRenamingId: nothing,
  confirmDelete: nothing,
  updateRequestData: nothing,
  deleteRequest: nothing,
  updateGrpcRequestData: nothing,
  deleteGrpcRequest: nothing,
  updateWebSocketRequestData: nothing,
  deleteWebSocketRequest: nothing,
  updateMqttRequestData: nothing,
  deleteMqttRequest: nothing,
  updateGraphqlRequestData: nothing,
  deleteGraphqlRequest: nothing,
  createRequestFolderRpc: async () => null,
  renameRequestFolderRpc: nothing,
  deleteRequestFolderRpc: nothing,
  renameRequestCollectionRpc: nothing,
  deleteRequestCollectionRpc: nothing,
  onExportEntity: nothing,
};

const RequestRows: React.FC = () => (
  <Rows
    nodes={facesOf(
      useRequestTree(
        {
          offers: EVERY_ROW_CONTROL.requests,
          sectionOpen: true,
          requestCollectionTrees: REQUEST_TREES,
          requestCollections: REQUEST_TREES,
          allRequests: HTTP,
          allGrpcRequests: [],
          allWebSocketRequests: SOCKETS,
          allMqttRequests: MQTT,
          allGraphqlRequests: [],
          resolver: RESOLVER,
          responseExamplesByRequest: new Map(),
          grpcResponseExamplesByRequest: new Map(),
          wsResponseExamplesByRequest: new Map(),
          mqttResponseExamplesByRequest: new Map(),
          isExpandedKey: everyRowOpen,
          filterText: '',
        },
        REQUESTS_ACTIONS,
      ),
    )}
  />
);

function renderRequests(): HTMLElement {
  return render(
    <AntApp>
      <RequestRows />
    </AntApp>,
  ).container;
}

describe('a request’s row', () => {
  it('reads a WebSocket and an MQTT request’s references as the other kinds’', () => {
    const host = renderRequests();
    expect(wordOf(host, 'Note events')).toEqual({ text: 'no value yet', inNoValueInk: true });
    expect(wordOf(host, 'Ghost events')).toEqual({ text: 'unresolved', inNoValueInk: false });
    expect(wordOf(host, 'Plain events')).toBeNull();
    expect(wordOf(host, 'Note topics')).toEqual({ text: 'no value yet', inNoValueInk: true });
    expect(wordOf(host, 'Ghost topics')).toEqual({ text: 'unresolved', inNoValueInk: false });
  });

  it('says no value yet for a step’s capture read outside a run, unresolved for a miss', () => {
    const host = renderRequests();
    expect(wordOf(host, 'Create a note (step)')).toEqual({ text: 'no value yet', inNoValueInk: true });
    expect(wordOf(host, 'Ghost note')).toEqual({ text: 'unresolved', inNoValueInk: false });
  });
});

// ── The word beside the name ────────────────────────────────────────

describe('the word beside a row’s name', () => {
  it('shares one box with the name, marked as the part that gives way and said whole on hover', () => {
    const row = rowNamed(renderRules(), 'Token kept fresh');
    const shared = row.querySelector('.rules-sidebar-item-text');
    expect([...(shared?.children ?? [])].map((child) => child.className)).toEqual([
      'rules-sidebar-item-label',
      'rules-sidebar-item-badge',
    ]);
    const word = row.querySelector('.rules-sidebar-item-word');
    expect(word?.getAttribute('title')).toBe('no value yet');
    expect(word?.parentElement?.className).toBe('rules-sidebar-item-badge');
  });

  it('keeps the dirty dot after the word, marked as the part that is never cut', () => {
    const badge = rowNamed(renderRules(true), 'Token kept fresh').querySelector('.rules-sidebar-item-badge');
    expect([...(badge?.children ?? [])].map((child) => child.className)).toEqual([
      'rules-sidebar-item-word oh-ref-no-value-word',
      'rules-sidebar-item-dot',
    ]);
  });

  it('wraps a row with no word the same way, its name alone in the box', () => {
    const row = rowNamed(renderRules(), 'Token written out');
    expect(row.querySelector('.rules-sidebar-item-text')?.childElementCount).toBe(1);
  });
});
