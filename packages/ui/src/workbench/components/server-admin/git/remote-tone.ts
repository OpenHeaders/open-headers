/** The tone of the dot a branch's standing against its remote is said with, in the Remote column and its funnel. */

import type { DotTone } from '../filter-marks';
import type { RemoteState } from './git-row';

export const REMOTE_TONE: Readonly<Record<RemoteState, DotTone>> = {
  sync: 'success',
  none: 'default',
  ahead: 'warning',
  behind: 'warning',
  diverged: 'warning',
};
