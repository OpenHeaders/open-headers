/**
 * useExampleWrites — what a saved response's row writes: its rename, its
 * duplicate and its delete, for each of the four kinds a request tree
 * lists (HTTP, gRPC, WebSocket, MQTT). Each write goes to the workspace
 * the sidebar shows and says so in a toast where it did not land.
 *
 * The functions are made at every render: the tree that carries them
 * reaches the newest through its door.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  applyGrpcResponseExampleDelete,
  applyGrpcResponseExampleDuplicate,
  applyGrpcResponseExampleRename,
} from '@openheaders/ui/shared/sync/grpc-response-example-write-client';
import {
  applyMqttResponseExampleDelete,
  applyMqttResponseExampleDuplicate,
  applyMqttResponseExampleRename,
} from '@openheaders/ui/shared/sync/mqtt-response-example-write-client';
import {
  applyResponseExampleDelete,
  applyResponseExampleDuplicate,
  applyResponseExampleRename,
} from '@openheaders/ui/shared/sync/response-example-write-client';
import {
  applyWsResponseExampleDelete,
  applyWsResponseExampleDuplicate,
  applyWsResponseExampleRename,
} from '@openheaders/ui/shared/sync/ws-response-example-write-client';
import { App } from 'antd';

interface WriteOptions {
  workspaceId: string;
  surfaceId: string;
}

export interface ExampleWrites {
  renameResponseExample: (uid: string, name: string) => Promise<void>;
  duplicateResponseExample: (uid: string) => Promise<void>;
  deleteResponseExample: (uid: string) => Promise<void>;
  renameGrpcResponseExample: (uid: string, name: string) => Promise<void>;
  duplicateGrpcResponseExample: (uid: string) => Promise<void>;
  deleteGrpcResponseExample: (uid: string) => Promise<void>;
  renameWsResponseExample: (uid: string, name: string) => Promise<void>;
  duplicateWsResponseExample: (uid: string) => Promise<void>;
  deleteWsResponseExample: (uid: string) => Promise<void>;
  renameMqttResponseExample: (uid: string, name: string) => Promise<void>;
  duplicateMqttResponseExample: (uid: string) => Promise<void>;
  deleteMqttResponseExample: (uid: string) => Promise<void>;
}

const RENAME_FAILED: MessageKey = 'workbench.sidebar.toast.renameExampleFailed';
const DUPLICATE_FAILED: MessageKey = 'workbench.sidebar.toast.duplicateExampleFailed';
const DELETE_FAILED: MessageKey = 'workbench.sidebar.toast.deleteExampleFailed';

export function useExampleWrites(workspaceId: string | null): ExampleWrites {
  const { message } = App.useApp();
  const t = useT();

  const write = async (apply: (options: WriteOptions) => Promise<{ ok: boolean }>, failed: MessageKey) => {
    if (!workspaceId) return;
    const result = await apply({ workspaceId, surfaceId: 'workbench' });
    if (!result.ok) void message.error(t(failed));
  };

  return {
    renameResponseExample: (uid, name) => write((o) => applyResponseExampleRename(uid, name, o), RENAME_FAILED),
    duplicateResponseExample: (uid) => write((o) => applyResponseExampleDuplicate(uid, o), DUPLICATE_FAILED),
    deleteResponseExample: (uid) => write((o) => applyResponseExampleDelete(uid, o), DELETE_FAILED),
    renameGrpcResponseExample: (uid, name) => write((o) => applyGrpcResponseExampleRename(uid, name, o), RENAME_FAILED),
    duplicateGrpcResponseExample: (uid) => write((o) => applyGrpcResponseExampleDuplicate(uid, o), DUPLICATE_FAILED),
    deleteGrpcResponseExample: (uid) => write((o) => applyGrpcResponseExampleDelete(uid, o), DELETE_FAILED),
    renameWsResponseExample: (uid, name) => write((o) => applyWsResponseExampleRename(uid, name, o), RENAME_FAILED),
    duplicateWsResponseExample: (uid) => write((o) => applyWsResponseExampleDuplicate(uid, o), DUPLICATE_FAILED),
    deleteWsResponseExample: (uid) => write((o) => applyWsResponseExampleDelete(uid, o), DELETE_FAILED),
    renameMqttResponseExample: (uid, name) => write((o) => applyMqttResponseExampleRename(uid, name, o), RENAME_FAILED),
    duplicateMqttResponseExample: (uid) => write((o) => applyMqttResponseExampleDuplicate(uid, o), DUPLICATE_FAILED),
    deleteMqttResponseExample: (uid) => write((o) => applyMqttResponseExampleDelete(uid, o), DELETE_FAILED),
  };
}
