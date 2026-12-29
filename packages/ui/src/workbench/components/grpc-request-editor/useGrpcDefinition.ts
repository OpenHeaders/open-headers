/**
 * useGrpcDefinition — the request's definition in one hook: which of
 * its two sources stands, the method derivation over it, and the
 * reflection plane.
 *
 * The source is the saved request's own fact: a linked Protobuf spec
 * stands; a request that links none is defined by what its server
 * answered under reflection, kept on THIS device (the local plane,
 * `grpc-definition-cache.ts` — never synced, never written into the
 * workspace). The kept answer outlives a link: unlinking brings it
 * back as it was.
 *
 * `reflect(place, sendId)` asks the server through `reflectGrpcServer`
 * — the live draft, prepared from the call's own setup (address,
 * settings, metadata, credential, TLS, proxy) and riding the PLACE the
 * call resolved, handed in at the press; a press that can be stopped
 * hands its id along. It resolves with what the ask kept, so a press
 * that asks and then calls writes the call from this very answer. An
 * answer replaces the kept one
 * with its stamp and the address as written; a failure leaves the kept
 * one standing and is told by kind, for as long as the request writes
 * the address it was asked at.
 */

import type { ExecutionPlaceTarget } from '@openheaders/core/bridge';
import type {
  ExecutedGrpcReflection,
  GrpcReflectedFile,
  GrpcReflectionFailure,
  GrpcRequest,
} from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCallback, useMemo, useState } from 'react';
import { type GrpcDraft, grpcDraftEntity } from './draft';
import { type GrpcDefinitionCacheEntry, writeGrpcDefinitionCache } from './grpc-definition-cache';
import { deriveGrpcMethodsFrom, type GrpcMethodDerivation } from './method-selector';
import { useGrpcKeptDefinition } from './useGrpcKeptDefinition';
import type { GrpcSpecBinding } from './useGrpcSpecBinding';

export type GrpcDefinitionSourceChoice = 'reflection' | 'spec';

/** One ask, settled: the entry it kept, or why it kept none. Both are
 *  null where nothing was asked — no workspace to keep an answer under. */
export interface GrpcReflectionOutcome {
  readonly kept: GrpcDefinitionCacheEntry | null;
  readonly failure: GrpcReflectionFailure | null;
}

export interface GrpcDefinitionState {
  /** The source the definition resolves from — `spec` while the request links one. */
  readonly choice: GrpcDefinitionSourceChoice;
  /** The standing source's derivation; null where it holds nothing yet. */
  readonly derivation: GrpcMethodDerivation | null;
  /** What this device keeps of the request's server, whichever source stands. */
  readonly kept: GrpcDefinitionCacheEntry | null;
  /** The files a call carries — the kept ones, only while reflection is the source. */
  readonly reflectedFiles: GrpcReflectedFile[] | undefined;
  /** An ask is out. */
  readonly reflecting: boolean;
  /** Why the last ask gave no definition — said of the address it was
   *  asked at, while reflection is the source: null after an answer,
   *  before any ask, once the request writes another address, and
   *  while a linked spec stands. */
  readonly failure: GrpcReflectionFailure | null;
  /** Ask the server (again) through the call's place, under the
   *  press's Stop id where it has one. */
  readonly reflect: (executionPlace: ExecutionPlaceTarget | null, sendId?: string) => Promise<GrpcReflectionOutcome>;
}

interface UseGrpcDefinitionArgs {
  entity: GrpcRequest;
  draft: GrpcDraft;
  workspaceId: string | null;
  /** The spec binding — its linked spec is the other source. */
  spec: GrpcSpecBinding;
  /** The ask's channel — handed in by the request's tab, which offers
   *  an ask only where it offers the call. */
  reflectGrpc: (input: {
    draft: GrpcRequest;
    sendId?: string;
    executionPlace?: ExecutionPlaceTarget;
  }) => Promise<ExecutedGrpcReflection | null>;
}

export function useGrpcDefinition({
  entity,
  draft,
  workspaceId,
  spec,
  reflectGrpc,
}: UseGrpcDefinitionArgs): GrpcDefinitionState {
  const t = useT();
  const kept = useGrpcKeptDefinition(workspaceId, entity.uid);
  const [reflecting, setReflecting] = useState(false);
  // The last ask's failure with the address it was asked at.
  const [failed, setFailed] = useState<{ failure: GrpcReflectionFailure; url: string } | null>(null);

  const choice: GrpcDefinitionSourceChoice = draft.specLink !== undefined ? 'spec' : 'reflection';
  const reflected = useMemo(
    () => (kept === null ? null : deriveGrpcMethodsFrom({ kind: 'descriptors', files: kept.definition.files })),
    [kept],
  );

  const reflect = useCallback<GrpcDefinitionState['reflect']>(
    async (executionPlace, sendId) => {
      if (workspaceId === null) return { kept: null, failure: null };
      setReflecting(true);
      const reflection = await reflectGrpc({
        draft: grpcDraftEntity(entity, draft),
        ...(sendId !== undefined ? { sendId } : {}),
        ...(executionPlace !== null ? { executionPlace } : {}),
      });
      const failure: GrpcReflectionFailure | null =
        reflection === null
          ? { kind: 'failed', message: t('workbench.editors.grpc.definition.failure.noAnswer') }
          : reflection.failure;
      let answered: GrpcDefinitionCacheEntry | null = null;
      if (reflection !== null && reflection.definition !== null) {
        answered = { fetchedAt: new Date().toISOString(), url: draft.url, definition: reflection.definition };
        await writeGrpcDefinitionCache(workspaceId, entity.uid, answered);
      }
      setFailed(failure === null ? null : { failure, url: draft.url });
      setReflecting(false);
      return { kept: answered, failure };
    },
    [entity, draft, workspaceId, reflectGrpc, t],
  );

  return {
    choice,
    derivation: choice === 'spec' ? spec.derivation : reflected,
    kept,
    reflectedFiles: choice === 'reflection' && kept !== null ? kept.definition.files : undefined,
    reflecting,
    failure: choice === 'reflection' && failed !== null && failed.url === draft.url ? failed.failure : null,
    reflect,
  };
}
