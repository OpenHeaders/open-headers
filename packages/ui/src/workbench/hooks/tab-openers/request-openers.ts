/**
 * Request-family tab openers — the collection/folder container tabs
 * (and their sections), edit tabs, the create paths, and the
 * duplicate-tab scratch.
 *
 * A create that names a place writes the request there at once; one
 * that names none opens a tab that holds the request until its Save
 * (an HTTP request's `request-create` tab, another kind's own tab with
 * the request on it — `unsaved-request.ts`).
 */

import type { Collection, Request } from '@openheaders/core/types';
import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyRequest,
  buildEmptyWebSocketRequest,
  generateUid,
  toFolderName,
} from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { applyGraphqlRequestCreate } from '@openheaders/ui/shared/sync/graphql-request-write-client';
import { applyGrpcRequestCreate } from '@openheaders/ui/shared/sync/grpc-request-write-client';
import { applyMqttRequestCreate } from '@openheaders/ui/shared/sync/mqtt-request-write-client';
import { applyRequestCreate } from '@openheaders/ui/shared/sync/request-write-client';
import { applyWebSocketRequestCreate } from '@openheaders/ui/shared/sync/websocket-request-write-client';
import { useCallback } from 'react';
import type { RequestContainerSection } from '../../types';
import { unsavedRequestPath } from '../../unsaved-request';
import { containerTabId } from './container-tab';
import { resolveContextParentPath, type TabOpenerContext, type UseTabOpenersApi } from './shared';

export interface UseRequestOpenersOptions {
  /** Request collections — used to resolve the parent path for
   *  request context-create gestures. */
  requestCollections: Collection[];
  /** Active workspace id — required for renderer-direct request create. */
  workspaceId: string | null;
  /** Surface attribution carried on every emitted envelope. */
  surfaceId: string;
  /** Whether the person may make a request inside a collection or
   *  folder. Where not, every create that writes at once goes quiet. A
   *  new tab that names no place writes nothing and opens for everyone. */
  mayCreateRequest: boolean;
}

export type RequestOpeners = Pick<
  UseTabOpenersApi,
  | 'openRequestCollectionOverview'
  | 'openRequestFolderOverview'
  | 'openRequestCollectionVariables'
  | 'openRequestCollectionScripts'
  | 'openRequestFolderScripts'
  | 'openRequestCollectionAuth'
  | 'openRequestFolderAuth'
  | 'openRequestCollectionSettings'
  | 'openRequestFolderSettings'
  | 'openRequestEditTab'
  | 'openCreateRequestTab'
  | 'openGrpcRequestEditTab'
  | 'openCreateGrpcRequestTab'
  | 'openWebSocketRequestEditTab'
  | 'openCreateWebSocketRequestTab'
  | 'openMqttRequestEditTab'
  | 'openCreateMqttRequestTab'
  | 'openGraphqlRequestEditTab'
  | 'openCreateGraphqlRequestTab'
  | 'openDuplicateRequestScratch'
  | 'openResponseExampleTab'
  | 'openGrpcResponseExampleTab'
  | 'openWsResponseExampleTab'
  | 'openMqttResponseExampleTab'
>;

export function useRequestOpeners(
  { requestCollections, workspaceId, surfaceId, mayCreateRequest }: UseRequestOpenersOptions,
  { allTabs, addTab, switchTab, updateTab, setPendingRenameTabId }: TabOpenerContext,
): RequestOpeners {
  const t = useT();
  const openRequestCollectionOverview = useCallback(
    (uid: string, name: string, autoRename = false) => {
      const id = containerTabId('request', 'collection', uid);
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({ id, label: name, ruleType: '', dirty: false, mode: 'collection-overview', entityId: uid });
      if (autoRename) setPendingRenameTabId(id);
    },
    [allTabs, addTab, switchTab, setPendingRenameTabId],
  );

  const openRequestFolderOverview = useCallback(
    (uid: string, name: string, autoRename = false) => {
      const id = containerTabId('request', 'folder', uid);
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({ id, label: name, ruleType: '', dirty: false, mode: 'folder-overview', entityId: uid });
      if (autoRename) setPendingRenameTabId(id);
    },
    [allTabs, addTab, switchTab, setPendingRenameTabId],
  );

  // The container editor's sections: Variables / Scripts / Authorization
  // are sub-tabs of the collection's (folder's) ONE tab, so every
  // section opener lands on that tab and asks for its section — an
  // open tab is switched to and re-pointed, never duplicated.
  const openRequestContainerSection = useCallback(
    (kind: 'collection' | 'folder', uid: string, name: string, section: RequestContainerSection) => {
      const id = containerTabId('request', kind, uid);
      if (allTabs.some((t) => t.id === id)) {
        updateTab(id, { containerSection: section });
        switchTab(id);
        return;
      }
      addTab({
        id,
        label: name,
        ruleType: '',
        dirty: false,
        mode: kind === 'collection' ? 'collection-overview' : 'folder-overview',
        entityId: uid,
        containerSection: section,
      });
    },
    [allTabs, addTab, switchTab, updateTab],
  );

  const openRequestCollectionVariables = useCallback(
    (uid: string, name: string) => openRequestContainerSection('collection', uid, name, 'variables'),
    [openRequestContainerSection],
  );

  const openRequestCollectionScripts = useCallback(
    (uid: string, name: string) => openRequestContainerSection('collection', uid, name, 'scripts'),
    [openRequestContainerSection],
  );

  const openRequestFolderScripts = useCallback(
    (uid: string, name: string) => openRequestContainerSection('folder', uid, name, 'scripts'),
    [openRequestContainerSection],
  );

  const openRequestCollectionAuth = useCallback(
    (uid: string, name: string) => openRequestContainerSection('collection', uid, name, 'authorization'),
    [openRequestContainerSection],
  );

  const openRequestFolderAuth = useCallback(
    (uid: string, name: string) => openRequestContainerSection('folder', uid, name, 'authorization'),
    [openRequestContainerSection],
  );

  const openRequestCollectionSettings = useCallback(
    (uid: string, name: string) => openRequestContainerSection('collection', uid, name, 'settings'),
    [openRequestContainerSection],
  );

  const openRequestFolderSettings = useCallback(
    (uid: string, name: string) => openRequestContainerSection('folder', uid, name, 'settings'),
    [openRequestContainerSection],
  );

  const openRequestEditTab = useCallback(
    (uid: string, name: string, method = 'GET', autoRename = false) => {
      const id = `request-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        if (autoRename) setPendingRenameTabId(id);
        return;
      }
      addTab({
        id,
        label: name,
        // ruleType reused as a free-form "type hint" for the tab icon;
        // using the HTTP method keeps the tab bar visually parseable.
        ruleType: method,
        dirty: false,
        mode: 'request-edit',
        requestUid: uid,
      });
      if (autoRename) setPendingRenameTabId(id);
    },
    [allTabs, addTab, switchTab, setPendingRenameTabId],
  );

  const openCreateRequestTab = useCallback(
    (context?: { collectionId?: string; folderPath?: string }) => {
      // Generate a unique-per-workspace draft name so two "New Request"
      // drafts side-by-side get (2), (3), … suffixes. Reuses the
      // rule-draft numbering infrastructure through a type override;
      // request drafts don't collide with rule drafts because they
      // live in different stores (names are display-only either way).
      const baseName = t('workbench.shell.tabLabel.newRequest');
      const existingNames = new Set<string>();
      for (const tab of allTabs) existingNames.add(tab.label);
      let draftName = baseName;
      let counter = 2;
      while (existingNames.has(draftName)) {
        draftName = `${baseName} (${counter++})`;
      }

      // Context-create: persist immediately and open as 'request-edit'
      // (mirrors the rule context-create path). The tab is born clean
      // — dirty=false, no orange dot, Save labeled "Saved" disabled.
      // Without context the gesture lands in the draft 'request-create'
      // mode below, whose Save click runs the where-to-save modal.
      const parentPath = resolveContextParentPath(context, requestCollections);
      if (workspaceId && parentPath) {
        if (!mayCreateRequest) return;
        const uid = generateUid();
        const seed = buildEmptyRequest({
          uid,
          name: draftName,
          path: `${parentPath}/${toFolderName(draftName, uid)}`,
        });
        const tabId = `request-${uid}`;
        void applyRequestCreate(seed, { workspaceId, surfaceId }).then((result) => {
          if (!result.ok) return;
          addTab({ id: tabId, label: draftName, ruleType: 'GET', dirty: false, mode: 'request-edit', requestUid: uid });
          setPendingRenameTabId(tabId);
        });
        return;
      }

      const tabId = `req-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      addTab({
        id: tabId,
        label: draftName,
        // Draft tabs default to GET — the tab icon uses `ruleType` as
        // the method hint, which flips once the user changes it.
        ruleType: 'GET',
        dirty: true,
        mode: 'request-create',
        draftName,
        preferredCollectionId: context?.collectionId,
        preferredFolderPath: context?.folderPath,
      });
      setPendingRenameTabId(tabId);
    },
    [mayCreateRequest, allTabs, addTab, requestCollections, workspaceId, surfaceId, setPendingRenameTabId, t],
  );

  const openGrpcRequestEditTab = useCallback(
    (uid: string, name: string, autoRename = false) => {
      const id = `grpc-request-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        if (autoRename) setPendingRenameTabId(id);
        return;
      }
      addTab({
        id,
        label: name,
        // Tab icon reads `ruleType` as a free-form type hint — the
        // gRPC tag mirrors the sidebar leaf tag.
        ruleType: 'gRPC',
        dirty: false,
        mode: 'grpc-edit',
        grpcRequestUid: uid,
      });
      if (autoRename) setPendingRenameTabId(id);
    },
    [allTabs, addTab, switchTab, setPendingRenameTabId],
  );

  const openCreateGrpcRequestTab = useCallback(
    (context?: { collectionId?: string; folderPath?: string }) => {
      const baseName = t('workbench.shell.tabLabel.newGrpcRequest');
      const existingNames = new Set<string>();
      for (const tab of allTabs) existingNames.add(tab.label);
      let draftName = baseName;
      let counter = 2;
      while (existingNames.has(draftName)) {
        draftName = `${baseName} (${counter++})`;
      }
      const uid = generateUid();
      const tabId = `grpc-request-${uid}`;
      // No place named (the tab strip's "+"): the request is the tab's
      // own until its Save asks where it goes. A place named (a
      // container's "+" menu): it is written there at once, born clean.
      const parentPath = resolveContextParentPath(context, requestCollections);
      if (!parentPath) {
        addTab({
          id: tabId,
          label: draftName,
          ruleType: 'gRPC',
          dirty: false,
          mode: 'grpc-edit',
          grpcRequestUid: uid,
          unsavedRequest: {
            kind: 'grpc',
            request: buildEmptyGrpcRequest({ uid, name: draftName, path: unsavedRequestPath(draftName, uid) }),
          },
        });
        setPendingRenameTabId(tabId);
        return;
      }
      if (!mayCreateRequest || !workspaceId) return;
      const seed = buildEmptyGrpcRequest({
        uid,
        name: draftName,
        path: `${parentPath}/${toFolderName(draftName, uid)}`,
      });
      void applyGrpcRequestCreate(seed, { workspaceId, surfaceId }).then((result) => {
        if (!result.ok) return;
        addTab({
          id: tabId,
          label: draftName,
          ruleType: 'gRPC',
          dirty: false,
          mode: 'grpc-edit',
          grpcRequestUid: uid,
        });
        setPendingRenameTabId(tabId);
      });
    },
    [mayCreateRequest, allTabs, addTab, requestCollections, workspaceId, surfaceId, setPendingRenameTabId, t],
  );

  const openWebSocketRequestEditTab = useCallback(
    (uid: string, name: string, flavor: 'raw' | 'socketio' = 'raw', autoRename = false) => {
      const id = `websocket-request-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        if (autoRename) setPendingRenameTabId(id);
        return;
      }
      addTab({
        id,
        label: name,
        // Tab icon reads `ruleType` as a free-form type hint — the
        // WS / SIO tag mirrors the sidebar leaf tag.
        ruleType: flavor === 'socketio' ? 'SIO' : 'WS',
        dirty: false,
        mode: 'websocket-edit',
        websocketRequestUid: uid,
      });
      if (autoRename) setPendingRenameTabId(id);
    },
    [allTabs, addTab, switchTab, setPendingRenameTabId],
  );

  const openCreateWebSocketRequestTab = useCallback(
    (context: { collectionId?: string; folderPath?: string; flavor: 'raw' | 'socketio' }) => {
      // The menu entry pre-sets the flavor.
      const baseName =
        context.flavor === 'socketio'
          ? t('workbench.shell.tabLabel.newSocketIoRequest')
          : t('workbench.shell.tabLabel.newWebSocketRequest');
      const existingNames = new Set<string>();
      for (const tab of allTabs) existingNames.add(tab.label);
      let draftName = baseName;
      let counter = 2;
      while (existingNames.has(draftName)) {
        draftName = `${baseName} (${counter++})`;
      }
      const uid = generateUid();
      const tabId = `websocket-request-${uid}`;
      // No place named: the tab's own until its Save; a place named:
      // written there at once (the gRPC opener's two roads).
      const parentPath = resolveContextParentPath(context, requestCollections);
      if (!parentPath) {
        addTab({
          id: tabId,
          label: draftName,
          ruleType: context.flavor === 'socketio' ? 'SIO' : 'WS',
          dirty: false,
          mode: 'websocket-edit',
          websocketRequestUid: uid,
          unsavedRequest: {
            kind: 'websocket',
            request: buildEmptyWebSocketRequest({
              uid,
              name: draftName,
              path: unsavedRequestPath(draftName, uid),
              flavor: context.flavor,
            }),
          },
        });
        setPendingRenameTabId(tabId);
        return;
      }
      if (!mayCreateRequest || !workspaceId) return;
      const seed = buildEmptyWebSocketRequest({
        uid,
        name: draftName,
        path: `${parentPath}/${toFolderName(draftName, uid)}`,
        flavor: context.flavor,
      });
      void applyWebSocketRequestCreate(seed, { workspaceId, surfaceId }).then((result) => {
        if (!result.ok) return;
        addTab({
          id: tabId,
          label: draftName,
          ruleType: context.flavor === 'socketio' ? 'SIO' : 'WS',
          dirty: false,
          mode: 'websocket-edit',
          websocketRequestUid: uid,
        });
        setPendingRenameTabId(tabId);
      });
    },
    [mayCreateRequest, allTabs, addTab, requestCollections, workspaceId, surfaceId, setPendingRenameTabId, t],
  );

  const openMqttRequestEditTab = useCallback(
    (uid: string, name: string, autoRename = false) => {
      const id = `mqtt-request-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        if (autoRename) setPendingRenameTabId(id);
        return;
      }
      addTab({
        id,
        label: name,
        // Tab icon reads `ruleType` as a free-form type hint — the
        // MQTT tag mirrors the sidebar leaf tag.
        ruleType: 'MQTT',
        dirty: false,
        mode: 'mqtt-edit',
        mqttRequestUid: uid,
      });
      if (autoRename) setPendingRenameTabId(id);
    },
    [allTabs, addTab, switchTab, setPendingRenameTabId],
  );

  const openCreateMqttRequestTab = useCallback(
    (context?: { collectionId?: string; folderPath?: string }) => {
      const baseName = t('workbench.shell.tabLabel.newMqttRequest');
      const existingNames = new Set<string>();
      for (const tab of allTabs) existingNames.add(tab.label);
      let draftName = baseName;
      let counter = 2;
      while (existingNames.has(draftName)) {
        draftName = `${baseName} (${counter++})`;
      }
      const uid = generateUid();
      const tabId = `mqtt-request-${uid}`;
      // No place named: the tab's own until its Save; a place named:
      // written there at once (the gRPC opener's two roads).
      const parentPath = resolveContextParentPath(context, requestCollections);
      if (!parentPath) {
        addTab({
          id: tabId,
          label: draftName,
          ruleType: 'MQTT',
          dirty: false,
          mode: 'mqtt-edit',
          mqttRequestUid: uid,
          unsavedRequest: {
            kind: 'mqtt',
            request: buildEmptyMqttRequest({ uid, name: draftName, path: unsavedRequestPath(draftName, uid) }),
          },
        });
        setPendingRenameTabId(tabId);
        return;
      }
      if (!mayCreateRequest || !workspaceId) return;
      const seed = buildEmptyMqttRequest({
        uid,
        name: draftName,
        path: `${parentPath}/${toFolderName(draftName, uid)}`,
      });
      void applyMqttRequestCreate(seed, { workspaceId, surfaceId }).then((result) => {
        if (!result.ok) return;
        addTab({
          id: tabId,
          label: draftName,
          ruleType: 'MQTT',
          dirty: false,
          mode: 'mqtt-edit',
          mqttRequestUid: uid,
        });
        setPendingRenameTabId(tabId);
      });
    },
    [mayCreateRequest, allTabs, addTab, requestCollections, workspaceId, surfaceId, setPendingRenameTabId, t],
  );

  const openDuplicateRequestScratch = useCallback(
    (
      content: Omit<Request, 'uid' | 'path' | 'schemaVersion'>,
      opts?: { pinnedEnvId?: string | null; fromExampleName?: string },
    ) => {
      const tabId = `req-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      addTab({
        id: tabId,
        label: content.name,
        // Tab icon reads `ruleType` as the method hint for requests.
        ruleType: content.method,
        dirty: true,
        mode: 'request-create',
        draftName: content.name,
        seedRequestContent: content,
        // Duplicate carries the source tab's env pin — the prod/staging
        // duplicate flow pins each copy to its own environment.
        pinnedEnvId: opts?.pinnedEnvId,
        // "Try" forks from a frozen example — chrome-only provenance.
        seedFromExampleName: opts?.fromExampleName,
      });
    },
    [addTab],
  );

  const openResponseExampleTab = useCallback(
    (uid: string, name: string, requestUid: string) => {
      // Matches the sidebar example-node id so the active tab drives
      // the row highlight without extra selection plumbing.
      const id = `resp-example-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({
        id,
        label: name,
        ruleType: '',
        dirty: false,
        mode: 'response-example',
        responseExampleUid: uid,
        requestUid,
      });
    },
    [allTabs, addTab, switchTab],
  );

  const openGrpcResponseExampleTab = useCallback(
    (uid: string, name: string, grpcRequestUid: string) => {
      // Matches the sidebar example-node id so the active tab drives
      // the row highlight without extra selection plumbing.
      const id = `grpc-example-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({
        id,
        label: name,
        ruleType: '',
        dirty: false,
        mode: 'grpc-response-example',
        grpcResponseExampleUid: uid,
        grpcRequestUid,
      });
    },
    [allTabs, addTab, switchTab],
  );

  const openWsResponseExampleTab = useCallback(
    (uid: string, name: string, websocketRequestUid: string) => {
      // Matches the sidebar example-node id so the active tab drives
      // the row highlight without extra selection plumbing.
      const id = `ws-example-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({
        id,
        label: name,
        ruleType: '',
        dirty: false,
        mode: 'ws-response-example',
        wsResponseExampleUid: uid,
        websocketRequestUid,
      });
    },
    [allTabs, addTab, switchTab],
  );

  const openGraphqlRequestEditTab = useCallback(
    (uid: string, name: string, autoRename = false) => {
      const id = `graphql-request-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        if (autoRename) setPendingRenameTabId(id);
        return;
      }
      addTab({
        id,
        label: name,
        // Tab icon reads `ruleType` as a free-form type hint — the
        // GQL tag mirrors the sidebar leaf tag.
        ruleType: 'GQL',
        dirty: false,
        mode: 'graphql-edit',
        graphqlRequestUid: uid,
      });
      if (autoRename) setPendingRenameTabId(id);
    },
    [allTabs, addTab, switchTab, setPendingRenameTabId],
  );

  const openCreateGraphqlRequestTab = useCallback(
    (context?: { collectionId?: string; folderPath?: string }) => {
      const baseName = t('workbench.shell.tabLabel.newGraphqlRequest');
      const existingNames = new Set<string>();
      for (const tab of allTabs) existingNames.add(tab.label);
      let draftName = baseName;
      let counter = 2;
      while (existingNames.has(draftName)) {
        draftName = `${baseName} (${counter++})`;
      }
      const uid = generateUid();
      const tabId = `graphql-request-${uid}`;
      // No place named: the tab's own until its Save; a place named:
      // written there at once (the gRPC opener's two roads).
      const parentPath = resolveContextParentPath(context, requestCollections);
      if (!parentPath) {
        addTab({
          id: tabId,
          label: draftName,
          ruleType: 'GQL',
          dirty: false,
          mode: 'graphql-edit',
          graphqlRequestUid: uid,
          unsavedRequest: {
            kind: 'graphql',
            request: buildEmptyGraphqlRequest({ uid, name: draftName, path: unsavedRequestPath(draftName, uid) }),
          },
        });
        setPendingRenameTabId(tabId);
        return;
      }
      if (!mayCreateRequest || !workspaceId) return;
      const seed = buildEmptyGraphqlRequest({
        uid,
        name: draftName,
        path: `${parentPath}/${toFolderName(draftName, uid)}`,
      });
      void applyGraphqlRequestCreate(seed, { workspaceId, surfaceId }).then((result) => {
        if (!result.ok) return;
        addTab({
          id: tabId,
          label: draftName,
          ruleType: 'GQL',
          dirty: false,
          mode: 'graphql-edit',
          graphqlRequestUid: uid,
        });
        setPendingRenameTabId(tabId);
      });
    },
    [mayCreateRequest, allTabs, addTab, requestCollections, workspaceId, surfaceId, setPendingRenameTabId, t],
  );

  const openMqttResponseExampleTab = useCallback(
    (uid: string, name: string, mqttRequestUid: string) => {
      // Matches the sidebar example-node id so the active tab drives
      // the row highlight without extra selection plumbing.
      const id = `mqtt-example-${uid}`;
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab({
        id,
        label: name,
        ruleType: '',
        dirty: false,
        mode: 'mqtt-response-example',
        mqttResponseExampleUid: uid,
        mqttRequestUid,
      });
    },
    [allTabs, addTab, switchTab],
  );

  return {
    openRequestCollectionOverview,
    openRequestFolderOverview,
    openRequestCollectionVariables,
    openRequestCollectionScripts,
    openRequestFolderScripts,
    openRequestCollectionAuth,
    openRequestFolderAuth,
    openRequestCollectionSettings,
    openRequestFolderSettings,
    openRequestEditTab,
    openCreateRequestTab,
    openGrpcRequestEditTab,
    openCreateGrpcRequestTab,
    openWebSocketRequestEditTab,
    openCreateWebSocketRequestTab,
    openMqttRequestEditTab,
    openCreateMqttRequestTab,
    openGraphqlRequestEditTab,
    openCreateGraphqlRequestTab,
    openDuplicateRequestScratch,
    openResponseExampleTab,
    openGrpcResponseExampleTab,
    openWsResponseExampleTab,
    openMqttResponseExampleTab,
  };
}
