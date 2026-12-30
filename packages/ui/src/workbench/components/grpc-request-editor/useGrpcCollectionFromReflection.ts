/**
 * useGrpcCollectionFromReflection — Generate Collection for a request
 * its server defines: one press makes a collection of every method the
 * server answered with, and opens the first.
 *
 * The collection is named by the address the answer came from (the
 * request's own name where that address is written as a reference) and
 * arrives, held until trusted, as one made from a spec does. A literal
 * address becomes the collection's `baseUrl` variable and every request
 * writes `{{baseUrl}}`; an address already written as a reference, or a
 * variable that did not land, leaves each request writing the address
 * as it stood. No spec stands behind these requests, so each is handed
 * the server's answer on this device (the local plane) under the
 * address it writes: it opens with its method resolved and asks nobody.
 * On another device a request asks its server at its first Invoke.
 */

import type { Variable } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { App } from 'antd';
import { useCallback, useState } from 'react';
import { landProtoCollectionPlan } from '../specs/land-proto-collection';
import { buildReflectedCollectionPlan } from '../specs/proto-collection-plan';
import { writeGrpcDefinitionCache } from './grpc-definition-cache';
import type { GrpcDefinitionState } from './useGrpcDefinition';

/** The collection variable a generated collection holds its server's address in. */
const ADDRESS_VARIABLE = 'baseUrl';

interface UseGrpcCollectionFromReflectionArgs {
  /** The request's name — the collection's, where the address is written as a reference. */
  requestName: string;
  /** The lock the server is reached under. */
  tls: boolean;
  definition: GrpcDefinitionState;
  workspaceId: string | null;
  /** The caller's answer: nothing is offered or written without it. */
  mayGenerate: boolean;
  /** Opens a generated request's tab — the first method's, once the collection is made. */
  onOpenGrpcRequest?: (uid: string, name: string) => void;
}

export interface GrpcCollectionFromReflection {
  /** Makes the collection — null where there is nothing to make it from, or the person may not. */
  readonly generate: (() => void) | null;
  readonly generating: boolean;
}

export function useGrpcCollectionFromReflection({
  requestName,
  tls,
  definition,
  workspaceId,
  mayGenerate,
  onOpenGrpcRequest,
}: UseGrpcCollectionFromReflectionArgs): GrpcCollectionFromReflection {
  const t = useT();
  const { message: toast } = App.useApp();
  const { createCollection, createFolder, createGrpcRequest, setCollectionVariables } = useRequests();
  const [generating, setGenerating] = useState(false);

  const { choice, kept, derivation } = definition;
  const offered =
    mayGenerate &&
    workspaceId !== null &&
    choice === 'reflection' &&
    kept !== null &&
    derivation?.groups.some((group) => group.options.length > 0) === true;

  const run = useCallback(async () => {
    if (!mayGenerate || workspaceId === null || kept === null || derivation === null || generating) return;
    setGenerating(true);
    try {
      const literal = !kept.url.includes('{{');
      const name = literal ? kept.url.trim() : requestName;
      // Made from a server's answer, not by hand: it arrives, held until trusted.
      const collection = await createCollection(name, { arrival: true });
      if (!collection) {
        toast.error(t('workbench.editors.spec.generate.failed'));
        return;
      }
      const variable: Variable = { uid: generateUid(), name: ADDRESS_VARIABLE, value: kept.url, type: 'default' };
      const asVariable = literal && (await setCollectionVariables(collection.uid, [variable]));
      const url = asVariable ? `{{${ADDRESS_VARIABLE}}}` : kept.url;
      const plan = buildReflectedCollectionPlan(derivation, { url, tls });
      const landing = await landProtoCollectionPlan(plan, collection.path, { createFolder, createGrpcRequest });
      await Promise.all(
        landing.requests.map((request) => writeGrpcDefinitionCache(workspaceId, request.uid, { ...kept, url })),
      );
      if (landing.failed > 0) {
        toast.warning(
          t('workbench.editors.spec.generateProto.partial', {
            created: landing.requests.length,
            failed: landing.failed,
          }),
        );
      } else {
        toast.success(
          t('workbench.editors.spec.generate.success', {
            name,
            summary: t('workbench.editors.spec.generateProto.requestsCount', { count: landing.requests.length }),
          }),
        );
      }
      const first = landing.requests[0];
      if (first !== undefined) onOpenGrpcRequest?.(first.uid, first.name);
    } catch (err) {
      toast.error(`${t('workbench.editors.spec.generate.failed')} ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setGenerating(false);
    }
  }, [
    mayGenerate,
    workspaceId,
    kept,
    derivation,
    generating,
    requestName,
    tls,
    createCollection,
    createFolder,
    createGrpcRequest,
    setCollectionVariables,
    onOpenGrpcRequest,
    toast,
    t,
  ]);

  const generate = useCallback(() => void run(), [run]);
  return { generate: offered ? generate : null, generating };
}
