/**
 * Desktop renderer's capability registrations. Lists every
 * capability the desktop shell supports and wires it to the
 * appropriate transport (engine RPC, preload bridge, IPC channel).
 *
 * Shared `@openheaders/ui` code reads through
 * `@openheaders/core/capabilities` and never knows which shell answered.
 * Capabilities the desktop doesn't support (e.g. `popupAnnounce` once it
 * lands) simply aren't registered here, and shared code branches off
 * `hasCapability`.
 */

import whatsNewNotes from 'virtual:whats-new';
import { hostBridge } from '@openheaders/core/bridge';
import { registerCapability, type TerminalSession, type TerminalSpawnOptions } from '@openheaders/core/capabilities';
import {
  createBridgedBackendProbe,
  createBridgedPairWithCode,
  createBridgedServerSignIn,
  createBridgedWorkspaceMembers,
  createBridgedWorkspacePublicShare,
} from '@openheaders/core/identity';

registerCapability('getActiveWorkspaceId', () => hostBridge.call('getActiveWorkspaceId'));

// What a send honours of an execution place is the main process's to
// say, and it says it once (`main/place-markers.ts`): this page
// registers the facts it was handed at startup, so a place read here
// and a place read for a run the main process starts are one.
const { placeMarkers } = window.oh.startupData;

// API requests execute in the Electron main process over Node's fetch
// (undici), not a browser network stack — the request editor's Settings
// tab shows the Node fact sheet and hides browser-only knobs.
registerCapability('requestRuntime', () => placeMarkers.requestRuntime);

// The HTTP / GraphQL-query Send honours an explicit execution place —
// the main process delegates the round-trip to the named server over
// its backend client plane (the Execution Place plan, Phase C); the
// shared reader offers the workspace's server as the leg.
registerCapability('delegatedRequestDispatch', () => placeMarkers.delegatedRequestDispatch);
// The session Connect honours a place too — the main process opens
// the socket on the named server over its backend client plane while
// the session's executor stays here (Phase D).
registerCapability('delegatedSessionDispatch', () => placeMarkers.delegatedSessionDispatch);
// The gRPC Invoke honours a place too: the main process opens the
// HTTP/2 session on the named server over its backend client plane
// while the call's executor stays here (the delegated gRPC leg).
registerCapability('delegatedGrpcDispatch', () => placeMarkers.delegatedGrpcDispatch);

// A mock runs here: the main process composes the door that listens on
// this machine, and a Start hands it the mock from the engine's own
// copy. A Start that names the workspace's server hands the mock there
// instead, over the main process's backend client plane.
registerCapability('mockRunner', () => placeMarkers.mockRunner === true);
registerCapability('delegatedMockDispatch', () => placeMarkers.delegatedMockDispatch === true);

// Pre/post request scripts run on this host — in Safe mode's rooms by
// default (an engine on a worker inside a hidden sandboxed window), or
// the Developer-mode utilityProcess worker where a workspace opted in.
// This registration is the availability gate (+ the secure default);
// the live per-workspace mode rides the host-local
// `OH.scriptExecutionModes` slot behind the Settings tab's Script
// execution chooser.
registerCapability('scriptRuntime', () => ['safe', 'developer']);

// Safe mode's rooms are the engine's: the script editor of a workspace
// whose scripts ride Safe says what that room has. A workspace in
// Developer mode reads as before.
registerCapability('scriptEngineRoom', () => true);

// Desktop opens external URLs in the OS default browser via the
// main-process `shell.openExternal` allowlist (http(s) + mailto). The
// preload bridge takes care of marshalling.
registerCapability('openExternalUrl', (url) => window.oh.openExternal(url));

// A person's sign-in from this client (the client sign-in plan §14.9,
// F0-b): this renderer is a file origin the server's admission matrix
// refuses everywhere, so the grant's HTTP — the metadata read, the
// start, the poll, the redemption, the gate's meta reads — runs in the
// main process over the bridge, which opens the system browser and
// fronts the app when the redirect lands.
const serverSignIn = createBridgedServerSignIn();
registerCapability('serverSignIn', () => serverSignIn);

// The backend wizard's probe (the sign-in step, Test connection, the
// enable gate) under the same law: this document's CSP forbids a
// WebSocket to any server, so MAIN opens the one-shot socket over its
// Node WebSocket and relays the result over the bridge.
registerCapability('backendProbe', createBridgedBackendProbe());

// A pairing code an administrator gave for this device, typed in the
// Sync row (the same law): MAIN makes the exchange with the server and
// relays the token it answers.
registerCapability('pairWithCode', createBridgedPairWithCode());

// A workspace's members and its public link, asked of the workspace's
// own server: MAIN holds the wire to the server its Org is bound to and
// relays the call.
const workspaceMembers = createBridgedWorkspaceMembers();
registerCapability('workspaceMembers', () => workspaceMembers);
const workspacePublicShare = createBridgedWorkspacePublicShare();
registerCapability('workspacePublicShare', () => workspacePublicShare);

// Named-browser opens for the extension-install CTAs — a store listing
// must land in the browser that will install the extension. Main falls
// back to the default browser when the named one isn't installed.
registerCapability('openUrlInBrowser', (url, browser) => window.oh.openInBrowser(url, browser));

// The diagnostic bundle's `logs/` folder: the error funnel's lines land
// in `main.log` through electron-log, and main hands over that file and
// its rotated predecessor as text; the bundle is composed and saved here.
registerCapability('readLogFiles', () => window.oh.logs.read());

// The bundle's redaction roots: main names its own folders (home, the
// app, its userData, its logs) so the composer can turn every path in
// the archive into a placeholder; the bound workspace folders come over
// the bridge. Nothing here is a file of the bundle.
registerCapability('diagnosticsRoots', () => window.oh.logs.roots());

// The saved-download toast's "Show in folder": main reveals a file it
// reported through `downloadDone`, and only such a file.
registerCapability('revealDownload', (path) => window.oh.downloads.reveal(path));

// The top bar's menu button on Windows / Linux: those windows are
// frameless, so the application menu has no native menu bar to live in
// and main pops it as a context menu under the button instead. macOS
// keeps the system menu bar — no registration, no button.
if (window.oh.platform !== 'darwin') {
  registerCapability('openAppMenu', (anchor) => window.oh.appMenu.popup(anchor));
}

// The Windows / Linux title-bar overlay takes the top bar's palette
// under the active variant; main reads the mode itself from the
// settings blob (the native menus, dialogs and frame follow it there).
// Registered on every platform — a report on macOS is simply kept for
// the overlay-less windows and costs one IPC per theme change.
registerCapability('applyWindowChrome', (palette) => void window.oh.windowChrome.apply(palette));

// The application menu's items that mirror a Keymap action — New…, New
// Tab, Import…, Close Tab, Settings… — show and take the Keymap's live
// chords; main keeps the last report for every menu it builds.
registerCapability('applyMenuShortcuts', (shortcuts) => void window.oh.menuShortcuts.apply(shortcuts));

// In-app updater (the updates plan): report a seen-but-not-installed
// update so the gear menu shows its dot. No `url` — the gear routes to
// the Settings update row, where download/restart run in-app.
registerCapability('getAppUpdate', async () => {
  const state = await hostBridge.call('oh.updates.getState');
  const pending = state.phase === 'available' || state.phase === 'downloading' || state.phase === 'downloaded';
  return pending && state.availableVersion !== null ? { version: state.availableVersion } : null;
});

// Release notes bundled at build time from the running version's
// canonical changelog entry (`changelog/desktop/<year>/<version>.md`,
// frontmatter stripped by the config's whats-new-entry plugin — never
// fetched at runtime). Backs the workbench's What's New tab; a version
// without an entry reports null and the tab affordances stay hidden.
registerCapability('getWhatsNew', () => (whatsNewNotes.length > 0 ? whatsNewNotes : null));

// Online release history for the What's New tab's "Previous releases"
// section — enhancement-only reads of the changelog feed's desktop
// stream, bridged to the main process because this document's CSP
// forbids dialing the feed. Null answers hide the section.
registerCapability('whatsNewHistory', () => ({
  list: async () => {
    try {
      return (await hostBridge.call('oh.whatsNew.history')).rows;
    } catch {
      return null;
    }
  },
  entryBody: async (version) => {
    try {
      return (await hostBridge.call('oh.whatsNew.historyEntry', { version })).body;
    } catch {
      return null;
    }
  },
}));

// Real pty sessions for the workbench Terminal tool window — the
// desktop is a pty host (node-pty in the main process); browser
// surfaces never register this, which drops the Terminal window from
// their dock registry. The preload wire is a single global data/exit
// stream; this adapter narrows it to per-session handles.
async function spawnTerminalSession(options: TerminalSpawnOptions): Promise<TerminalSession> {
  const result = await window.oh.terminal.spawn({
    cols: options.cols,
    rows: options.rows,
    ...(options.profile !== undefined
      ? {
          profile: {
            shell: options.profile.shell,
            args: [...options.profile.args],
            ...(options.profile.cwd !== undefined ? { cwd: options.profile.cwd } : {}),
          },
        }
      : {}),
    ...(options.cwd !== undefined ? { cwd: options.cwd } : {}),
  });
  if (!result.ok) throw new Error(result.error);
  const id = result.id;
  let disposed = false;
  return {
    id,
    write: (data) => window.oh.terminal.write({ id, data }),
    resize: (cols, rows) => window.oh.terminal.resize({ id, cols, rows }),
    onData: (listener) =>
      window.oh.terminal.onData((envelope) => {
        if (envelope.id === id) listener(envelope.data);
      }),
    onExit: (listener) =>
      window.oh.terminal.onExit((envelope) => {
        if (envelope.id === id) listener(envelope.exitCode);
      }),
    hasChildren: () => (disposed ? Promise.resolve(false) : window.oh.terminal.hasChildren({ id })),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      window.oh.terminal.kill({ id });
    },
  };
}

registerCapability('terminal', () => ({ spawn: spawnTerminalSession }));

// The workbench Proxy tool window — the desktop runs the daemon spine
// in-process (capture service + lifecycle lifeline over the same IPC
// lifeline transport the awareness pipe uses), so it drives the L7
// capture proxy. Browser surfaces never register this, which drops the
// Proxy window from their dock registry.
registerCapability('proxyCapture', () => true);

// The workbench Live Network tool window — the desktop's in-process
// daemon spine relays browser lifecycle streams from the connected
// extension over the same lifeline transport, so the live view has a
// source to attach. Browser surfaces never register this, which drops
// the window from their dock registry.
registerCapability('liveNetwork', () => true);

// The workbench Git tool window — the desktop's bridge reaches the
// workspace-tree runtime in-process, so the log/history surface has a
// live `oh.workspaceTree.*` verb table to read. Browser surfaces never
// register this, which drops the Git window from their dock registry.
registerCapability('workspaceGit', () => true);

// The workbench Activity Monitor tool window — the main process owns
// the app's processes and answers `oh.activityMonitor.sample` over the
// bridge. Browser surfaces never register this and render the window's
// desktop teaser.
registerCapability('activityMonitor', () => true);

// The server-admin plane — the desktop's in-process spine answers the
// `oh.daemon.*` admin channels as the operator, so the admin-status
// probe has a plane to ask. Hosts with no daemon never register this,
// which settles the probe denied without a dial.
registerCapability('serverAdmin', () => true);

// The MCP client snippets name this install's own program where main
// knows a better answer than the platform's standard location: on
// Windows, the program where the installer really put it, or the launch
// alias of a Windows package. Elsewhere main hands over nothing and the
// snippets keep the standard location.
const mcpClientCommand = window.oh.startupData.mcpClientCommand;
if (mcpClientCommand !== null) {
  registerCapability('mcpClientCommand', () => mcpClientCommand);
}

// An install follows the update channel its build was released on until
// its person chooses one: a beta build says so, and the channel setting
// then reads Beta while it is unset. A stable build registers nothing.
if (window.oh.startupData.updateChannelDefault === 'beta') {
  registerCapability('updateChannelDefault', () => 'beta');
}

// The two launch aliases of a Windows package: main reads them at each
// ask, and opens the Windows Settings page that holds their switches.
// No other install has aliases, so no other install registers this.
if (window.oh.startupData.windowsPackage) {
  registerCapability('packageAliases', () => ({
    read: () => window.oh.packageAliases.read(),
    openSettings: () => void window.oh.packageAliases.openSettings(),
  }));
  // Windows fetches a package's update and cannot withdraw it, so it is
  // fetched only when the person asks: nothing is downloaded ahead here.
  registerCapability('updatesOnRequest', () => true);
}

// Windows removes a package without asking it anything, so a package
// offers the removal of its own data and capture trust: main undoes
// trust and the browsers' keys, then closes the app and deletes the
// folder from a new start. No other install registers this.
if (window.oh.startupData.localDataRemoval) {
  registerCapability('removeLocalData', ({ force }) => hostBridge.call('oh.desktop.localData.remove', { force }));
}

// An install from the classic Windows installer can switch to the
// Windows package: main judges whether it may, and on the person's word
// starts the installer program the app carries. No other install
// registers this.
if (window.oh.startupData.packageSwitch) {
  registerCapability('packageSwitch', () => ({
    read: () => hostBridge.call('oh.desktop.packageSwitch.getState'),
    start: () => hostBridge.call('oh.desktop.packageSwitch.start'),
  }));
}

// A Windows package's start knows what became of the data a move handed
// over: taken in at this start, or still in the classic folder. Only such
// a start registers this; the notifications timeline says which.
const { packageDataTakenIn, packageDataLeftAt } = window.oh.startupData;
if (packageDataTakenIn || packageDataLeftAt !== null) {
  registerCapability('packageDataMove', () => ({ takenIn: packageDataTakenIn, leftAt: packageDataLeftAt }));
}

// A workflow's session steps run here: the main process opens the
// session a `listen` step names.
registerCapability('workflowSessionSteps', () => true);

// …and its schedule fires here: the main process hands a fire to the
// runner a press uses, so a workflow with session steps is fired whole.
registerCapability('workflowSessionSchedule', () => true);

// A run a person started is stopped here: the main process cuts the step
// in flight and writes nothing.
registerCapability('workflowRunStop', () => true);

// Listen, Send and Expect are offered in a step's type selector unless
// the build opts out (the workflow runs plan, Decisions log, S16 and S88).
if (__WORKFLOW_SESSION_AUTHORING__) registerCapability('workflowSessionAuthoring', () => true);

// The window keeps an identity mirror of its own: the main process holds
// the workspace store, so the window's identity feed hands the mirror the
// workspace list the window shows.
registerCapability('pageIdentityRealm', () => true);

// No `closeSurface` registration — the workbench window is the long-
// lived primary; nothing in shared UI should close it implicitly.
