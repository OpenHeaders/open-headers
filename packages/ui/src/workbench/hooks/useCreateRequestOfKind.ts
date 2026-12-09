/**
 * useCreateRequestOfKind — a request started from a "+" that names no
 * place (the tab strip's, the editor's empty state).
 *
 * An HTTP request opens as an unsaved draft and picks its destination
 * in the save modal; every other kind is born persisted, so it needs a
 * home up front — the workspace's first request collection, made on the
 * spot where there is none yet. The fresh collection's `path` is handed
 * through directly because the openers' own collection list is still a
 * render behind. A kind the "+" does not hold is quiet here too:
 * nothing is written.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useCallback } from 'react';
import type { RequestKind } from '../request-kind-menu';
import type { useTabOpeners } from './useTabOpeners';

type Openers = ReturnType<typeof useTabOpeners>;
type RequestsApi = ReturnType<typeof useRequests>;

interface UseCreateRequestOfKindArgs
  extends Pick<
    Openers,
    | 'openCreateRequestTab'
    | 'openCreateGrpcRequestTab'
    | 'openCreateWebSocketRequestTab'
    | 'openCreateMqttRequestTab'
    | 'openCreateGraphqlRequestTab'
  > {
  /** Whether the "+" holds a kind: the shell's own create answers the same before it writes. */
  offersRequestKind: (kind: RequestKind) => boolean;
  requestCollections: RequestsApi['collections'];
  createRequestCollection: RequestsApi['createCollection'];
}

export function useCreateRequestOfKind({
  offersRequestKind,
  openCreateRequestTab,
  openCreateGrpcRequestTab,
  openCreateWebSocketRequestTab,
  openCreateMqttRequestTab,
  openCreateGraphqlRequestTab,
  requestCollections,
  createRequestCollection,
}: UseCreateRequestOfKindArgs): (kind: RequestKind) => void {
  const t = useT();

  return useCallback(
    (kind: RequestKind) => {
      if (!offersRequestKind(kind)) return;
      if (kind === 'http') {
        openCreateRequestTab();
        return;
      }
      const openIn = (context: { collectionId?: string; folderPath?: string }) => {
        if (kind === 'grpc') openCreateGrpcRequestTab(context);
        else if (kind === 'mqtt') openCreateMqttRequestTab(context);
        else if (kind === 'graphql') openCreateGraphqlRequestTab(context);
        else openCreateWebSocketRequestTab({ ...context, flavor: kind === 'socketio' ? 'socketio' : 'raw' });
      };
      const existing = requestCollections[0];
      if (existing) {
        openIn({ collectionId: existing.uid });
        return;
      }
      void createRequestCollection(t('shared.defaults.newRequestsCollection')).then((created) => {
        if (created) openIn({ folderPath: created.path });
      });
    },
    [
      offersRequestKind,
      openCreateRequestTab,
      openCreateGrpcRequestTab,
      openCreateWebSocketRequestTab,
      openCreateMqttRequestTab,
      openCreateGraphqlRequestTab,
      requestCollections,
      createRequestCollection,
      t,
    ],
  );
}
