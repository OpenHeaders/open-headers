/**
 * useExampleWrites — what a saved response's row writes: its rename, its
 * duplicate and its delete, for each of the four kinds a request tree
 * lists (HTTP, gRPC, WebSocket, MQTT). Each write goes to the workspace
 * the sidebar shows and says so in a toast where it did not land.
 *
 * The functions are made at every render: the tree that carries them
 * reaches the newest through its door.
 *
 * `mayWrite` holds the answers the view read of the person's standing:
 * each write is made only where its own is yes.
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
import type { RowOffers } from '../../../offers/row-offers';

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

export function useExampleWrites(
  workspaceId: string | null,
  mayWrite: RowOffers['requests']['example'],
): ExampleWrites {
  const { message } = App.useApp();
  const t = useT();

  const write = async (
    held: boolean,
    apply: (options: WriteOptions) => Promise<{ ok: boolean }>,
    failed: MessageKey,
  ) => {
    if (!workspaceId || !held) return;
    const result = await apply({ workspaceId, surfaceId: 'workbench' });
    if (!result.ok) void message.error(t(failed));
  };
  const rename = (apply: (options: WriteOptions) => Promise<{ ok: boolean }>) =>
    write(mayWrite.rename, apply, RENAME_FAILED);
  const duplicate = (apply: (options: WriteOptions) => Promise<{ ok: boolean }>) =>
    write(mayWrite.duplicate, apply, DUPLICATE_FAILED);
  const remove = (apply: (options: WriteOptions) => Promise<{ ok: boolean }>) =>
    write(mayWrite.remove, apply, DELETE_FAILED);

  return {
    renameResponseExample: (uid, name) => rename((o) => applyResponseExampleRename(uid, name, o)),
    duplicateResponseExample: (uid) => duplicate((o) => applyResponseExampleDuplicate(uid, o)),
    deleteResponseExample: (uid) => remove((o) => applyResponseExampleDelete(uid, o)),
    renameGrpcResponseExample: (uid, name) => rename((o) => applyGrpcResponseExampleRename(uid, name, o)),
    duplicateGrpcResponseExample: (uid) => duplicate((o) => applyGrpcResponseExampleDuplicate(uid, o)),
    deleteGrpcResponseExample: (uid) => remove((o) => applyGrpcResponseExampleDelete(uid, o)),
    renameWsResponseExample: (uid, name) => rename((o) => applyWsResponseExampleRename(uid, name, o)),
    duplicateWsResponseExample: (uid) => duplicate((o) => applyWsResponseExampleDuplicate(uid, o)),
    deleteWsResponseExample: (uid) => remove((o) => applyWsResponseExampleDelete(uid, o)),
    renameMqttResponseExample: (uid, name) => rename((o) => applyMqttResponseExampleRename(uid, name, o)),
    duplicateMqttResponseExample: (uid) => duplicate((o) => applyMqttResponseExampleDuplicate(uid, o)),
    deleteMqttResponseExample: (uid) => remove((o) => applyMqttResponseExampleDelete(uid, o)),
  };
}
