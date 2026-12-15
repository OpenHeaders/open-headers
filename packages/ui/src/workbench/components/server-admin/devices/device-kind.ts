/**
 * What a new token or a pairing connects: the first thing both dialogs
 * ask, because it decides what the person does next — an app takes its
 * code or its token in a window, a command line takes its token by a
 * command. A pairing offers only what has a box for a code.
 */

import type { MessageKey } from '@openheaders/i18n';

export type DeviceKind = 'extension' | 'desktop' | 'cli';

/** Which of the two dialogs asks. */
export type DeviceFlow = 'pair' | 'token';

export interface KindOffer {
  kind: DeviceKind;
  /** One line under the kind's name that says what it covers. */
  says: MessageKey;
}

export const KIND_NAMES: Record<DeviceKind, MessageKey> = {
  extension: 'workbench.serverAdmin.devices.kind.extension',
  desktop: 'workbench.serverAdmin.devices.kind.desktop',
  cli: 'workbench.serverAdmin.devices.new.kindCli',
};

export const KINDS_OFFERED: Record<DeviceFlow, readonly KindOffer[]> = {
  pair: [
    { kind: 'extension', says: 'workbench.serverAdmin.devices.new.kindSays.browsers' },
    { kind: 'desktop', says: 'workbench.serverAdmin.devices.new.kindSays.systems' },
  ],
  token: [
    { kind: 'desktop', says: 'workbench.serverAdmin.devices.new.kindSays.desktop' },
    { kind: 'extension', says: 'workbench.serverAdmin.devices.new.kindSays.extension' },
    { kind: 'cli', says: 'workbench.serverAdmin.devices.new.kindSays.cli' },
  ],
};

/** Whether a kind is handed its token by a command, not typed into a window. */
export function takesCommand(kind: DeviceKind): boolean {
  return kind === 'cli';
}

/** The example a name's field shows for a kind, before one is picked too. */
export function nameExample(kind: DeviceKind | undefined): MessageKey {
  return kind === 'cli'
    ? 'workbench.serverAdmin.devices.generateNamePlaceholder'
    : 'workbench.serverAdmin.devices.pair.namePlaceholder';
}
