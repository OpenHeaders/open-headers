/**
 * The sentence for each way a try ends — one table for the row's strip
 * and for the toast that says it while the Sync page is away. A title
 * always; a detail where one more fact helps the person act. Two
 * sentences name the client ("this extension" / "this app"), so those
 * are keyed by host.
 */

import type { MessageKey } from '@openheaders/i18n';
import type { Host } from '../../../shared/host-vocabulary';
import type { RowEnding } from './backend-row-in-progress';

export interface RowEndingCopy {
  readonly title: MessageKey;
  readonly detail?: MessageKey;
  /** The try got as far as a credential and the wire refused — an error; anything before that is a warning. */
  readonly tone: 'warning' | 'error';
}

const ENDINGS: Record<Exclude<RowEnding, 'server-newer' | 'server-older'>, RowEndingCopy> = {
  declined: { title: 'workbench.settings.backendPane.signInRow.ending.declined', tone: 'warning' },
  closed: { title: 'workbench.settings.backendPane.signInRow.ending.closed', tone: 'warning' },
  expired: { title: 'workbench.settings.backendPane.signInRow.ending.expired', tone: 'warning' },
  lost: { title: 'workbench.settings.backendPane.signInRow.ending.lost', tone: 'warning' },
  'too-many-pending': {
    title: 'workbench.settings.backendPane.signInRow.ending.tooManyPending.title',
    detail: 'workbench.settings.backendPane.signInRow.ending.tooManyPending.detail',
    tone: 'warning',
  },
  throttled: {
    title: 'workbench.settings.backendPane.signInRow.check.throttled.title',
    detail: 'workbench.settings.backendPane.signInRow.check.throttled.detail',
    tone: 'warning',
  },
  forbidden: { title: 'workbench.settings.backendPane.signInRow.ending.forbidden', tone: 'warning' },
  offline: {
    title: 'workbench.settings.backendPane.signInRow.check.silent.title',
    detail: 'workbench.settings.backendPane.signInRow.check.silent.detail',
    tone: 'warning',
  },
  error: { title: 'workbench.settings.backendPane.signInRow.ending.error', tone: 'warning' },
  blocked: {
    title: 'workbench.settings.backendPane.signInRow.ending.blocked.title',
    detail: 'workbench.settings.backendPane.signInRow.ending.blocked.detail',
    tone: 'error',
  },
  'credential-refused': {
    title: 'workbench.settings.backendPane.signInRow.ending.credentialRefused',
    tone: 'error',
  },
  'not-stored': { title: 'workbench.settings.backendPane.connections.writeFailed', tone: 'error' },
  'desktop-unanswered': {
    title: 'workbench.settings.backendPane.signInRow.desktop.unanswered.title',
    detail: 'workbench.settings.backendPane.signInRow.desktop.unanswered.detail',
    tone: 'warning',
  },
};

const SERVER_NEWER: Record<'extension' | 'desktop', RowEndingCopy> = {
  extension: {
    title: 'workbench.settings.backendPane.signInRow.ending.serverNewer.title.extension',
    detail: 'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.extension',
    tone: 'warning',
  },
  desktop: {
    title: 'workbench.settings.backendPane.signInRow.ending.serverNewer.title.desktop',
    detail: 'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.desktop',
    tone: 'warning',
  },
};

const SERVER_OLDER: Record<'extension' | 'desktop', RowEndingCopy> = {
  extension: {
    title: 'workbench.settings.backendPane.signInRow.ending.serverOlder.title.extension',
    detail: 'workbench.settings.backendPane.signInRow.ending.serverOlder.detail',
    tone: 'warning',
  },
  desktop: {
    title: 'workbench.settings.backendPane.signInRow.ending.serverOlder.title.desktop',
    detail: 'workbench.settings.backendPane.signInRow.ending.serverOlder.detail',
    tone: 'warning',
  },
};

export function rowEndingCopy(ending: RowEnding, host: Host): RowEndingCopy {
  const client = host === 'desktop' ? 'desktop' : 'extension';
  if (ending === 'server-newer') return SERVER_NEWER[client];
  if (ending === 'server-older') return SERVER_OLDER[client];
  return ENDINGS[ending];
}
