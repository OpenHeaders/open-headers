/**
 * What stands in the way of a gRPC request's definition, as the Service
 * definition tab's card and the method list's band say it — one reading
 * for both.
 *
 * A linked spec: an import none of its files answers is said first, as
 * the import; a file that does not read next, by its name; then a name
 * nothing declares. A spec that is gone from the workspace is its own
 * sentence. The server's own answer: why the last ask gave nothing, and,
 * of an answer that stands, the names the server kept back.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { GrpcDefinitionCacheEntry } from './grpc-definition-cache';
import { reflectionFailureText } from './grpc-reflection-copy';
import type { GrpcMethodDerivation } from './method-selector';
import type { GrpcDefinitionState } from './useGrpcDefinition';
import type { GrpcSpecBinding } from './useGrpcSpecBinding';

export interface GrpcDefinitionFaultSaid {
  sentence: string;
  details: string[];
}

/** What a linked spec's text leaves unresolved; null for one that reads whole. */
export function grpcSpecFault(derivation: GrpcMethodDerivation | null, t: Translate): GrpcDefinitionFaultSaid | null {
  if (derivation === null) return null;
  const imports = derivation.issues.filter((issue) => issue.kind === 'missing-import');
  if (imports.length > 0) {
    return {
      sentence: t('workbench.editors.grpc.definition.fault.imports'),
      details: imports.map((issue) =>
        t('workbench.editors.grpc.definition.fault.importDetail', { path: issue.reference }),
      ),
    };
  }
  if (derivation.parseFailures.length > 0) {
    return {
      sentence: t('workbench.editors.grpc.definition.fault.unreadable'),
      details: derivation.parseFailures.map((failure) =>
        t('workbench.editors.grpc.spec.parseFailure', { path: failure.path, message: failure.message }),
      ),
    };
  }
  if (derivation.issues.length > 0) {
    return {
      sentence: t('workbench.editors.grpc.definition.fault.names'),
      details: derivation.issues.map((issue) =>
        t('workbench.editors.grpc.spec.issue', { kind: issue.kind, reference: issue.reference }),
      ),
    };
  }
  return null;
}

/** What the server's own answer leaves out; null for an answer that is whole, and before any ask. */
function grpcReflectionFault(
  state: GrpcDefinitionState,
  kept: GrpcDefinitionCacheEntry | null,
  t: Translate,
): GrpcDefinitionFaultSaid | null {
  if (state.failure !== null) {
    return {
      sentence: t('workbench.editors.grpc.definition.fault.reflection'),
      details: [reflectionFailureText(state.failure, t)],
    };
  }
  const refused = kept?.definition.refused ?? [];
  if (refused.length === 0) return null;
  return {
    sentence: t('workbench.editors.grpc.definition.fault.refused'),
    details: refused.map((name) =>
      t('workbench.editors.grpc.definition.refusedName', { name: name.name, message: name.message, code: name.code }),
    ),
  };
}

/** The fault of the source that stands: the linked spec's, or the server's own answer's. */
export function grpcDefinitionFault(
  state: GrpcDefinitionState,
  spec: GrpcSpecBinding,
  t: Translate,
): GrpcDefinitionFaultSaid | null {
  if (state.choice !== 'spec') return grpcReflectionFault(state, state.kept, t);
  if (spec.linkedSpec === null) {
    return { sentence: t('workbench.editors.request.definition.specMissing'), details: [] };
  }
  return grpcSpecFault(spec.derivation, t);
}
