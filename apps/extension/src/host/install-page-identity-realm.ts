/**
 * Declares that this surface's page keeps an identity mirror of its own:
 * the worker holds the workspace store, and a page is a realm apart from
 * it. The page's identity feed reads the marker and hands the mirror the
 * workspace list the page shows. Every surface that mounts shared UI
 * loads this — the popup, the panel and the side panel through
 * `install-capabilities`, the workbench page from its own entry.
 */

import { registerCapability } from '@openheaders/core/capabilities';

registerCapability('pageIdentityRealm', () => true);
