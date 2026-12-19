/**
 * useMockWrites — what the Mocks section writes: a mock made, renamed,
 * duplicated and deleted. Each goes to the workspace the sidebar shows
 * and says so in a toast where it did not land.
 *
 * The functions are made at every render: the list that carries them
 * reaches the newest through its door.
 *
 * `mayWrite` holds the answers the view read of the person's standing:
 * each write is made only where its own is yes.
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
import type { RowOffers } from '../../../offers/row-offers';

export interface MockWrites {
  createMock: (name: string) => Promise<Mock | null>;
  renameMock: (uid: string, name: string) => Promise<void>;
  duplicateMock: (uid: string) => Promise<void>;
  deleteMock: (uid: string) => Promise<void>;
}

/** A mock's row writes as the rows are offered them, and the create beside them. */
export type MockWriteOffers = RowOffers['mocks'] & { readonly create: boolean };

export function useMockWrites(workspaceId: string | null, mayWrite: MockWriteOffers): MockWrites {
  const { message } = App.useApp();
  const t = useT();

  return {
    createMock: async (name) => {
      if (!workspaceId || !mayWrite.create) return null;
      const result = await applyMockCreate({ name }, { workspaceId, surfaceId: 'workbench' });
      return result.ok ? result.mock : null;
    },
    renameMock: async (uid, name) => {
      if (!workspaceId || !mayWrite.rename) return;
      const result = await applyMockUpdate(uid, { name }, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.renameMockFailed'));
    },
    duplicateMock: async (uid) => {
      if (!workspaceId || !mayWrite.duplicate) return;
      const result = await applyMockDuplicate(uid, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.duplicateMockFailed'));
    },
    deleteMock: async (uid) => {
      if (!workspaceId || !mayWrite.remove) return;
      const result = await applyMockDelete(uid, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.deleteMockFailed'));
    },
  };
}
