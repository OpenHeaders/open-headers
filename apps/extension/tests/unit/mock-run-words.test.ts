/**
 * A running mock in words: the one
 * sentence each refusal reads as, and the place button's words for a
 * mock — the list's title, the hint, the surface's own row, "connect"
 * told from "update" by the roster — beside a request's, which stay as
 * they were.
 */

import type { ExecutionPlaceResolution, ExecutionPlaceRosterRow } from '@openheaders/core/execution-place';
import { REMOTE_PEER_EXECUTE_DISABLED_MESSAGE } from '@openheaders/core/protocol';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import {
  isPortHeld,
  mockReadRefusalSentence,
  mockRunFailureSentence,
} from '@openheaders/ui/workbench/components/mock/mock-run-words';
import type { MockRunFailure } from '@openheaders/ui/workbench/components/mock/use-mock-run';
import {
  executionPlaceCopy,
  executionPlaceHintTitle,
  executionPlacePickerTitle,
  executionPlaceRosterReason,
  type MockPlaceSubject,
} from '@openheaders/ui/workbench/execution-place/execution-place-copy';
import { describe, expect, it } from 'vitest';

const t = getTranslator(DEFAULT_LOCALE);

describe('a refusal in words', () => {
  const bind = (refusal: Partial<Extract<MockRunFailure, { reason: 'bind-refused' }>['refusal']>): MockRunFailure => ({
    success: false,
    reason: 'bind-refused',
    refusal: { reason: 'port-in-use', port: 8141, heldBy: null, code: null, ...refusal },
  });

  it('a held port names our own mock when one holds it, and only then offers another port', () => {
    const ours = bind({ heldBy: { workspaceId: 'ws-1', mockUid: 'mock0002', name: 'Billing' } });
    expect(mockRunFailureSentence(ours, t, false)).toBe('Port 8141 is in use by the mock "Billing".');
    expect(mockRunFailureSentence(bind({}), t, false)).toBe('Port 8141 is in use by another program.');
    expect(isPortHeld(ours)).toBe(true);
    expect(isPortHeld(bind({ reason: 'port-not-allowed' }))).toBe(false);
    expect(isPortHeld(null)).toBe(false);
  });

  it('a port the system does not give, and a bind that failed with and without the system’s code', () => {
    expect(mockRunFailureSentence(bind({ reason: 'port-not-allowed', port: 80 }), t, false)).toBe(
      'This computer does not allow port 80.',
    );
    expect(mockRunFailureSentence(bind({ reason: 'bind-failed', code: 'EADDRNOTAVAIL' }), t, false)).toBe(
      'The mock could not listen on port 8141 (EADDRNOTAVAIL).',
    );
    expect(mockRunFailureSentence(bind({ reason: 'bind-failed' }), t, false)).toBe(
      'The mock could not listen on port 8141.',
    );
  });

  it('what kept a mock from its place: both sizes, no answer, the place’s own words', () => {
    expect(
      mockRunFailureSentence(
        { success: false, reason: 'too-large', bytes: 9 * 1024 * 1024, maxBytes: 8 * 1024 * 1024 },
        t,
        false,
      ),
    ).toBe('This mock is 9.0 MB; the desktop app takes at most 8.0 MB.');
    expect(mockRunFailureSentence({ success: false, reason: 'place-unreachable' }, t, false)).toBe(
      'The desktop app did not answer; a mock started there may still be running.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'place-refused', error: 'Not allowed.' }, t, false)).toBe(
      'The desktop app refused: Not allowed.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'no-place' }, t, false)).toBe(
      'Update the desktop app to run mocks.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'no-mock' }, t, false)).toBe(
      'This mock is not saved here yet.',
    );
  });

  it('a key the mock asks of its callers whose secret has no value, said the same at either place', () => {
    const noKey: MockRunFailure = { success: false, reason: 'no-caller-key' };
    expect(mockRunFailureSentence(noKey, t, false)).toBe("The key's secret has no value here.");
    expect(mockRunFailureSentence(noKey, t, true)).toBe("The key's secret has no value here.");
  });

  it('a call that got no fact says which act did not take; a refused read uses a call’s words', () => {
    expect(mockRunFailureSentence({ success: false, reason: 'failed', act: 'start' }, t, false)).toBe(
      'The mock could not be started.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'failed', act: 'stop' }, t, false)).toBe(
      'The mock could not be stopped.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'failed', act: 'update' }, t, false)).toBe(
      'The running mock could not be updated.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'failed', act: 'refresh' }, t, false)).toBe(
      'The values could not be refreshed.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'failed', act: 'clear' }, t, false)).toBe(
      'The state could not be cleared.',
    );
    expect(mockReadRefusalSentence({ reason: 'place-unreachable' }, t, false)).toBe(
      'The desktop app did not answer; a mock started there may still be running.',
    );
  });
});

describe('a refusal in words, where the mock’s place is the workspace’s server', () => {
  it('names the server, never the desktop app', () => {
    expect(
      mockRunFailureSentence(
        { success: false, reason: 'too-large', bytes: 9 * 1024 * 1024, maxBytes: 8 * 1024 * 1024 },
        t,
        true,
      ),
    ).toBe('This mock is 9.0 MB; the server takes at most 8.0 MB.');
    expect(mockRunFailureSentence({ success: false, reason: 'place-unreachable' }, t, true)).toBe(
      'The server did not answer; a mock started there may still be running.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'place-refused', error: 'Not allowed.' }, t, true)).toBe(
      'The server refused: Not allowed.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'no-place' }, t, true)).toBe('The server takes no mock.');
    expect(mockReadRefusalSentence({ reason: 'place-unreachable' }, t, true)).toBe(
      'The server did not answer; a mock started there may still be running.',
    );
  });

  it('says the server’s switch for what joined devices run is off in the app’s words, with where it is turned on', () => {
    const switchedOff: MockRunFailure = {
      success: false,
      reason: 'place-refused',
      error: REMOTE_PEER_EXECUTE_DISABLED_MESSAGE,
    };
    expect(mockRunFailureSentence(switchedOff, t, true)).toBe(
      'Running mocks for connected devices is turned off on the server. An administrator can turn it on under Administration › Server.',
    );
    // The desktop app's switches are its own Settings rows: its refusal reads as it wrote it.
    expect(mockRunFailureSentence(switchedOff, t, false)).toBe(
      `The desktop app refused: ${REMOTE_PEER_EXECUTE_DISABLED_MESSAGE}`,
    );
  });

  it('says a refused bind of the server’s own port, whatever the cause: no port is a Start’s to pick there', () => {
    const refused = (reason: 'port-in-use' | 'port-not-allowed' | 'bind-failed'): MockRunFailure => ({
      success: false,
      reason: 'bind-refused',
      refusal: { reason, port: 8139, heldBy: null, code: 'EADDRINUSE' },
    });
    for (const reason of ['port-in-use', 'port-not-allowed', 'bind-failed'] as const) {
      expect(mockRunFailureSentence(refused(reason), t, true)).toBe(
        'The server could not listen for mocks on port 8139.',
      );
    }
  });

  it('keeps the sentences that name no place', () => {
    expect(mockRunFailureSentence({ success: false, reason: 'no-mock' }, t, true)).toBe(
      'This mock is not saved here yet.',
    );
    expect(mockRunFailureSentence({ success: false, reason: 'failed', act: 'start' }, t, true)).toBe(
      'The mock could not be started.',
    );
  });
});

describe('the place button’s words for a mock', () => {
  const row = (overrides: Partial<ExecutionPlaceRosterRow>): ExecutionPlaceRosterRow => ({
    role: 'desktop-app',
    available: false,
    reason: 'desktop-not-running',
    cta: null,
    ...overrides,
  });
  const mock = (roster: ExecutionPlaceRosterRow[] = []): MockPlaceSubject => ({ kind: 'mock', roster });
  const resolution = (overrides: Partial<ExecutionPlaceResolution>): ExecutionPlaceResolution => ({
    place: 'desktop-app',
    placeName: null,
    state: 'needs-companion',
    reason: { kind: 'companion-required' },
    cta: null,
    alternatives: [],
    ...overrides,
  });

  it('titles the list "Run mock on", and a request’s list as before', () => {
    expect(executionPlacePickerTitle(t, mock())).toBe('Run mock on');
    expect(executionPlacePickerTitle(t)).toBe('Run request on');
  });

  it('with no desktop app says to connect it; with one that runs no mocks, to update it', () => {
    const connect = executionPlaceCopy(resolution({}), t, mock([row({})]));
    expect(connect.chip).toBe('Cannot run here: needs the desktop app');
    expect(connect.reason).toBe('Connect the desktop app to start this mock — editing and saving work here.');

    const update = executionPlaceCopy(resolution({}), t, mock([row({ reason: 'desktop-no-mocks' })]));
    expect(update.reason).toBe('Update the desktop app to start this mock — editing and saving work here.');

    expect(executionPlaceCopy(resolution({}), t).reason).toBe(
      'Connect the desktop app to invoke — composing and saving works here.',
    );
  });

  it('handed to the desktop app, says what is handed over; with no engine for mocks, "not available here yet"', () => {
    const delegated = resolution({
      state: 'ready',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
    });
    expect(executionPlaceCopy(delegated, t, mock()).reason).toContain('hands it the mock and the values it names');
    expect(executionPlaceCopy(delegated, t).reason).toContain('fills in the request first');

    const none = resolution({ state: 'unsupported', reason: { kind: 'no-runtime' } });
    expect(executionPlaceCopy(none, t, mock()).reason).toBe('Not available here yet');
    expect(executionPlaceCopy(none, t).reason).toBe('This request kind runs on the desktop app or a server.');
  });

  it('words the hint and the surface’s own row for a mock, and leaves a request’s as they were', () => {
    expect(executionPlaceHintTitle(resolution({}), t, mock())).toBe(
      'A mock cannot run in the browser. Run it on the desktop app.',
    );
    expect(executionPlaceHintTitle(resolution({}), t)).toBe(
      'This request cannot run in the browser. Run it on the desktop app or a server.',
    );
    expect(executionPlaceRosterReason('kind-not-here', t, mock())).toBe('A mock cannot run in the browser');
    expect(executionPlaceRosterReason('kind-not-here', t)).toBe('This request kind cannot run in the browser');
    expect(executionPlaceRosterReason('desktop-no-mocks', t, mock())).toBe('Update to run mocks');
  });

  it('says a server that runs mocks has no address for them, beside the row of one that said nothing', () => {
    expect(executionPlaceRosterReason('server-no-mocks-address', t, mock())).toBe('No address for mocks');
    expect(executionPlaceRosterReason('not-forwarded', t, mock())).toBe('Not available here yet');
  });

  it('handed to the server, says what is handed over and who answers; a request’s sentence stays as it was', () => {
    const delegated = resolution({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
    });
    const words = executionPlaceCopy(delegated, t, mock());
    expect(words.chip).toBe('Runs remotely: on Acme');
    expect(words.reason).toBe(
      'Runs on Acme. This browser hands it the mock and the values it names, secrets included, and Acme answers the calls.',
    );
    expect(executionPlaceCopy(delegated, t).reason).toContain('The request is filled in here first');
  });

  it('handed to the server from the desktop app, names the desktop app as the one that hands it', () => {
    const delegated = resolution({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
    });
    setCurrentHost('desktop');
    try {
      expect(executionPlaceCopy(delegated, t, mock()).reason).toBe(
        'Runs on Acme. The desktop app hands it the mock and the values it names, secrets included, and Acme answers the calls.',
      );
    } finally {
      setCurrentHost('extension');
    }
    expect(executionPlaceCopy(delegated, t, mock()).reason).toContain('This browser hands it the mock');
  });

  it('a mock set to a server that cannot take it says so of a mock, not of a request', () => {
    const set = resolution({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
    });
    expect(executionPlaceHintTitle(set, t, mock())).toBe('This mock is set to run on the server.');
    expect(executionPlaceCopy(set, t, mock()).reason).toBe(
      'This mock is set to run on the server, which cannot run it from here yet.',
    );
    expect(executionPlaceHintTitle(set, t)).toBe('This request is set to run on the server.');
    expect(executionPlaceCopy(set, t).reason).toBe(
      'This request is set to run on the server, which cannot run it from here yet.',
    );
  });
});
