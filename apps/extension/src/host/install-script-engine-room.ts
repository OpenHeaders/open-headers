/**
 * Declares where this surface's scripts run: in the engine's room, on a
 * worker inside the sandbox page — a send's in the offscreen document's
 * rooms, a live session's hooks in this page's. The script editor reads
 * the declaration and says what that room has (`scriptEngineRoom`).
 *
 * Only where the manifest serves the sandbox page (Chrome, Edge): a
 * build that runs no scripts declares nothing, and its editor reads as
 * every other host's does.
 */

import { registerCapability } from '@openheaders/core/capabilities';
import { pageScriptHostAvailable } from '@/host/page-script-host';

if (pageScriptHostAvailable()) registerCapability('scriptEngineRoom', () => true);
