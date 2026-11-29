/**
 * The place a joined backend reads as (the Backup and Sync UX plan D3:
 * places, never URLs) — the one rule behind the Sync page's "Synced
 * with" rows and the workspace switcher's group headers. The kind is
 * core's `providingBackendKind` (the desktop app's own loopback port from a
 * browser host = the desktop app on this computer, anything else a
 * server — a loopback daemon on another port included); the name is
 * the user's own label first, then — for a server — the workspace
 * group it provides (one group per server, its name is the server's),
 * then the address's host. An unlabelled desktop app carries no name:
 * it IS this computer. The URL itself is a tertiary line, never the
 * place.
 */

import { type ProvidingBackendKind, providingBackendKind, wsUrlToHttpOrigin } from '@openheaders/core/identity';
import type { BackendConnection } from '@openheaders/core/types';
import { type Host, viewerHostKind } from '../host-vocabulary';

export interface BackendPlace {
  kind: ProvidingBackendKind;
  /** Null for the unlabelled desktop app — the place is this computer. */
  name: string | null;
}

/** `record` is null for a backend present by construction — the web tab's serving daemon. */
export function backendPlace(
  host: Host,
  record: Pick<BackendConnection, 'label' | 'url'> | null,
  providedGroupNames: readonly string[],
): BackendPlace {
  const kind = providingBackendKind(viewerHostKind(host), record?.url ?? null);
  const label = record?.label.trim() ?? '';
  if (kind === 'desktop-app') return { kind, name: label || null };
  const group = providedGroupNames[0]?.trim();
  return { kind, name: label || group || (record ? urlHost(record.url) : null) };
}

/** The address's host for a nameless server — the raw string when it doesn't parse. */
export function urlHost(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.length > 0 ? parsed.hostname : url;
  } catch {
    return url;
  }
}

/**
 * A stored address as a person reads it — the tertiary line under the
 * place. A server's is the address of its page (`https://…`, `http://…`),
 * what its administrator hands out and a browser opens; the desktop
 * app's is its `host:port`, which has no page. Storage keeps the
 * canonical socket URL; the raw string shows when it does not parse.
 */
export function backendAddressText(kind: ProvidingBackendKind, url: string): string {
  if (kind === 'server') return wsUrlToHttpOrigin(url) ?? url;
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
}

/**
 * The desktop app's record among this host's connections, by the place
 * rule — the ONE read behind every "is the desktop app connected here"
 * surface (the status popover's companion row, the add-ons pill, the
 * teaser, the suggestion card, the peer-execute notice). A loopback
 * daemon on another port is a server and never passes for it.
 */
export function desktopAppRecord<T extends Pick<BackendConnection, 'url'>>(
  host: Host,
  backends: readonly T[],
): T | undefined {
  return backends.find((record) => providingBackendKind(viewerHostKind(host), record.url) === 'desktop-app');
}
