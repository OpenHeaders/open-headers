/**
 * The `pairWithCode` capability as a surface registers it when its host
 * process answers the `oh.pairWithCode` channel: the desktop renderer,
 * a file origin every server refuses, over its preload bridge to MAIN.
 * One shim; the host process makes the exchange, this side only relays
 * the input and the result.
 */

import { hostBridge } from '../bridge';
import type { Capabilities } from '../capabilities/registry';

export function createBridgedPairWithCode(): NonNullable<Capabilities['pairWithCode']> {
  return (input) => hostBridge.call('oh.pairWithCode', input);
}
