/**
 * Why an ask of the server gave no definition, as the window says it.
 * The engine hands a failure by KIND with the server's own words
 * (`GrpcReflectionFailure`); the sentence is written here, in the
 * reader's language. One kind is no sentence of ours: a failure a call
 * to the same address would also have (an unreachable target, a refused
 * credential, an elapsed deadline) prints the call's own sentence, with
 * its advice.
 */

import type { GrpcReflectionFailure } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { formatBytes } from '../request-editor/response/response-format';

export function reflectionFailureText(failure: GrpcReflectionFailure, t: Translate): string {
  switch (failure.kind) {
    case 'unavailable':
      return t('workbench.editors.grpc.definition.failure.unavailable');
    case 'refused':
      if (failure.code === null) return t('workbench.editors.grpc.definition.failure.refusedNoStatus');
      return failure.message !== undefined && failure.message !== ''
        ? t('workbench.editors.grpc.definition.failure.refused', { message: failure.message, code: failure.code })
        : t('workbench.editors.grpc.definition.failure.refusedNoMessage', { code: failure.code });
    case 'failed':
      return failure.advice !== undefined ? `${failure.message} ${failure.advice}` : failure.message;
    case 'unreadable':
      return failure.file !== undefined
        ? t('workbench.editors.grpc.definition.failure.unreadableFile', {
            file: failure.file,
            message: failure.message,
          })
        : t('workbench.editors.grpc.definition.failure.unreadable', { message: failure.message });
    case 'incomplete':
      return t('workbench.editors.grpc.definition.failure.incomplete');
    case 'too-large':
      return t('workbench.editors.grpc.definition.failure.tooLarge', { size: formatBytes(failure.capBytes) });
    case 'stopped':
      return t('workbench.editors.grpc.definition.failure.stopped');
  }
}
