/**
 * The surface a person sits at — the browser extension, a served web
 * tab, the desktop app — and the host kind the place law reads it as.
 */

import type { HostKind } from '../types';

export type Host = 'extension' | 'web' | 'desktop';

/** The extension and a served web tab are both browsers; only the desktop app is a desktop. */
export function viewerHostKind(host: Host): HostKind {
  return host === 'desktop' ? 'desktop' : 'browser';
}
