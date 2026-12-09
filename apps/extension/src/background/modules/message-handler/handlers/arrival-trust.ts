/**
 * The `oh.arrivalTrust.*` routes on the browser host — a person's change
 * to what this browser holds back of a workspace, asked from one of the
 * extension's own pages (the router drops every other sender) and
 * answered by the oracle's one answerer.
 */

import { ARRIVAL_TRUST_RPC_TYPES, answerArrivalTrustRpc } from '@openheaders/oracle/rpc';
import type { HandlerMap, MessageHandler } from '../types';

export const arrivalTrustHandlers: HandlerMap = Object.fromEntries(
  ARRIVAL_TRUST_RPC_TYPES.map((type): [string, MessageHandler] => [
    type,
    ({ message, respond }) => {
      void answerArrivalTrustRpc(type, message).then(respond);
      return true;
    },
  ]),
);
