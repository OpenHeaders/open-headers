/**
 * A running mock in words: the address a caller uses, and the one
 * sentence each refusal reads as. The engine answers facts
 * (`MockStartAnswer`, `MockRiderAnswer`); this is where a surface words
 * them.
 */

import type { MockReadRefusalWire, RunningMockWire } from '@openheaders/core/bridge';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { formatBytes } from '../request-editor/response/response-format';
import type { MockRunAct, MockRunFailure } from './use-mock-run';

/** The first address that answers, as a caller writes it — an IPv6 literal in its brackets. */
export function runningMockAddress(running: Pick<RunningMockWire, 'addresses' | 'port'>): string | null {
  const [host] = running.addresses;
  if (host === undefined) return null;
  return `http://${host.includes(':') ? `[${host}]` : host}:${running.port}`;
}

/** Whether Start on another port answers this refusal: something else holds the mock's own. */
export function isPortHeld(failure: MockRunFailure | null): boolean {
  return failure?.reason === 'bind-refused' && failure.refusal.reason === 'port-in-use';
}

export function mockRunFailureSentence(failure: MockRunFailure, t: Translate): string {
  switch (failure.reason) {
    case 'bind-refused': {
      const { reason, port, heldBy, code } = failure.refusal;
      if (reason === 'port-in-use') {
        return heldBy === null
          ? t('workbench.editors.mock.run.portInUse', { port })
          : t('workbench.editors.mock.run.portInUseByMock', { port, name: heldBy.name });
      }
      if (reason === 'port-not-allowed') return t('workbench.editors.mock.run.portNotAllowed', { port });
      return code === null
        ? t('workbench.editors.mock.run.bindFailed', { port })
        : t('workbench.editors.mock.run.bindFailedCode', { port, code });
    }
    case 'no-mock':
      return t('workbench.editors.mock.run.noMock');
    case 'no-place':
      return t('workbench.editors.mock.run.noPlace');
    case 'too-large':
      return t('workbench.editors.mock.run.tooLarge', {
        size: formatBytes(failure.bytes),
        max: formatBytes(failure.maxBytes),
      });
    case 'place-unreachable':
      return t('workbench.editors.mock.run.unreachable');
    case 'place-refused':
      return t('workbench.editors.mock.run.refused', { error: failure.error });
    case 'failed':
      return actFailedSentence(failure.act, t);
  }
}

function actFailedSentence(act: MockRunAct, t: Translate): string {
  switch (act) {
    case 'start':
      return t('workbench.editors.mock.run.startFailed');
    case 'stop':
      return t('workbench.editors.mock.run.stopFailed');
    case 'update':
      return t('workbench.editors.mock.run.updateFailed');
    case 'refresh':
      return t('workbench.editors.mock.run.refreshFailed');
    case 'clear':
      return t('workbench.editors.mock.run.clearFailed');
  }
}

/** Why the list of what runs could not be read, in the same words a call's refusal has. */
export function mockReadRefusalSentence(refused: MockReadRefusalWire, t: Translate): string {
  return mockRunFailureSentence({ success: false, ...refused }, t);
}
