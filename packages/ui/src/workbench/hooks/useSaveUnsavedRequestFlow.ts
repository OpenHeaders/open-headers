/**
 * useSaveUnsavedRequestFlow — Save on a gRPC, WebSocket, MQTT or GraphQL
 * request no collection holds yet (`unsaved-request.ts`).
 *
 * The editor hands over the request as its form stands; the "Save to
 * collection" window asks its name and its place, and the request is
 * written there under the uid its tab opened with. The tab is not
 * swapped: its editor goes on over the saved request, so a session open
 * at the Save stays open, and the tab lets go of its own copy once the
 * workspace shows the request.
 */

import type { Collection } from '@openheaders/core/types';
import { toFolderName } from '@openheaders/core/utils';
import { applyGraphqlRequestCreate } from '@openheaders/ui/shared/sync/graphql-request-write-client';
import { applyGrpcRequestCreate } from '@openheaders/ui/shared/sync/grpc-request-write-client';
import { applyMqttRequestCreate } from '@openheaders/ui/shared/sync/mqtt-request-write-client';
import { applyWebSocketRequestCreate } from '@openheaders/ui/shared/sync/websocket-request-write-client';
import { useCallback, useState } from 'react';
import type { UnsavedRequest, WorkbenchTab } from '../types';
import { unsavedRequestAs } from '../unsaved-request';
import { resolveContextParentPath } from './tab-openers/shared';

interface UseSaveUnsavedRequestFlowOptions {
  /** Request collections — a picked collection's path is read off them. */
  requestCollections: readonly Collection[];
  workspaceId: string | null;
  /** Surface attribution carried on the write. */
  surfaceId: string;
  updateTab: (tabId: string, updates: Partial<WorkbenchTab>) => void;
}

export interface SaveUnsavedRequestFlowApi {
  saveModalOpen: boolean;
  saveModalEntityName: string;
  handleSave: (tabId: string, unsaved: UnsavedRequest) => void;
  handleSaveModalConfirm: (params: { name: string; collectionId: string; folderPath?: string }) => Promise<void>;
  closeSaveModal: () => void;
}

async function writeRequest(
  unsaved: UnsavedRequest,
  opts: { workspaceId: string; surfaceId: string },
): Promise<boolean> {
  switch (unsaved.kind) {
    case 'grpc':
      return (await applyGrpcRequestCreate(unsaved.request, opts)).ok;
    case 'websocket':
      return (await applyWebSocketRequestCreate(unsaved.request, opts)).ok;
    case 'mqtt':
      return (await applyMqttRequestCreate(unsaved.request, opts)).ok;
    case 'graphql':
      return (await applyGraphqlRequestCreate(unsaved.request, opts)).ok;
  }
}

export function useSaveUnsavedRequestFlow({
  requestCollections,
  workspaceId,
  surfaceId,
  updateTab,
}: UseSaveUnsavedRequestFlowOptions): SaveUnsavedRequestFlowApi {
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [pending, setPending] = useState<{ tabId: string; unsaved: UnsavedRequest } | null>(null);

  const handleSave = useCallback((tabId: string, unsaved: UnsavedRequest) => {
    setPending({ tabId, unsaved });
    setSaveModalOpen(true);
  }, []);

  const handleSaveModalConfirm = useCallback(
    async (params: { name: string; collectionId: string; folderPath?: string }) => {
      const parentPath = resolveContextParentPath(params, requestCollections);
      if (pending === null || workspaceId === null || parentPath === undefined) return;
      const { tabId, unsaved } = pending;
      const path = `${parentPath}/${toFolderName(params.name, unsaved.request.uid)}`;
      const written = await writeRequest(unsavedRequestAs(unsaved, params.name, path), { workspaceId, surfaceId });
      if (written) updateTab(tabId, { label: params.name });
      setSaveModalOpen(false);
      setPending(null);
    },
    [pending, requestCollections, workspaceId, surfaceId, updateTab],
  );

  const closeSaveModal = useCallback(() => setSaveModalOpen(false), []);

  return {
    saveModalOpen,
    saveModalEntityName: pending?.unsaved.request.name ?? '',
    handleSave,
    handleSaveModalConfirm,
    closeSaveModal,
  };
}
