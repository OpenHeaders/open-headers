/**
 * useCreateRequestOfKind — a request started from a "+" that names no
 * place (the tab strip's, the editor's empty state, the sidebar's own).
 *
 * Every kind opens as a new tab that holds the request and writes
 * nothing: it is sent as it stands, and its Save asks where it goes.
 * So the road is everyone's, and no collection is made for it.
 */

import { useCallback } from 'react';
import type { RequestKind } from '../request-kind-menu';
import type { useTabOpeners } from './useTabOpeners';

type Openers = ReturnType<typeof useTabOpeners>;

type UseCreateRequestOfKindArgs = Pick<
  Openers,
  | 'openCreateRequestTab'
  | 'openCreateGrpcRequestTab'
  | 'openCreateWebSocketRequestTab'
  | 'openCreateMqttRequestTab'
  | 'openCreateGraphqlRequestTab'
>;

export function useCreateRequestOfKind({
  openCreateRequestTab,
  openCreateGrpcRequestTab,
  openCreateWebSocketRequestTab,
  openCreateMqttRequestTab,
  openCreateGraphqlRequestTab,
}: UseCreateRequestOfKindArgs): (kind: RequestKind) => void {
  return useCallback(
    (kind: RequestKind) => {
      if (kind === 'http') openCreateRequestTab();
      else if (kind === 'grpc') openCreateGrpcRequestTab();
      else if (kind === 'mqtt') openCreateMqttRequestTab();
      else if (kind === 'graphql') openCreateGraphqlRequestTab();
      else openCreateWebSocketRequestTab({ flavor: kind === 'socketio' ? 'socketio' : 'raw' });
    },
    [
      openCreateRequestTab,
      openCreateGrpcRequestTab,
      openCreateWebSocketRequestTab,
      openCreateMqttRequestTab,
      openCreateGraphqlRequestTab,
    ],
  );
}
