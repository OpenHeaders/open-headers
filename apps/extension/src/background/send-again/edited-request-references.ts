/**
 * The references of a request changed by hand, filled in as a Send fills
 * them: against the active workspace's scopes — its variables, the active
 * environment, the vault, live and dynamic values — and no collection's,
 * since a copy belongs to none.
 *
 * A reference no scope answers goes out as written and is named. A secret
 * manager that hands no value over refuses the send, and so does a one-time
 * code used already inside its window: each with the line a Send says it in.
 * In a workspace this device has not trusted yet nothing the device keeps
 * secret is read, as for a held send.
 *
 * Only the request's own texts are filled (`fillEditedRequestTexts`). Nothing
 * else of a Send comes with it: no auth, no added header, no address written
 * over.
 */

import { holdLookups } from '@openheaders/core/arrival-trust';
import { type EditedRequest, editedRequestTexts, fillEditedRequestTexts } from '@openheaders/core/request-lifecycle';
import type { SentAsWrittenReference } from '@openheaders/core/types';
import {
  collectTemplateVariableNames,
  collectUnresolvedReferences,
  resolveTemplate,
  type UnresolvedReferences,
} from '@openheaders/core/variables';
import { readLeafHeld } from '@openheaders/oracle/live/request-exec/leaf-hold';
import { unresolvedRequestMessage } from '@openheaders/oracle/live/request-exec/resolve-request';
import { lookupsOf } from '@openheaders/oracle/live/request-exec/script-scope';
import {
  createTotpUsageTracker,
  recordTotpUsages,
  totpCooldownRefusal,
} from '@openheaders/oracle/live/request-exec/totp-usage';
import {
  batchRefusesSend,
  sentAsWrittenOf,
  type TookReference,
  underHeldHint,
} from '@openheaders/oracle/live/request-exec/unresolved-references';
import { buildResolver } from '../modules/request-executor/scope';
import { getActiveWorkspaceId } from '../modules/workspace/workspace-store';

export type FilledReferences =
  | {
      /** The request with every reference a scope answers filled in. */
      readonly request: EditedRequest;
      /** The references that went out as written; absent when every one was filled. */
      readonly sentAsWritten?: SentAsWrittenReference[];
      /** The request went out: its one-time codes are used. */
      readonly sent: () => void;
    }
  /** The references keep the request from being sent, in the line a Send says it in. */
  | { readonly refusal: string };

export type FillReferences = (edited: EditedRequest) => Promise<FilledReferences>;

export const fillReferences: FillReferences = async (edited) => {
  // A copy is no leaf of a collection: only a workspace held whole holds it back.
  const held = await readLeafHeld(null, undefined);
  const secretNames = collectTemplateVariableNames(editedRequestTexts(edited));
  const { resolver, context: scope } = await buildResolver(undefined, undefined, secretNames, undefined, held);
  const hold = held ? holdLookups(lookupsOf(resolver, {})) : null;
  const lookups = hold ?? lookupsOf(resolver, {});
  const took: TookReference | undefined =
    hold === null ? undefined : (error) => hold.took(error.namespace, error.variableName);

  const totp = createTotpUsageTracker(scope.vault);
  const unresolved: UnresolvedReferences = new Map();
  const request = fillEditedRequestTexts(edited, (text) => {
    const filled = resolveTemplate(text, lookups.flat, lookups.scoped);
    totp.observe(filled.variables);
    collectUnresolvedReferences(filled.errors, unresolved);
    return filled.result;
  });

  const errors = [...unresolved.values()];
  if (batchRefusesSend(errors)) {
    return { refusal: unresolvedRequestMessage(took === undefined ? errors : underHeldHint(errors, took)) };
  }
  const codes = totp.used;
  const codeUsed = codes.length === 0 ? null : totpCooldownRefusal(getActiveWorkspaceId(), codes);
  if (codeUsed !== null) return { refusal: codeUsed };

  return {
    request,
    ...(errors.length > 0 ? { sentAsWritten: sentAsWrittenOf(errors, took) } : {}),
    sent: () => {
      if (codes.length > 0) recordTotpUsages(getActiveWorkspaceId(), codes);
    },
  };
};
