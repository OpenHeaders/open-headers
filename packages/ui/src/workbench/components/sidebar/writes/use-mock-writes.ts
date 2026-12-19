/**
 * useMockWrites — what the Mocks section writes: a mock made, renamed,
 * duplicated and deleted. Each goes to the workspace the sidebar shows
 * and says so in a toast where it did not land.
 *
 * The functions are made at every render: the list that carries them
 * reaches the newest through its door.
 */

import type { Mock } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  applyMockCreate,
  applyMockDelete,
  applyMockDuplicate,
  applyMockUpdate,
} from '@openheaders/ui/shared/sync/mock-write-client';
import { App } from 'antd';

export interface MockWrites {
  createMock: (name: string) => Promise<Mock | null>;
  renameMock: (uid: string, name: string) => Promise<void>;
  duplicateMock: (uid: string) => Promise<void>;
  deleteMock: (uid: string) => Promise<void>;
}

export function useMockWrites(workspaceId: string | null): MockWrites {
  const { message } = App.useApp();
  const t = useT();

  return {
    createMock: async (name) => {
      if (!workspaceId) return null;
      const result = await applyMockCreate({ name }, { workspaceId, surfaceId: 'workbench' });
      return result.ok ? result.mock : null;
    },
    renameMock: async (uid, name) => {
      if (!workspaceId) return;
      const result = await applyMockUpdate(uid, { name }, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.renameMockFailed'));
    },
    duplicateMock: async (uid) => {
      if (!workspaceId) return;
      const result = await applyMockDuplicate(uid, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.duplicateMockFailed'));
    },
    deleteMock: async (uid) => {
      if (!workspaceId) return;
      const result = await applyMockDelete(uid, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.deleteMockFailed'));
    },
  };
}
