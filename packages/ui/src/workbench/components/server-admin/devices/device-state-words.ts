/** A line's state as the Status column and its filter say it. */

import type { MessageKey } from '@openheaders/i18n';
import type { DeviceState } from './device-entry';

export const STATE_WORDS: Record<DeviceState, MessageKey> = {
  connected: 'workbench.serverAdmin.devices.stateConnected',
  idle: 'workbench.serverAdmin.devices.stateNotConnected',
  revoked: 'workbench.serverAdmin.devices.stateRevoked',
  expired: 'workbench.serverAdmin.devices.stateExpired',
};
