/**
 * The reader's resolution, worded: the hover line (the place button's
 * accessible name — the standard "Runs locally: in …" / "Runs
 * remotely: on …", or the honest state), the reason sentence and the
 * page-realm knob notice. One place for the copy so the five editors'
 * disabled tooltips and the control's popover say the same thing (the
 * five per-editor host strings retired here at S1). The roster's row
 * labels and reasons live here too.
 */

import type {
  ExecutionPlaceResolution,
  ExecutionPlaceRole,
  ExecutionPlaceRosterReason,
  ExecutionPlaceRosterRow,
  PageSessionKnob,
} from '@openheaders/core/execution-place';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';

/**
 * A mock's words on the same button: a mock is started, not sent, and
 * runs on no browser. Its roster rides along — the row of a connected
 * desktop app that runs no mocks is what tells "update" from "connect".
 * Absent, the words are a request's.
 */
export interface MockPlaceSubject {
  kind: 'mock';
  roster: readonly ExecutionPlaceRosterRow[];
}

/**
 * A workflow's words on the same button: every step's connection opens
 * at the one place, so a sentence speaks of its steps.
 */
export interface WorkflowPlaceSubject {
  kind: 'workflow';
}

/** What the button's words are about; absent, a request. */
export type PlaceSubject = MockPlaceSubject | WorkflowPlaceSubject;

export interface ExecutionPlaceCopy {
  /** The hover line — the button's accessible name. */
  chip: string;
  reason: string;
  /** The knobs the resolved place cannot apply (a page-realm session's
   *  node-only knobs, a delegated send's cookie jar), as one sentence;
   *  null when none. */
  knobs: string | null;
}

/** A roster row's label key — the place as the product names it: the
 *  browser extension where this surface is a browser page (the
 *  extension itself; the served tab's discovery row), the desktop app,
 *  the server. The global Settings row lists the same roster by these
 *  keys. */
export function executionPlaceRosterLabelKey(role: ExecutionPlaceRole): MessageKey {
  switch (role) {
    case 'here':
      return getCurrentHost() !== 'desktop'
        ? 'shared.executionPlace.roster.browser'
        : 'shared.executionPlace.roster.desktopApp';
    case 'desktop-app':
      return 'shared.executionPlace.roster.desktopApp';
    case 'workspace-server':
      return 'shared.executionPlace.roster.server';
  }
}

/** A roster row's label, translated. */
export function executionPlaceRosterLabel(role: ExecutionPlaceRole, t: Translate): string {
  return t(executionPlaceRosterLabelKey(role));
}

type SubjectKind = 'request' | PlaceSubject['kind'];

function kindOf(subject: PlaceSubject | undefined): SubjectKind {
  return subject?.kind ?? 'request';
}

/** The sentences every subject says in its own words. */
const PICKER_TITLE_KEY = {
  request: 'shared.executionPlace.picker.title',
  mock: 'shared.executionPlace.mock.picker.title',
  workflow: 'shared.executionPlace.workflow.picker.title',
} as const satisfies Record<SubjectKind, MessageKey>;

const KIND_NOT_HERE_KEY = {
  request: 'shared.executionPlace.roster.reason.kindNotHere',
  mock: 'shared.executionPlace.mock.roster.reason.kindNotHere',
  workflow: 'shared.executionPlace.workflow.roster.reason.kindNotHere',
} as const satisfies Record<SubjectKind, MessageKey>;

const CANNOT_RUN_HERE_KEY = {
  request: 'shared.executionPlace.hint.cannotRunHere',
  mock: 'shared.executionPlace.mock.hint.cannotRunHere',
  workflow: 'shared.executionPlace.workflow.hint.cannotRunHere',
} as const satisfies Record<SubjectKind, MessageKey>;

/** A subject set to a place this surface cannot honour for it. */
const SET_TO_KEY = {
  request: 'shared.executionPlace.hint.setTo',
  mock: 'shared.executionPlace.mock.hint.setTo',
  workflow: 'shared.executionPlace.workflow.hint.setTo',
} as const satisfies Record<SubjectKind, MessageKey>;

const PREFERENCE_UNAVAILABLE_KEY = {
  request: 'shared.executionPlace.reason.preferenceUnavailable',
  mock: 'shared.executionPlace.mock.reason.preferenceUnavailable',
  workflow: 'shared.executionPlace.workflow.reason.preferenceUnavailable',
} as const satisfies Record<SubjectKind, MessageKey>;

const DELEGATED_DESKTOP_APP_KEY = {
  request: 'shared.executionPlace.reason.delegatedDesktopApp',
  mock: 'shared.executionPlace.mock.reason.delegatedDesktopApp',
  workflow: 'shared.executionPlace.workflow.reason.delegatedDesktopApp',
} as const satisfies Record<SubjectKind, MessageKey>;

/** The title over the picker's rows. */
export function executionPlacePickerTitle(t: Translate, subject?: PlaceSubject): string {
  return t(PICKER_TITLE_KEY[kindOf(subject)]);
}

/** Why a roster row is disabled, in one short line. */
export function executionPlaceRosterReason(
  reason: ExecutionPlaceRosterReason,
  t: Translate,
  subject?: PlaceSubject,
): string {
  switch (reason) {
    case 'kind-not-here':
      return t(KIND_NOT_HERE_KEY[kindOf(subject)]);
    case 'desktop-not-running':
      return t('shared.executionPlace.roster.reason.desktopNotRunning');
    case 'desktop-not-paired':
      return t('shared.executionPlace.roster.reason.desktopNotPaired');
    case 'desktop-not-installed':
      return t('shared.executionPlace.roster.reason.desktopNotInstalled');
    case 'desktop-connecting':
      return t('shared.executionPlace.roster.reason.desktopConnecting');
    case 'desktop-unavailable':
      return t('shared.executionPlace.roster.reason.desktopUnavailable');
    case 'desktop-no-mocks':
      return t('shared.executionPlace.roster.reason.desktopNoMocks');
    case 'no-server':
      return t('shared.executionPlace.roster.reason.noServer');
    case 'server-not-connected':
      return t('shared.executionPlace.roster.reason.serverNotConnected');
    case 'server-off':
      return t('shared.executionPlace.roster.reason.serverOff');
    case 'not-forwarded':
      return t('shared.executionPlace.roster.reason.notForwarded');
    case 'server-no-mocks-address':
      return t('shared.executionPlace.mock.roster.reason.serverNoAddress');
    case 'in-extension':
      return t('shared.executionPlace.roster.reason.inExtension');
    case 'in-desktop-app':
      return t('shared.executionPlace.roster.reason.inDesktopApp');
  }
}

/** The headline of the disabled primary's hint: a kind this surface
 *  cannot run names the way around; a chosen place the surface cannot
 *  honour names the choice — the request CAN run here, the user said
 *  elsewhere. */
export function executionPlaceHintTitle(
  resolution: ExecutionPlaceResolution,
  t: Translate,
  subject?: PlaceSubject,
): string {
  const { reason } = resolution;
  if (reason.kind === 'server-off' || reason.kind === 'preference-unavailable') {
    return t(SET_TO_KEY[kindOf(subject)], { place: roleName(resolution.place, resolution.placeName, t) });
  }
  return t(CANNOT_RUN_HERE_KEY[kindOf(subject)]);
}

/** The knob names the page-realm planes, the HTTP editor and the control share. */
export const PAGE_KNOB_KEY = {
  headers: 'workbench.editors.websocket.session.knobHeaders',
  sslVerify: 'workbench.editors.websocket.session.knobSslVerify',
  auth: 'workbench.editors.websocket.session.knobAuth',
  cookieJar: 'shared.executionPlace.knob.cookieJar',
} as const satisfies Record<PageSessionKnob, string>;

function roleName(role: ExecutionPlaceResolution['place'], placeName: string | null, t: Translate): string {
  switch (role) {
    case 'here':
      return t('shared.executionPlace.role.here');
    case 'desktop-app':
      return t('shared.executionPlace.role.desktopApp');
    case 'workspace-server':
      return placeName ?? t('shared.executionPlace.role.server');
  }
}

/** The hover standard: a local place names where on this machine, a
 *  remote one names the server. */
function localHere(t: Translate): string {
  return getCurrentHost() === 'extension'
    ? t('shared.executionPlace.tip.localBrowser')
    : t('shared.executionPlace.tip.localDesktop');
}

/** A server place's sentence: what is filled in here and sent, its secret-manager values counted when any. */
function delegatedServerReason(place: string, secretManagers: number, workflow: boolean, t: Translate): string {
  if (secretManagers > 0) {
    return t(
      workflow
        ? 'shared.executionPlace.workflow.reason.delegatedServerSecrets'
        : 'shared.executionPlace.reason.delegatedServerSecrets',
      { place, count: secretManagers },
    );
  }
  return t(
    workflow ? 'shared.executionPlace.workflow.reason.delegatedServer' : 'shared.executionPlace.reason.delegatedServer',
    { place },
  );
}

export function executionPlaceCopy(
  resolution: ExecutionPlaceResolution,
  t: Translate,
  subject?: PlaceSubject,
): ExecutionPlaceCopy {
  const { reason } = resolution;
  const place = roleName(resolution.place, resolution.placeName, t);
  const workflow = subject?.kind === 'workflow';
  switch (reason.kind) {
    case 'runs-here':
      return { chip: localHere(t), reason: t('shared.executionPlace.reason.runsHere'), knobs: null };
    case 'runs-here-browser':
      return { chip: localHere(t), reason: t('shared.executionPlace.reason.runsHereBrowser'), knobs: null };
    case 'runs-here-page-realm':
      // A workflow's calls leave beside its Listen's socket: the sentence names the extension alone.
      if (workflow) {
        return { chip: localHere(t), reason: t('shared.executionPlace.reason.runsHereBrowser'), knobs: null };
      }
      return {
        chip: localHere(t),
        reason: t('shared.executionPlace.reason.runsHerePageRealm'),
        knobs:
          reason.knobs.length > 0
            ? t('workbench.editors.websocket.session.hostNotice', {
                knobs: reason.knobs.map((knob) => t(PAGE_KNOB_KEY[knob])).join(', '),
              })
            : null,
      };
    case 'context-send':
      return {
        chip: t('shared.executionPlace.tip.remoteServer', { place }),
        reason: t('shared.executionPlace.reason.contextSend', { place }),
        knobs: null,
      };
    case 'companion-required':
      if (subject?.kind === 'mock') {
        const outdated = subject.roster.some((row) => row.reason === 'desktop-no-mocks');
        return {
          chip: t('shared.executionPlace.mock.tip.needsPlace'),
          reason: t(
            outdated
              ? 'shared.executionPlace.mock.reason.updateRequired'
              : 'shared.executionPlace.mock.reason.companionRequired',
          ),
          knobs: null,
        };
      }
      return {
        chip: t('shared.executionPlace.tip.needsPlace'),
        reason: t('shared.executionPlace.reason.companionRequired'),
        knobs: null,
      };
    case 'tcp-scheme':
      return {
        chip: t('shared.executionPlace.tip.needsPlace'),
        reason: t(
          workflow ? 'shared.executionPlace.workflow.reason.tcpScheme' : 'shared.executionPlace.reason.tcpScheme',
        ),
        knobs: null,
      };
    case 'session-not-forwarded':
      return {
        chip: t('shared.executionPlace.tip.notForwarded', { place }),
        reason: t('shared.executionPlace.reason.sessionNotForwarded', { place }),
        knobs: null,
      };
    case 'no-runtime':
      return {
        chip: t('shared.executionPlace.tip.unavailable'),
        reason: t(
          subject?.kind === 'mock'
            ? 'shared.executionPlace.roster.reason.notForwarded'
            : 'shared.executionPlace.reason.noRuntime',
        ),
        knobs: null,
      };
    case 'delegated': {
      // Off-device transit is NAMED: a server receives the resolved
      // values — and when the send references secret-manager rows,
      // how many of their values go with it; the desktop app on this
      // device receives nothing the vault does not already sync there.
      // The context's knobs the delegated socket cannot honour (the
      // cookie jar) are named too.
      const knobs =
        reason.knobs.length > 0
          ? t('shared.executionPlace.knobsNotApplied', {
              place,
              knobs: reason.knobs.map((knob) => t(PAGE_KNOB_KEY[knob])).join(', '),
            })
          : null;
      if (reason.role === 'desktop-app') {
        return {
          chip: t('shared.executionPlace.tip.localDesktop'),
          reason: t(DELEGATED_DESKTOP_APP_KEY[kindOf(subject)]),
          knobs,
        };
      }
      return {
        chip: t('shared.executionPlace.tip.remoteServer', { place }),
        // A mock is handed over, not sent: the server keeps it and answers its calls.
        // The sentence names who hands it — the desktop app, or the browser this page is in.
        reason:
          subject?.kind === 'mock'
            ? t(
                getCurrentHost() === 'desktop'
                  ? 'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp'
                  : 'shared.executionPlace.mock.reason.delegatedServer',
                { place },
              )
            : delegatedServerReason(place, reason.secretManagers, workflow, t),
        knobs,
      };
    }
    case 'preference-unavailable': {
      const preferred = roleName(reason.preferred, null, t);
      return {
        chip: t('shared.executionPlace.tip.cannotRunOn', { place: preferred }),
        reason: t(PREFERENCE_UNAVAILABLE_KEY[kindOf(subject)], { place: preferred }),
        knobs: null,
      };
    }
    case 'server-off':
      return {
        chip: t('shared.executionPlace.tip.serverOff'),
        reason: t('shared.executionPlace.reason.serverOff'),
        knobs: null,
      };
  }
}
