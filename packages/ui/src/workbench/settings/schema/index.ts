/**
 * Schema barrel — importing this file executes every category's
 * registration side effects. The SettingsProvider imports this once
 * at app mount; tests can import it to seed the registry.
 *
 * Adding a new category:
 *   1. Create schema/<category>.ts with registerSetting calls
 *   2. Add a registerCategory entry in ../categories.tsx
 *   3. Import the new file here
 */

import '../categories';
import './general';
import './appearance';
import './workspace-layout';
import './devpanel-layout';
import './devpanel-headers';
import './devpanel-initiator';
import './devpanel-cookies';
import './devpanel-timing';
import './devpanel-network';
import './inspection';
import './traffic-monitor';
import './editor';
import './requests';
import './files';
import './secret-managers';
import './rules-engine';
import './backend';
import './roles';
import './mcp';
import './keyboard';
import './terminal';
import './keyboard-popup';
import './keyboard-filter';
import './keyboard-devpanel';
import './workspace-sharing';
import './data';
import './about';
import './updates';
import './telemetry';
import './legal';
