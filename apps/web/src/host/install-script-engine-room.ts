/**
 * Declares where this tab's scripts run: in the engine's room, on a
 * worker inside the tab's sandboxed frame (`./install-script-sandbox`),
 * a send's and a live session's hooks alike. The script editor reads
 * the declaration and says what that room has (`scriptEngineRoom`).
 *
 * The anonymous public view runs no script and declares nothing: its
 * editor reads as every other host's does.
 */

import { registerCapability } from '@openheaders/core/capabilities';
import { isPublicView } from './public-view';

if (!isPublicView()) registerCapability('scriptEngineRoom', () => true);
