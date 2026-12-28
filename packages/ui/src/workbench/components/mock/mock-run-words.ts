/**
 * A running mock in words: the one sentence each refusal reads as. The
 * engine answers facts (`MockStartAnswer`, `MockRiderAnswer`); this is
 * where a surface words them.
 *
 * A place is named outright, never through a placeholder: the desktop
 * app, or — `atServer` — the workspace's server. A server answers every
 * mock behind one port of its own, so a bind it was refused is said of
 * the server, whatever the cause.
 *
 * Where a place says whose values a mock answers with, the banner and
 * the values line say it to anyone else: Update and Refresh replace
 * that person's values with the reader's own.
 */

import type { MockReadRefusalWire, MockValuesByWire } from '@openheaders/core/bridge';
import { REMOTE_PEER_EXECUTE_DISABLED_MESSAGE } from '@openheaders/core/protocol';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { formatBytes } from '../request-editor/response/response-format';
import type { MockRunAct, MockRunFailure } from './use-mock-run';

/** Whether Start on another port answers this refusal: something else holds the mock's own. */
export function isPortHeld(failure: MockRunFailure | null): boolean {
  return failure?.reason === 'bind-refused' && failure.refusal.reason === 'port-in-use';
}

export function mockRunFailureSentence(failure: MockRunFailure, t: Translate, atServer: boolean): string {
  switch (failure.reason) {
    case 'bind-refused': {
      const { reason, port, heldBy, code } = failure.refusal;
      if (atServer) return t('workbench.editors.mock.run.serverBindRefused', { port });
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
    case 'no-caller-key':
      return t('workbench.editors.mock.run.noCallerKey');
    case 'no-place':
      return t(atServer ? 'workbench.editors.mock.run.serverNoPlace' : 'workbench.editors.mock.run.noPlace');
    case 'too-large':
      return t(atServer ? 'workbench.editors.mock.run.serverTooLarge' : 'workbench.editors.mock.run.tooLarge', {
        size: formatBytes(failure.bytes),
        max: formatBytes(failure.maxBytes),
      });
    case 'place-unreachable':
      return t(atServer ? 'workbench.editors.mock.run.serverUnreachable' : 'workbench.editors.mock.run.unreachable');
    case 'place-refused':
      // The server's switch for what joined devices run on it is off: said in the app's words, with where it is turned on.
      if (atServer && failure.error === REMOTE_PEER_EXECUTE_DISABLED_MESSAGE) {
        return t('workbench.editors.mock.run.serverSwitchedOff');
      }
      return t(atServer ? 'workbench.editors.mock.run.serverRefused' : 'workbench.editors.mock.run.refused', {
        error: failure.error,
      });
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

/** Whether a running mock answers with the values of someone other than the person who reads its row. */
export function answersWithOthersValues(valuesBy: MockValuesByWire | undefined): valuesBy is MockValuesByWire {
  return valuesBy !== undefined && !valuesBy.you;
}

/**
 * The banner over a running mock that differs from the saved one. For a
 * person whose values it does not answer with, it says whose values
 * Update replaces with theirs — by name where the place gave one.
 */
export function mockOlderSentence(valuesBy: MockValuesByWire | undefined, t: Translate): string {
  if (!answersWithOthersValues(valuesBy)) return t('workbench.editors.mock.run.older');
  return valuesBy.name === undefined
    ? t('workbench.editors.mock.run.olderOfSomeone')
    : t('workbench.editors.mock.run.olderOf', { name: valuesBy.name });
}

/** The line over a running mock whose values differ: the earlier ones, or someone else's that Refresh replaces. */
export function mockValuesSentence(valuesBy: MockValuesByWire | undefined, t: Translate): string {
  if (!answersWithOthersValues(valuesBy)) return t('workbench.editors.mock.run.valuesChanged');
  return valuesBy.name === undefined
    ? t('workbench.editors.mock.run.valuesOfSomeone')
    : t('workbench.editors.mock.run.valuesOf', { name: valuesBy.name });
}

/** Why the list of what runs could not be read, in the same words a call's refusal has. */
export function mockReadRefusalSentence(refused: MockReadRefusalWire, t: Translate, atServer: boolean): string {
  return mockRunFailureSentence({ success: false, ...refused }, t, atServer);
}
