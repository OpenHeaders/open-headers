/**
 * Extension install of the shared per-wire sync plane
 * (`@openheaders/oracle/sync/client/backend-sync-plane`) — the
 * extension-bound edges: the `extension` HELLO role, the manifest-based
 * agent string, the browser and operating system this service worker
 * runs in, the awareness push on SYNCED, and the awareness receiver as
 * the host's extra inbound frame handler.
 */
import { HANDSHAKE_ROLES } from '@openheaders/core/protocol';
import { detectBrowser, detectPlatform, readHostProbe } from '@openheaders/core/utils';
import { forwardCurrentAwarenessOnConnect } from '@openheaders/oracle/sync/client/awareness-forwarder';
import { handleIncomingAwarenessFrame } from '@openheaders/oracle/sync/client/awareness-receiver';
import { installBackendSyncPlane, type SyncWiring } from '@openheaders/oracle/sync/client/backend-sync-plane';
import { broadcast } from '@utils/bridge';
import { runtime } from '@utils/browser-api';
import { handleIncomingMigrationPullFrame } from '../modules/migration-mirror';
import { trackProductTelemetryEvent } from '../modules/product-telemetry';
import { peekSyncInstallId } from '../modules/sync-install-id';

export type { HandshakeLifecycleEvent, SyncWiring } from '@openheaders/oracle/sync/client/backend-sync-plane';

export function installWsFrameRouting(): SyncWiring {
  const probe = readHostProbe(navigator);
  return installBackendSyncPlane({
    role: HANDSHAKE_ROLES.EXTENSION,
    getAgent: () => `@openheaders/extension@${runtime.getManifest().version}`,
    browser: detectBrowser(probe),
    platform: detectPlatform(probe),
    getInstallId: () => peekSyncInstallId(),
    onSyncedPresencePush: () => forwardCurrentAwarenessOnConnect('extension'),
    // A first join over the network is a share accepted (the telemetry
    // v2 plan §4), once per Org on this install.
    onJoinedOrg: (orgId) =>
      trackProductTelemetryEvent({ name: 'share_accepted', route: 'server' }, { workspaceId: orgId }),
    // A backend moved its checked-out branch between two connects — the
    // open pages toast it once (the git-sync plan §3.5).
    onScopeGitHeadChanged: (change) =>
      broadcast('workspaceGitHeadChanged', { workspaceId: change.workspaceId, gitHead: change.gitHead }),
    extraInboundHandlers: [
      (frame) => handleIncomingAwarenessFrame(frame),
      (frame) => handleIncomingMigrationPullFrame(frame),
    ],
  });
}
