/**
 * The face of a saved response under its request: the "e.g." chip, a row
 * that opens the response's viewer, and its rename, duplicate and delete
 * where they are offered. One face for the four kinds of exchange a
 * response is saved from; each kind has its own writes.
 */

import {
  GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE,
  MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE,
  RESPONSE_EXAMPLE_ENTITY_TYPE,
  WS_RESPONSE_EXAMPLE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { exampleTag } from '../../icons';
import { offeredRowWrites } from '../../offered-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import type { ExampleFacts, ExampleFamily, RequestsRow } from './request-rows';
import type { RequestsFaceContext } from './requests-context';

interface ExampleVerbs {
  entityType: string;
  open: (uid: string, name: string, requestUid: string) => void;
  rename: (uid: string, name: string) => unknown;
  duplicate: (uid: string) => unknown;
  remove: (uid: string) => unknown;
}

function verbsOf(family: ExampleFamily, act: RequestsFaceContext['act']): ExampleVerbs {
  switch (family) {
    case 'http':
      return {
        entityType: RESPONSE_EXAMPLE_ENTITY_TYPE,
        open: (uid, name, requestUid) => act.onSelectResponseExample?.(uid, name, requestUid),
        rename: act.renameResponseExample,
        duplicate: act.duplicateResponseExample,
        remove: act.deleteResponseExample,
      };
    case 'grpc':
      return {
        entityType: GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE,
        open: (uid, name, requestUid) => act.onSelectGrpcResponseExample?.(uid, name, requestUid),
        rename: act.renameGrpcResponseExample,
        duplicate: act.duplicateGrpcResponseExample,
        remove: act.deleteGrpcResponseExample,
      };
    case 'websocket':
      return {
        entityType: WS_RESPONSE_EXAMPLE_ENTITY_TYPE,
        open: (uid, name, requestUid) => act.onSelectWsResponseExample?.(uid, name, requestUid),
        rename: act.renameWsResponseExample,
        duplicate: act.duplicateWsResponseExample,
        remove: act.deleteWsResponseExample,
      };
    case 'mqtt':
      return {
        entityType: MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE,
        open: (uid, name, requestUid) => act.onSelectMqttResponseExample?.(uid, name, requestUid),
        rename: act.renameMqttResponseExample,
        duplicate: act.duplicateMqttResponseExample,
        remove: act.deleteMqttResponseExample,
      };
  }
}

export function requestExampleFace(row: RequestsRow, facts: ExampleFacts, ctx: RequestsFaceContext): TreeNode {
  const { act } = ctx;
  const { uid } = facts;
  const name = row.label;
  const verbs = verbsOf(facts.family, act);
  return {
    ...placeOf(row),
    icon: exampleTag(),
    canAddChild: false,
    onOpen: () => verbs.open(uid, name, facts.requestUid),
    ...offeredRowWrites(ctx.offers.example, {
      onRename: async (next: string) => {
        void verbs.rename(uid, next);
      },
      onDelete: () =>
        act.confirmDelete(name, () => {
          void verbs.remove(uid);
        }),
    }),
    ...(ctx.offers.example.duplicate
      ? {
          onDuplicate: () => {
            void verbs.duplicate(uid);
          },
        }
      : {}),
    awareness: { entityType: verbs.entityType, entityId: uid },
  };
}
