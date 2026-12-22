/** A line's state as the Status column and its filter say it. */

import type { MessageKey } from '@openheaders/i18n';
import type { DotTone } from '../filter-marks';
import type { DeviceState } from './device-entry';

export const STATE_WORDS: Record<DeviceState, MessageKey> = {
  connected: 'workbench.serverAdmin.devices.stateConnected',
  idle: 'workbench.serverAdmin.devices.stateNotConnected',
  revoked: 'workbench.serverAdmin.devices.stateRevoked',
  expired: 'workbench.serverAdmin.devices.stateExpired',
};

/** The tone of a state's dot. */
export const STATE_TONE: Record<DeviceState, DotTone> = {
  connected: 'success',
  idle: 'default',
  revoked: 'default',
  expired: 'warning',
};
