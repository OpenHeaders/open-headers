/**
 * Workbench settings — custom pane components: the backend pane
 * (connections, device details), daemon tokens,
 * MCP pane, license pane, and keymap pane.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchSettingsPanes = {
  // ── Backend pane body ──────────────────────────────────────────────
  'workbench.settings.backendPane.learnMore': 'Learn more',
  'workbench.settings.backendPane.rowMenuAria': 'Actions for {label}',
  'workbench.settings.backendPane.tierZero.title.extension': 'This browser',
  'workbench.settings.backendPane.tierZero.title.desktop': 'This computer',
  'workbench.settings.backendPane.tierZero.title.web': 'This server',
  'workbench.settings.backendPane.tierZero.copy.extension':
    'Your workspaces live here. They are backed up and synced only through the places below.',
  'workbench.settings.backendPane.tierZero.copy.desktop':
    'Your workspaces live in the desktop app on this computer. They are backed up and synced only through the ' +
    'places below.',
  'workbench.settings.backendPane.tierZero.copy.web':
    'Your workspaces live on this server. Every browser and device that signs in here works on the same copies.',
  'workbench.settings.backendPane.tierZero.alwaysOn': 'Always on',
  'workbench.settings.backendPane.tierZero.administer': 'Administer…',

  // ── Backend pane: connections list ─────────────────────────────────
  'workbench.settings.backendPane.connections.title': 'Synced with',
  'workbench.settings.backendPane.connections.connectDesktop': 'Connect desktop app',
  'workbench.settings.backendPane.connections.signInServer': 'Sign in to a server…',
  'workbench.settings.backendPane.connections.emptyDesktopLine':
    'Sync across browsers on this computer: connect the desktop app.',
  'workbench.settings.backendPane.connections.emptyServerLine':
    'Sync across your devices or with a team: sign in to an OpenHeaders Server.',
  'workbench.settings.backendPane.connections.menu.connect': 'Connect',
  'workbench.settings.backendPane.connections.menu.disconnect': 'Disconnect',
  'workbench.settings.backendPane.connections.menu.rename': 'Rename',
  'workbench.settings.backendPane.connections.menu.changeAddress': 'Change address…',
  'workbench.settings.backendPane.connections.menu.remove': 'Remove…',
  'workbench.settings.backendPane.connections.rename.label': 'Connection name',
  'workbench.settings.backendPane.connections.place.desktopApp': 'Desktop app on this computer',
  'workbench.settings.backendPane.placement.section': 'New workspaces',
  'workbench.settings.backendPane.placement.label': 'Where they go',
  'workbench.settings.backendPane.placement.description': 'Change it anytime. Existing workspaces stay where they are.',
  'workbench.settings.backendPane.connections.writeFailed': 'Could not save the connection',
  'workbench.settings.backendPane.connections.status.connected': 'Connected',
  'workbench.settings.backendPane.connections.status.connecting': 'Connecting…',
  'workbench.settings.backendPane.connections.status.authRequired': 'Re-pair needed',
  'workbench.settings.backendPane.connections.status.error': 'Connection down',
  'workbench.settings.backendPane.connections.status.off': 'Off',
  'workbench.settings.backendPane.connections.autoConnect': 'Auto-connect',
  'workbench.settings.backendPane.connections.orgConflict':
    'Org “{org}” is already provided by {provider} — not joined',
  'workbench.settings.backendPane.connections.removedBackend': 'a removed connection',
  'workbench.settings.backendPane.connections.identityChanged.pending':
    'A different server answers at this address — “{next}” now, “{previous}” before. Not joined until you accept it.',
  'workbench.settings.backendPane.connections.identityChanged.accept': 'Accept new identity',
  'workbench.settings.backendPane.connections.identityChanged.replaced':
    '{place} is a different installation than before — its earlier workspaces are kept as local copies.',
  'workbench.settings.backendPane.connections.identityChanged.dismiss': 'Dismiss',

  // ── Backend pane: the row in progress ──────────────────────────────
  'workbench.settings.backendPane.signInRow.address.label': 'Server address',
  'workbench.settings.backendPane.signInRow.address.placeholder': 'Server address — oh.example.com',
  'workbench.settings.backendPane.signInRow.signIn': 'Sign in',
  'workbench.settings.backendPane.signInRow.tryAgain': 'Try again',
  'workbench.settings.backendPane.signInRow.connectAgain': 'Connect again',
  'workbench.settings.backendPane.signInRow.pair': 'Pair',
  'workbench.settings.backendPane.signInRow.openPlace': 'Open {place}',
  'workbench.settings.backendPane.signInRow.check.hint':
    "The address your administrator gave you: a name, name:port or the link to the server's page.",
  'workbench.settings.backendPane.signInRow.check.invalid.title': 'That does not read as an address.',
  'workbench.settings.backendPane.signInRow.check.invalid.detail':
    "A name, name:port or the link to the server's page.",
  'workbench.settings.backendPane.signInRow.check.looking': 'Looking for a server at {host}…',
  'workbench.settings.backendPane.signInRow.check.lookingQueued': 'The sign-in opens as soon as it answers.',
  'workbench.settings.backendPane.signInRow.check.server': 'OpenHeaders Server',
  'workbench.settings.backendPane.signInRow.check.method.password': 'You sign in on its page, with your own account.',
  'workbench.settings.backendPane.signInRow.check.method.sso': 'You sign in on its page, with {provider}.',
  'workbench.settings.backendPane.signInRow.check.method.code':
    'It takes a pairing code or a token from its administrator.',
  'workbench.settings.backendPane.signInRow.check.insecure':
    'Not encrypted. The sign-in and your data cross the network in the clear.',
  'workbench.settings.backendPane.signInRow.check.connected.title': 'Already connected — {place}.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.extension':
    'This browser syncs with that server now.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.desktop':
    'This computer syncs with that server now.',
  'workbench.settings.backendPane.signInRow.check.showInList': 'Show it in the list',
  'workbench.settings.backendPane.signInRow.check.desktopApp.title': 'That is the desktop app on this computer.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.listed': 'It is in the list already.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.offer': 'It connects in one click, with no sign-in.',
  'workbench.settings.backendPane.signInRow.check.other.title': '{host} answers, but it is not an OpenHeaders Server.',
  'workbench.settings.backendPane.signInRow.check.other.detail': "Use the address of the server's own page.",
  'workbench.settings.backendPane.signInRow.check.unclaimed.title': 'This server has no administrator yet.',
  'workbench.settings.backendPane.signInRow.check.unclaimed.detail':
    'Create one on its page. This checks again when you come back.',
  'workbench.settings.backendPane.signInRow.check.refused.title': '{host} answers, but does not accept that name.',
  'workbench.settings.backendPane.signInRow.check.refused.detail':
    "Its administrator adds the name to the server's allowed hosts. Its IP address works without that.",
  'workbench.settings.backendPane.signInRow.waiting.window': 'Waiting for you in the browser…',
  'workbench.settings.backendPane.signInRow.waiting.code': 'Approve the code in the browser…',
  'workbench.settings.backendPane.signInRow.waiting.openAgain': 'Open the page again',
  'workbench.settings.backendPane.signInRow.waiting.codeLabel': 'Sign-in code',
  'workbench.settings.backendPane.signInRow.waiting.linkHint': 'Browser did not open?',
  'workbench.settings.backendPane.signInRow.syncing': 'Syncing workspaces…',
  'workbench.settings.backendPane.signInRow.syncingAs': 'Signed in as {person}. Syncing workspaces…',
  'workbench.settings.backendPane.signInRow.credential.offer': 'Have a pairing code or token?',
  'workbench.settings.backendPane.signInRow.credential.codeLabel': 'Pairing code',
  'workbench.settings.backendPane.signInRow.credential.tokenLabel': 'Token',
  'workbench.settings.backendPane.signInRow.credential.tokenPlaceholder': 'Paste a token',
  'workbench.settings.backendPane.signInRow.credential.useToken': 'Use a token instead',
  'workbench.settings.backendPane.signInRow.credential.useCode': 'Use a pairing code instead',
  'workbench.settings.backendPane.signInRow.credential.usePage': "Sign in on the server's page instead",
  'workbench.settings.backendPane.signInRow.credential.codeRefused': 'That code was not accepted.',
  'workbench.settings.backendPane.signInRow.credential.tokenRefused': 'That token was not accepted.',
  'workbench.settings.backendPane.signInRow.credential.refusedDetail': 'Get a fresh one and try again.',
  'workbench.settings.backendPane.signInRow.landed.synced': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} workspace synced.', other: '{count} workspaces synced.' }),
  'workbench.settings.backendPane.signInRow.landed.open': '{name} is open.',
  'workbench.settings.backendPane.signInRow.landed.none.title': 'No workspaces are shared with you yet.',
  'workbench.settings.backendPane.signInRow.landed.none.detail': 'An administrator grants them.',
  'workbench.settings.backendPane.signInRow.landed.signedInAs': 'Signed in as {person}.',
  'workbench.settings.backendPane.signInRow.landed.signedInAgainAs': 'Signed in again as {person}.',
  'workbench.settings.backendPane.signInRow.landed.notYou': 'Not you?',
  'workbench.settings.backendPane.signInRow.landed.dismiss': 'Dismiss',
  'workbench.settings.backendPane.signInRow.check.silent.title': 'Nothing answered at {host}.',
  'workbench.settings.backendPane.signInRow.check.silent.detail':
    "Check the address, and that this device is on the server's network or VPN.",
  'workbench.settings.backendPane.signInRow.check.throttled.title':
    '{host} is refusing requests from this device for now.',
  'workbench.settings.backendPane.signInRow.check.throttled.detail': 'Try again later.',
  'workbench.settings.backendPane.signInRow.ending.declined': "The sign-in was declined on the server's page.",
  'workbench.settings.backendPane.signInRow.ending.closed': 'The sign-in did not finish in the browser.',
  'workbench.settings.backendPane.signInRow.ending.expired': 'The sign-in request expired before it was approved.',
  'workbench.settings.backendPane.signInRow.ending.lost': 'The server no longer holds this sign-in request.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.title': '{host} has too many sign-ins waiting.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.detail': 'Try again in a few minutes.',
  'workbench.settings.backendPane.signInRow.ending.forbidden': '{host} refused the sign-in request from this device.',
  'workbench.settings.backendPane.signInRow.ending.error': 'The sign-in could not be started.',
  'workbench.settings.backendPane.signInRow.ending.blocked.title': 'Signed in, but the live connection is blocked.',
  'workbench.settings.backendPane.signInRow.ending.blocked.detail':
    'A proxy in front of the server must let WebSocket connections through.',
  'workbench.settings.backendPane.signInRow.ending.credentialRefused': 'The server did not accept this sign-in.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.extension':
    'This server is newer than this extension.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.desktop': 'This server is newer than this app.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.extension': 'Update the extension, then sign in.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.desktop': 'Update the app, then sign in.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.extension':
    'This server is older than this extension.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.desktop': 'This server is older than this app.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.detail':
    'Its administrator updates it, then you sign in.',
  'workbench.settings.backendPane.signInRow.desktop.pairing': 'Pairing…',
  'workbench.settings.backendPane.signInRow.desktop.notPaired': 'Not paired',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.title':
    'The desktop app did not answer, or could not verify this browser.',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.detail': 'Open it on this computer, then try again.',
  'workbench.settings.backendPane.signInRow.desktop.verifiedOnly':
    'A pairing code is not an option here: "Require verified pairing" is on.',
  'workbench.settings.backendPane.signInRow.desktop.useCode': 'Pair with a code instead',
  'workbench.settings.backendPane.signInRow.desktop.useHandOff': 'Try automatic pairing instead',
  'workbench.settings.backendPane.signInRow.desktop.codeLabel':
    'Pairing code — from the desktop app: Backup and Sync › Your devices › Pair a device',
  'workbench.settings.backendPane.signInRow.desktop.toast.connected': 'Connected to the desktop app.',
  'workbench.settings.backendPane.signInRow.repair.signInNeeded': 'Sign-in needed',
  'workbench.settings.backendPane.signInRow.repair.pairingNeeded': 'Pairing needed',
  'workbench.settings.backendPane.signInRow.repair.signInAgain': 'Sign in again',
  'workbench.settings.backendPane.signInRow.repair.pairAgain': 'Pair again',
  'workbench.settings.backendPane.signInRow.repair.checking': 'Checking…',
  'workbench.settings.backendPane.signInRow.change.placeholder': 'New address',
  'workbench.settings.backendPane.signInRow.change.staysConnected':
    '{place} stays connected at its current address until you save.',
  'workbench.settings.backendPane.signInRow.change.answers': '{place} answers at this address.',
  'workbench.settings.backendPane.signInRow.change.current': 'This is its current address.',
  'workbench.settings.backendPane.signInRow.change.different.title': 'A different server answers at this address.',
  'workbench.settings.backendPane.signInRow.change.different.detail': 'Sign in to it as its own connection.',
  'workbench.settings.backendPane.signInRow.change.blocked': 'The live connection is blocked at this address.',
  'workbench.settings.backendPane.signInRow.change.saved': 'Connected at the new address.',
  'workbench.settings.backendPane.signInRow.toast.connected': ({ place, count }, locale) =>
    plural(locale, Number(count), {
      one: `Connected to ${String(place)}. {count} workspace synced.`,
      other: `Connected to ${String(place)}. {count} workspaces synced.`,
    }),
  'workbench.settings.backendPane.signInRow.toast.connectedNone':
    'Connected to {place}. No workspaces are shared with you yet.',
  'workbench.settings.backendPane.signInRow.toast.signedInAgain': 'Signed in to {place} again.',

  // ── Backend pane: probe-gated enable ───────────────────────────────
  'workbench.settings.backendPane.enable.orgNotJoined':
    "{label} connected, but its Org wasn't joined — see the connection row.",

  // ── Backend pane: remove flow ──────────────────────────────────────
  'workbench.settings.backendPane.remove.confirmTitle': 'Remove {label}?',
  'workbench.settings.backendPane.remove.confirmBody':
    'Its address and pairing are forgotten. Nothing was synced from it yet.',
  'workbench.settings.backendPane.remove.aria': 'Remove {label}',
  'workbench.settings.backendPane.remove.removed': 'Removed {label}.',
  'workbench.settings.backendPane.remove.workspaceCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} workspace', other: '{count} workspaces' }),
  'workbench.settings.backendPane.remove.body.prefix': 'This connection provides',
  'workbench.settings.backendPane.remove.body.suffix':
    'with {workspaces} synced to this device. Its own data is never touched — choose what happens to the local copies.',
  'workbench.settings.backendPane.remove.outcomeAria': 'Removal outcome',
  'workbench.settings.backendPane.remove.recommendedBadge': 'Recommended',
  'workbench.settings.backendPane.remove.keep.title': 'Keep local copies',
  'workbench.settings.backendPane.remove.keep.description':
    '{orgs} stop syncing. The {workspaces} stay on this device as offline local data.',
  'workbench.settings.backendPane.remove.discard.title': 'Discard local copies',
  'workbench.settings.backendPane.remove.discard.description':
    'Each workspace is first backed up to a downloaded file, then deleted from this device. Connecting again later ' +
    'syncs them down again.',
  'workbench.settings.backendPane.remove.discard.includeSecrets':
    'Include vault secrets in the backup files (plaintext — keep the files safe)',
  'workbench.settings.backendPane.remove.removeBackend': 'Remove connection',
  'workbench.settings.backendPane.remove.backupThenRemove': 'Back up, then remove',
  'workbench.settings.backendPane.remove.progress.removing': 'Removing connection…',
  'workbench.settings.backendPane.remove.progress.preparing': 'Preparing backups…',
  'workbench.settings.backendPane.remove.progress.backingUp': 'Backing up "{name}"…',
  'workbench.settings.backendPane.remove.progress.deleting': 'Deleting "{name}"…',
  'workbench.settings.backendPane.remove.keepDone':
    'Removed {label}. {orgs} stopped syncing; {workspaces} stay on this device.',
  'workbench.settings.backendPane.remove.discardDone':
    'Removed {label}. Backed up and deleted {workspaces}; {orgs} unbound.',
  'workbench.settings.backendPane.remove.discardStayedTitle': ({ label, count }, locale) =>
    plural(locale, Number(count), {
      one: `Removed ${String(label)}, but {count} workspace stayed`,
      other: `Removed ${String(label)}, but {count} workspaces stayed`,
    }),
  'workbench.settings.backendPane.remove.discardStayedBody': 'Could not delete: {names}. They remain as local data.',
  'workbench.settings.backendPane.remove.backupFailedTitle': 'Backup of "{name}" failed',
  'workbench.settings.backendPane.remove.backupFailedBody': 'Export did not complete. Nothing was removed.',

  // ── Backend pane: pair with a code ─────────────────────────────────
  'workbench.settings.backendPane.pair.pairWithCode': 'Pair with a code',
  'workbench.settings.backendPane.pair.fail.generic': 'Pairing failed. Try again.',

  // ── Backend pane: port validation hints ────────────────────────────
  // The IANA boundary numbers (1024 / 49152 / 65535) are protocol
  // constants, embedded literally rather than interpolated.
  'workbench.settings.backendPane.port.missing': 'Enter a port.',
  'workbench.settings.backendPane.port.notInteger': 'Port must be a whole number.',
  'workbench.settings.backendPane.port.privileged':
    'Ports below 1024 are privileged and need elevated permissions — pick 1024 or higher.',
  'workbench.settings.backendPane.port.aboveMax': 'Port must be 65535 or below.',
  'workbench.settings.backendPane.port.ephemeral':
    'Ports 49152–65535 are the range the OS hands out for outgoing connections; a listener here can intermittently fail to bind. A port from 1024–49151 is more reliable.',

  // ── Backend pane: LAN-peers confirm ────────────────────────────────
  'workbench.settings.backendPane.lan.confirmTitle': 'Allow LAN peers?',
  'workbench.settings.backendPane.lan.confirmOk': 'Allow LAN peers',
  'workbench.settings.backendPane.lan.confirmCancel': 'Keep loopback only',
  'workbench.settings.backendPane.lan.confirmBody':
    'The desktop app will listen on every local network interface so other devices on your network can connect. ' +
    'Every connection, from your network or from this computer, must present a paired token; there is no ' +
    'token-free path. Devices pair with the code the app shows (or paste a token into Backup and Sync › Sync).',

  // ── Backend pane: offline fallback order ───────────────────────────
  'workbench.settings.backendPane.fallback.empty':
    'No hosts have enlisted yet. A browser joins this list once it holds the seed for an exclusive Live Workflow in this workspace.',
  'workbench.settings.backendPane.fallback.saveFailed': 'Failed to save the new order',
  'workbench.settings.backendPane.fallback.removeFailed': 'Failed to remove the host',
  'workbench.settings.backendPane.fallback.dragAria': 'Drag to reorder',
  'workbench.settings.backendPane.fallback.selfTag': 'This browser',
  'workbench.settings.backendPane.fallback.pruneTitle': 'Remove this host?',
  'workbench.settings.backendPane.fallback.pruneBody':
    "It rejoins automatically if it still holds an exclusive workflow's seed.",

  // ── Keymap pane body ───────────────────────────────────────────────
  'workbench.settings.keymapPane.searchPlaceholder': 'Search shortcuts',
  'workbench.settings.keymapPane.noMatches': 'No shortcuts match your search.',
  'workbench.settings.keymapPane.recording': 'Press keys…',
  'workbench.settings.keymapPane.unbound': 'Not bound',
  'workbench.settings.keymapPane.recordTip': 'Click to record a new shortcut',
  'workbench.settings.keymapPane.recordAria': 'Change shortcut for {label}',
  'workbench.settings.keymapPane.unbind': 'Remove shortcut',
  'workbench.settings.keymapPane.unbindAria': 'Remove shortcut for {label}',
  'workbench.settings.keymapPane.resetAria': 'Reset shortcut for {label}',
  'workbench.settings.keymapPane.conflictSummary': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} shortcut has a conflicting assignment',
      other: '{count} shortcuts have conflicting assignments',
    }),
  'workbench.settings.keymapPane.conflictShowOnly': 'Show conflicts',
  'workbench.settings.keymapPane.conflictShowAll': 'Show all shortcuts',
  'workbench.settings.keymapPane.conflictBadgeAria': 'Shortcut conflict',
  'workbench.settings.keymapPane.conflictTooltip': 'Also assigned to: {labels}',
  'workbench.settings.keymapPane.reservedBadgeAria': 'Reserved shortcut',
  'workbench.settings.keymapPane.reservedBrowser':
    'The browser reserves this shortcut — it may act on it before it reaches the app.',
  'workbench.settings.keymapPane.reservedSystem':
    'The operating system reserves this shortcut — it may act on it before it reaches the app.',
  'workbench.settings.keymapPane.editorKeyBadgeAria': 'Code editor key',
  'workbench.settings.keymapPane.editorKeyTaken':
    "In a code editor, this shortcut runs in place of the editor's own key: {action}.",
  'workbench.settings.keymapPane.editorKeyOwn': "In a code editor, this shortcut is the editor's own key: {action}.",
  'workbench.settings.keymapPane.editorAction.twoKeyShortcuts': 'Two-Key Shortcuts',
  'workbench.settings.keymapPane.editorAction.outdentLine': 'Outdent Line',
  'workbench.settings.keymapPane.editorAction.indentLine': 'Indent Line',
  'workbench.settings.keymapPane.editorAction.blockComment': 'Toggle Block Comment',
  'workbench.settings.keymapPane.menuKeyBadgeAria': 'Menu key',
  'workbench.settings.keymapPane.menuKeyTaken': "This shortcut runs in place of the app menu's own key: {item}.",
  'workbench.settings.keymapPane.menuKeyOwn': "This shortcut is the app menu's own key: {item}.",
  'workbench.settings.keymapPane.menuItem.closeWindow': 'Close Window',
  'workbench.settings.keymapPane.textViewKeyBadgeAria': 'Text or view key',
  'workbench.settings.keymapPane.textViewKeyTaken': 'This shortcut runs in place of {item}.',
  'workbench.settings.keymapPane.textViewKeyOwn': 'This shortcut is the key for {item}.',
  'workbench.settings.keymapPane.textViewKey.cut': 'Cut',
  'workbench.settings.keymapPane.textViewKey.paste': 'Paste',
  'workbench.settings.keymapPane.textViewKey.selectAll': 'Select All',
  'workbench.settings.keymapPane.textViewKey.undo': 'Undo',
  'workbench.settings.keymapPane.textViewKey.redo': 'Redo',
  'workbench.settings.keymapPane.textViewKey.zoomIn': 'Zoom In',
  'workbench.settings.keymapPane.textViewKey.zoomOut': 'Zoom Out',
  'workbench.settings.keymapPane.alwaysAnswers': "Also answers in the terminal and in a code editor's find box.",
  'workbench.settings.keymapPane.alwaysAnswersFindBox': "Also answers in a code editor's find box.",
  'workbench.settings.keymapPane.lookupTip': 'Find actions by pressing their shortcut',
  'workbench.settings.keymapPane.lookupAria': 'Find action by shortcut',
  'workbench.settings.keymapPane.lookupEmpty': 'No action is bound to {chord}.',
  'workbench.settings.keymapPane.conflictPrompt': '{chord} is already assigned to: {labels}',
  'workbench.settings.keymapPane.conflictReassign': 'Reassign',
  'workbench.settings.keymapPane.conflictKeepBoth': 'Keep both',
  'workbench.settings.keymapPane.presetAria': 'Keymap preset',
  'workbench.settings.keymapPane.presetSection': 'Keymap',
  'workbench.settings.keymapPane.presetRestore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Restore preset ({count} customization)',
      other: 'Restore preset ({count} customizations)',
    }),
  'workbench.settings.keymapPane.presetRestoreTip': 'Reset every customized shortcut to the active preset.',

  // ── Daemon token ledger (shared by Backend + MCP panes) ────────────
  'workbench.settings.backendTokens.sectionTitle': 'Paired devices',
  'workbench.settings.backendTokens.sectionBlurb':
    'Each device that connects to this back-end authenticates with an access token. Connected devices are highlighted; rotate a token to issue a fresh secret and retire the old one.',
  'workbench.settings.backendTokens.labelPlaceholder': "Label (optional) — e.g. 'alice's phone'",
  'workbench.settings.backendTokens.bindUserPlaceholder': 'Bind to user (optional)',
  'workbench.settings.backendTokens.generate': 'Generate token',
  'workbench.settings.backendTokens.pairDevice': 'Pair a device',
  'workbench.settings.backendTokens.explainer.intro': 'Both add a token below.',
  'workbench.settings.backendTokens.explainer.generateText':
    'shows you the secret to copy and paste into the device yourself.',
  'workbench.settings.backendTokens.explainer.pairText':
    'shows a short code the device enters under Backup and Sync › Sync › Pair with a code (or opens a link, as a fallback) — use it when someone else sets up the device.',
  'workbench.settings.backendTokens.empty':
    "No devices yet. Generate a token and paste it into the device's Backup and Sync › Sync, or pair a device and have it enter the code there.",
  'workbench.settings.backendTokens.mintFailed': 'Failed to mint token: {message}',
  'workbench.settings.backendTokens.rotateFailed': 'Failed to rotate: {message}',
  'workbench.settings.backendTokens.revokeFailed': 'Failed to revoke: {message}',
  'workbench.settings.backendTokens.revokedDevice': 'Token revoked. Any device using it was disconnected.',
  'workbench.settings.backendTokens.revokedSession': 'Session revoked. The user was signed out.',
  'workbench.settings.backendTokens.rotate': 'Rotate',
  'workbench.settings.backendTokens.revoke': 'Revoke',
  'workbench.settings.backendTokens.rotateConfirmTitle': 'Rotate this token?',
  'workbench.settings.backendTokens.rotateConfirmBody':
    'A fresh secret is minted and the current one is revoked. The device must be given the new token before it can reconnect.',
  'workbench.settings.backendTokens.revokeConfirmTitle': 'Revoke this token?',
  'workbench.settings.backendTokens.revokeConfirmBody':
    "Any device currently using it is disconnected immediately and can't reconnect.",
  'workbench.settings.backendTokens.revokeSessionConfirmTitle': 'Revoke this session?',
  'workbench.settings.backendTokens.revokeSessionConfirmBody':
    'The user is signed out and disconnected immediately. They must log in through the identity provider again.',
  'workbench.settings.backendTokens.revokedTag': 'Revoked {when}',
  'workbench.settings.backendTokens.connectedTag': 'Connected',
  'workbench.settings.backendTokens.expiredTag': 'Expired',
  'workbench.settings.backendTokens.unlabeled': '(unlabeled)',
  'workbench.settings.backendTokens.unbound': '(unbound)',
  'workbench.settings.backendTokens.meta.device': 'id {id} · created {created} · last used {lastUsed}',
  'workbench.settings.backendTokens.meta.boundUser': 'user {user}',
  'workbench.settings.backendTokens.meta.session':
    'signed in {signedIn} · expires {expires} · last seen {lastSeen} · id {id}',
  'workbench.settings.backendTokens.ssoTitle': 'SSO sessions',
  'workbench.settings.backendTokens.ssoBlurb':
    'Each SSO login mints a session that expires on its own. Revoke one to sign the user out immediately — they must log in through the identity provider again.',
  'workbench.settings.backendTokens.secretTitle': 'Copy this token now',
  'workbench.settings.backendTokens.secretTitleRotated': 'Copy the rotated token now',
  'workbench.settings.backendTokens.secretBody':
    'The back-end stores only a hash of this value. Once this dialog closes the secret cannot be recovered — if you lose it, revoke the token and mint a new one.',
  'workbench.settings.backendTokens.secretBodyRotated':
    'The previous token is now revoked — give this new secret to the device so it can reconnect. The back-end stores only a hash of this value. Once this dialog closes the secret cannot be recovered — if you lose it, revoke the token and mint a new one.',
  'workbench.settings.backendTokens.secretSaved': "I've saved it",

  // ── Daemon pairing modal ────────────────────────────────────────────
  'workbench.settings.backendTokens.pairModal.done': 'Done',
  'workbench.settings.backendTokens.pairModal.allocating': 'Allocating code…',
  'workbench.settings.backendTokens.pairModal.startFailed': 'Could not start pairing',
  'workbench.settings.backendTokens.pairModal.expiredTitle': 'Pairing expired',
  'workbench.settings.backendTokens.pairModal.expiredBody':
    'The 5-minute window elapsed without a confirmation. Close this dialog and click Pair a device again to start over.',
  'workbench.settings.backendTokens.pairModal.pairedTitle': 'Paired',
  'workbench.settings.backendTokens.pairModal.pairedBody':
    "The device confirmed the code. A fresh access token was issued and saved on that device; it appears in the list below. If the device can't connect, revoke the entry and pair again.",
  'workbench.settings.backendTokens.pairModal.intro.part1': 'On the other device, open',
  'workbench.settings.backendTokens.pairModal.intro.settingsPath': 'Backup and Sync › Sync',
  'workbench.settings.backendTokens.pairModal.intro.part2': ', point its',
  'workbench.settings.backendTokens.pairModal.intro.address': 'Backend address',
  'workbench.settings.backendTokens.pairModal.intro.part3': 'at this app, then click',
  'workbench.settings.backendTokens.pairModal.intro.part4': 'and enter:',
  'workbench.settings.backendTokens.pairModal.codeLabel': 'Pairing code',
  'workbench.settings.backendTokens.pairModal.expiresIn': 'expires in {remaining}',
  'workbench.settings.backendTokens.pairModal.addressListLabel': 'Backend address for this app',
  'workbench.settings.backendTokens.pairModal.fallback.prefix': 'No',
  'workbench.settings.backendTokens.pairModal.fallback.suffix':
    'option on that device? Open one of these links there instead — it serves a page that hands over a token to paste by hand.',

  // ── Command-line access card (MCP pane) ────────────────────────────
  'workbench.settings.cliAccess.sectionTitle': 'CLI access',
  'workbench.settings.cliAccess.sectionBlurb':
    'One click connects the oh command-line tool on this machine to the app — an access token is created and saved for it, no copying.',
  'workbench.settings.cliAccess.statusUnconfigured': 'The CLI on this machine is not connected yet.',
  'workbench.settings.cliAccess.statusConfigured': 'CLI connected as {label}.',
  'workbench.settings.cliAccess.statusStale':
    'The saved CLI token is no longer valid — set up access again to reconnect.',
  'workbench.settings.cliAccess.statusExternal':
    'The CLI is currently connected to a different back-end ({url}). Setting up access here points it at this app instead.',
  'workbench.settings.cliAccess.statusMalformed': 'The CLI config file can’t be read: {message}',
  'workbench.settings.cliAccess.pathNote': 'Saved in {path}',
  'workbench.settings.cliAccess.setUp': 'Set up CLI access',
  'workbench.settings.cliAccess.rotate': 'Rotate CLI access',
  'workbench.settings.cliAccess.connectHere': 'Connect to this app',
  'workbench.settings.cliAccess.provisioned': 'CLI access set up — oh now works in any terminal on this machine.',
  'workbench.settings.cliAccess.rotated': 'CLI token rotated — the previous token is revoked.',
  'workbench.settings.cliAccess.provisionFailed': 'CLI setup failed: {message}',

  // ── MCP pane body ──────────────────────────────────────────────────
  'workbench.settings.mcpPane.connect.title': 'Connect a client',
  'workbench.settings.mcpPane.connect.blurb':
    'Pick your client, replace the token placeholder with an access token, and adjust the app path if you ' +
    'installed somewhere else. The app must be running for clients to connect.',
  'workbench.settings.mcpPane.tokensHome': 'Access tokens are minted and revoked under',
  'workbench.settings.mcpPane.aliasOff': 'This command needs the “{name}” alias turned on in Windows.',
  'workbench.settings.mcpPane.snippet.claudeDesktopTitle': 'claude_desktop_config.json — merge into the existing file',
  'workbench.settings.mcpPane.snippet.runOnceTitle': 'Run once in a terminal',
  'workbench.settings.mcpPane.snippet.cliTitle': 'Run once in a terminal — later oh runs need no flags',
  'workbench.settings.mcpPane.snippet.httpTitle': 'For clients that speak streamable HTTP directly',

  // ── MCP consent (Add-ons popover dialog + TUI-gate checkbox info) ──
  'workbench.settings.mcpConsent.title': 'Turn on the MCP server',
  'workbench.settings.mcpConsent.body':
    'Agent clients and the oh TUI talk to this app over the MCP server, which is currently off.',
  'workbench.settings.mcpConsent.info.title': 'MCP server',
  'workbench.settings.mcpConsent.info.summary':
    'MCP clients reach this app through the back-end’s /mcp endpoint (Model Context Protocol over streamable ' +
    'HTTP). The mcp.enabled setting gates that endpoint — while it’s off the endpoint returns 404. Clients ' +
    'authenticate with the same access tokens as every other connection.',
  'workbench.settings.mcpConsent.ok': 'Turn on',

  // ── License pane body ──────────────────────────────────────────────
  'workbench.settings.licensePane.invalid.malformed': 'The installed file is not a license key.',
  'workbench.settings.licensePane.invalid.schema-mismatch':
    'The installed license does not match any schema this version supports.',
  'workbench.settings.licensePane.invalid.unknown-kid':
    'The installed license is signed with a key this build does not trust.',
  'workbench.settings.licensePane.invalid.bad-signature':
    'The installed license failed signature verification — the text was altered after signing.',
  'workbench.settings.licensePane.installed': 'License installed',
  'workbench.settings.licensePane.removed': 'License removed — back on the free tier',
  'workbench.settings.licensePane.removeFailed': 'Failed to remove license: {message}',
  'workbench.settings.licensePane.freeTier.title': 'Free tier',
  'workbench.settings.licensePane.freeTier.body':
    'Everything in Open Headers today is included — a server’s first {limit} seats are free. Install a license key to raise the seat limit.',
  'workbench.settings.licensePane.invalidAlert.title': 'Installed license is not usable',
  'workbench.settings.licensePane.invalidAlert.body':
    'The app keeps running on the free tier (the first {limit} seats). Paste a fresh key below or contact support.',
  'workbench.settings.licensePane.grace.title': 'License expired — grace period active',
  'workbench.settings.licensePane.grace.body':
    'This license expired on {expiredOn}. Renew before {graceEndsOn} — after that, creating or reactivating users falls back to the free limit of {limit}. Existing users keep logging in and no data is ever affected.',
  'workbench.settings.licensePane.expired.title': 'License and grace period have ended',
  'workbench.settings.licensePane.expired.body':
    'New user creation and reactivation now follow the free limit of {limit} seats. Existing users keep logging in, existing workspaces keep working, and no data is ever affected. Install a renewed key to restore the licensed seat count.',
  'workbench.settings.licensePane.getLicenseCta': 'Get a license',
  'workbench.settings.licensePane.renewLicenseCta': 'Renew license',
  'workbench.settings.licensePane.detailsSection': 'License',
  'workbench.settings.licensePane.detail.licensedTo': 'Licensed to',
  'workbench.settings.licensePane.detail.contact': 'Contact',
  'workbench.settings.licensePane.detail.paidSeats': 'Paid seats',
  'workbench.settings.licensePane.paidSeats.ended': '{seats}, ended with the license',
  'workbench.settings.licensePane.seatsSection': 'Seats',
  'workbench.settings.licensePane.detail.admits': 'Admits',
  'workbench.settings.licensePane.detail.inUse': 'In use',
  'workbench.settings.licensePane.detail.paidSeatsNeeded': 'Paid seats needed',
  'workbench.settings.licensePane.admits.withPaid': ({ count, free }, locale) =>
    plural(locale, Number(count), {
      one: `{count} seat (the first ${String(free)} are free)`,
      other: `{count} seats (the first ${String(free)} are free)`,
    }),
  'workbench.settings.licensePane.admits.freeOnly': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} seat, free',
      other: '{count} seats, all free',
    }),
  'workbench.settings.licensePane.inUse.count': '{used} of {limit}',
  'workbench.settings.licensePane.needed.cover': ({ count, needed }, locale) =>
    plural(locale, Number(count), {
      one: `${String(needed)}, to cover the {count} seat in use`,
      other: `${String(needed)}, to cover the {count} seats in use`,
    }),
  'workbench.settings.licensePane.needed.eachMore': '1 more for each person you add',
  'workbench.settings.licensePane.needed.each': '1 for each person you add',
  'workbench.settings.licensePane.needed.none': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'None: {count} seat is open',
      other: 'None: {count} seats are open',
    }),
  'workbench.settings.licensePane.detail.validUntil': 'Valid until',
  'workbench.settings.licensePane.detail.licenseId': 'License id',
  'workbench.settings.licensePane.tag.active': 'Active',
  'workbench.settings.licensePane.tag.offline': 'Offline license',
  'workbench.settings.licensePane.removeConfirm.title': 'Remove this license?',
  'workbench.settings.licensePane.removeConfirm.body':
    'The app reverts to the free tier (the first {limit} seats). No data is affected.',
  'workbench.settings.licensePane.removeConfirm.ok': 'Remove',
  'workbench.settings.licensePane.removeButton': 'Remove license',
  'workbench.settings.licensePane.replaceTitle': 'Replace license',
  'workbench.settings.licensePane.installTitle': 'Install a license',
  'workbench.settings.licensePane.pastePlaceholder': 'Paste your license key (oh-license.…)',
  'workbench.settings.licensePane.installButton': 'Install',
  'workbench.settings.licensePane.loadFromFile': 'Load from file…',

  // ── System-plane proxy section (the request-engine proxy design P3) ─
  'workbench.settings.systemProxy.section': 'Proxy',
  'workbench.settings.systemProxy.previewSection': 'Route Preview',
  'workbench.settings.systemProxy.introNote':
    'Device-local and never synced — everything follows it unless a request sets its own proxy mode.',
  'workbench.settings.systemProxy.mode.label': 'Mode',
  'workbench.settings.systemProxy.mode.infoTitle': 'Proxy modes',
  'workbench.settings.systemProxy.mode.infoSummary':
    'How this device decides the route each request, WebSocket session, and gRPC call takes.',
  'workbench.settings.systemProxy.mode.infoHeading': 'Modes',
  'workbench.settings.systemProxy.mode.system': 'System',
  'workbench.settings.systemProxy.mode.systemDesc':
    'Follow this machine’s own proxy configuration — system settings, PAC files, and auto-discovery — exactly like the browser does. The default; an unmanaged machine simply connects directly.',
  'workbench.settings.systemProxy.system.valuesLabel': 'System values',
  'workbench.settings.systemProxy.system.sourcedNote':
    'Read from this machine ({source}) — resolution still answers per URL.',
  'workbench.settings.systemProxy.system.unavailable': 'The system configuration could not be read: {message}',
  'workbench.settings.systemProxy.mode.manual': 'Manual',
  'workbench.settings.systemProxy.mode.manualDesc':
    'One proxy for everything — HTTP, HTTPS, or SOCKS5 by URL scheme — with vault credentials and a bypass list.',
  'workbench.settings.systemProxy.mode.pac': 'PAC',
  'workbench.settings.systemProxy.mode.pacDesc':
    'A PAC file by URL or local path decides per URL. The script runs only inside the sandboxed browser network stack, never in the app.',
  'workbench.settings.systemProxy.mode.off': 'Off',
  'workbench.settings.systemProxy.mode.offDesc': 'Always connect directly, whatever the machine says.',
  'workbench.settings.systemProxy.manual.url': 'Proxy',
  'workbench.settings.systemProxy.manual.urlPlaceholder': 'No proxy — direct connection',
  'workbench.settings.systemProxy.manual.urlExample': 'e.g. http://proxy.example:8080 or socks5://proxy.example:1080',
  'workbench.settings.systemProxy.manual.urlError':
    'Enter host:port or an http://, https://, or socks5:// proxy URL — SOCKS4 isn’t supported.',
  'workbench.settings.systemProxy.manual.credentials': 'Credentials',
  'workbench.settings.systemProxy.manual.credentialsPlaceholder': 'No authentication',
  'workbench.settings.systemProxy.manual.credentialsEmpty': 'No string entries in this device’s vault yet.',
  'workbench.settings.systemProxy.manual.credentialsManage': 'Manage credentials in the vault',
  'workbench.settings.systemProxy.manual.bypass': 'Bypass list',
  'workbench.settings.systemProxy.manual.bypassPlaceholder': 'No bypass — every host uses the proxy',
  'workbench.settings.systemProxy.manual.bypassExample': 'e.g. localhost, .internal.example, 10.0.0.0/8',
  'workbench.settings.systemProxy.manual.bypassError':
    'Comma-separated entries only — no spaces inside an entry, no scheme.',
  'workbench.settings.systemProxy.manual.supported': 'Supported',
  'workbench.settings.systemProxy.pac.source': 'PAC',
  'workbench.settings.systemProxy.pac.sourcePlaceholder': 'No PAC URL — direct connection',
  'workbench.settings.systemProxy.pac.sourceExample': 'e.g. https://proxy.example/proxy.pac',
  'workbench.settings.systemProxy.pac.sourceError': 'Must be an http:// or https:// PAC URL.',
  'workbench.settings.systemProxy.pac.kindUrl': 'URL',
  'workbench.settings.systemProxy.pac.kindFile': 'File',
  'workbench.settings.systemProxy.pac.filePlaceholder': 'No PAC file — direct connection',
  'workbench.settings.systemProxy.pac.fileExample': 'e.g. /path/to/proxy.pac',
  'workbench.settings.systemProxy.pac.fileError': 'Must be an absolute file path.',
  'workbench.settings.systemProxy.pac.browse': 'Browse…',
  'workbench.settings.systemProxy.saveFailed': 'The setting could not be saved: {message}',
  'workbench.settings.systemProxy.previewPlaceholder': 'Preview a URL — what route would it take?',
  'workbench.settings.systemProxy.previewButton': 'Resolve',

  // ── Proxy trust pane body (the proxy-security design §2.3 consent posture) ─
  'workbench.settings.proxyTrustPane.intro':
    'Decrypting HTTPS traffic needs a certificate authority created on this machine. Nothing is installed until you set up trust here, and everything installed here can be removed here.',
  'workbench.settings.proxyTrustPane.refresh': 'Re-check',
  'workbench.settings.proxyTrustPane.loadFailed': 'Trust state could not be read: {message}',
  'workbench.settings.proxyTrustPane.ca.title': 'Certificate Authority',
  'workbench.settings.proxyTrustPane.ca.none':
    'No certificate authority exists yet. One is created on this machine the first time you set up trust — it is never shipped with the app and its private key never leaves this computer.',
  'workbench.settings.proxyTrustPane.ca.subject': 'Subject',
  'workbench.settings.proxyTrustPane.ca.fingerprint': 'SHA-256 fingerprint',
  'workbench.settings.proxyTrustPane.ca.validity': 'Valid',
  'workbench.settings.proxyTrustPane.ca.validityRange': '{from} until {until}',
  'workbench.settings.proxyTrustPane.ca.deleteButton': 'Delete certificate authority',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.title': 'Delete the certificate authority?',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.body':
    'The key pair is deleted from this machine. Setting up trust again creates a fresh authority.',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.ok': 'Delete',
  'workbench.settings.proxyTrustPane.ca.deleted': 'Certificate authority deleted',
  'workbench.settings.proxyTrustPane.ca.deleteFailed': 'Could not delete the certificate authority: {message}',
  'workbench.settings.proxyTrustPane.stores.title': 'Trust Stores',
  'workbench.settings.proxyTrustPane.stores.loginKeychain': 'Login keychain',
  'workbench.settings.proxyTrustPane.stores.systemKeychain': 'System keychain',
  'workbench.settings.proxyTrustPane.stores.firefoxProfile': 'Firefox profile',
  'workbench.settings.proxyTrustPane.stores.firefox': 'Firefox',
  'workbench.settings.proxyTrustPane.stores.state.trusted': 'Trusted',
  'workbench.settings.proxyTrustPane.stores.state.absent': 'Not installed',
  'workbench.settings.proxyTrustPane.stores.state.untrusted': 'Present, not trusted',
  'workbench.settings.proxyTrustPane.stores.state.mismatch': 'Different certificate',
  'workbench.settings.proxyTrustPane.stores.state.unavailable': 'Unreadable',
  'workbench.settings.proxyTrustPane.stores.state.covered': 'Covered via OS store',
  'workbench.settings.proxyTrustPane.stores.empty': 'No trust stores are visible on this machine.',
  'workbench.settings.proxyTrustPane.mismatchAlert.title': 'A trust store holds a different certificate',
  'workbench.settings.proxyTrustPane.mismatchAlert.body':
    'A certificate carrying our authority’s name is installed, but its fingerprint is not this machine’s authority. This app did not install it and never uses it — review the store it lives in.',
  'workbench.settings.proxyTrustPane.recordedCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} recorded install',
      other: '{count} recorded installs',
    }),
  'workbench.settings.proxyTrustPane.installButton': 'Set up trust…',
  'workbench.settings.proxyTrustPane.wizard.title': 'Install the proxy certificate authority',
  'workbench.settings.proxyTrustPane.wizard.explain.whatTitle': 'What gets installed',
  'workbench.settings.proxyTrustPane.wizard.explain.whatBody':
    'A root certificate created on this machine, unique to this installation. Its private key is encrypted at rest and never sent anywhere.',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesTitle': 'What it enables',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesBody':
    'Trust stores that hold it accept the capture proxy’s certificates, so it can decrypt HTTPS — only for hosts you explicitly scope. Everything else passes through untouched.',
  'workbench.settings.proxyTrustPane.wizard.explain.removeTitle': 'How it is removed',
  'workbench.settings.proxyTrustPane.wizard.explain.removeBody':
    'Every change is recorded, and one click on this page undoes exactly those changes. Uninstalling the app does the same.',
  'workbench.settings.proxyTrustPane.wizard.explain.next': 'Choose trust stores',
  'workbench.settings.proxyTrustPane.wizard.choose.blurb': 'Pick where to install. Nothing changes until you confirm.',
  'workbench.settings.proxyTrustPane.wizard.choose.loginNote': 'Apps running as you — no admin approval needed.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemNote': 'Every user on this machine — asks for admin approval.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemUnavailable':
    'System-wide trust isn’t available in this build yet — it needs the OpenHeaders helper. Use the login keychain for now.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNote':
    'Firefox keeps its own trust store — installs into every profile found.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNone': 'No Firefox profiles were found on this machine.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxUnavailable':
    'Firefox profiles were found, but certutil (NSS tools) is not installed — their trust stores cannot be managed from this machine.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxOsNote':
    'Firefox trusts the OS store automatically (Firefox 120+) — the keychains above cover it.',
  'workbench.settings.proxyTrustPane.wizard.choose.confirm': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Install into {count} store',
      other: 'Install into {count} stores',
    }),
  'workbench.settings.proxyTrustPane.wizard.results.allOk': 'Trust is installed in every store you picked.',
  'workbench.settings.proxyTrustPane.wizard.results.partial':
    'Some stores were left unchanged. Nothing retries on its own — fix the cause and set up trust again, or remove trust to roll back.',
  'workbench.settings.proxyTrustPane.wizard.results.ok': 'Installed and trusted',
  'workbench.settings.proxyTrustPane.wizard.results.elevation':
    'Admin approval was declined — the store was left unchanged.',
  'workbench.settings.proxyTrustPane.wizard.results.residue':
    'The certificate was added but could not be trusted. Use “Remove trust” to clean it up.',
  'workbench.settings.proxyTrustPane.wizard.results.failed': 'Failed: {message}',
  'workbench.settings.proxyTrustPane.wizard.installFailed': 'Trust setup failed: {message}',
  'workbench.settings.proxyTrustPane.wizard.done': 'Done',
  'workbench.settings.proxyTrustPane.removeButton': 'Remove trust',
  'workbench.settings.proxyTrustPane.removeConfirm.title': 'Remove the certificate from every recorded store?',
  'workbench.settings.proxyTrustPane.removeConfirm.body':
    'Each recorded install is undone and verified clean before its record is dropped. The certificate authority itself is kept for a later re-install.',
  'workbench.settings.proxyTrustPane.removeConfirm.ok': 'Remove',
  'workbench.settings.proxyTrustPane.removed': 'Trust removed — every recorded store is verified clean.',
  'workbench.settings.proxyTrustPane.removePartial':
    'Some stores could not be verified clean. Their records are kept — run removal again once the cause is fixed.',
  'workbench.settings.proxyTrustPane.removeFailed': 'Removal failed: {message}',
  'workbench.settings.proxyTrustPane.helper.title': 'Privileged Helper',
  'workbench.settings.proxyTrustPane.helper.blurb':
    'System-keychain trust rides a signed helper registered with macOS as a background item. It only moves certificate bytes — every trust decision still goes through the macOS admin dialog.',
  'workbench.settings.proxyTrustPane.helper.notPresent': 'Not included in this build — packaged macOS builds only.',
  'workbench.settings.proxyTrustPane.helper.registrationLabel': 'Registration',
  'workbench.settings.proxyTrustPane.helper.serverLabel': 'Server',
  'workbench.settings.proxyTrustPane.helper.state.enabled': 'Registered',
  'workbench.settings.proxyTrustPane.helper.state.requiresApproval': 'Waiting for approval',
  'workbench.settings.proxyTrustPane.helper.state.notRegistered': 'Not registered',
  'workbench.settings.proxyTrustPane.helper.state.notFound': 'Not found — macOS has no record of it; register again',
  'workbench.settings.proxyTrustPane.helper.state.unknown': 'Unknown',
  'workbench.settings.proxyTrustPane.helper.probe.ok': 'Responding',
  'workbench.settings.proxyTrustPane.helper.probe.down': 'Not responding',
  'workbench.settings.proxyTrustPane.helper.approvalHint':
    'macOS is waiting for approval: enable OpenHeaders under Login Items › “Allow in the Background”, then check again.',
  'workbench.settings.proxyTrustPane.helper.registerButton': 'Register',
  'workbench.settings.proxyTrustPane.helper.unregisterButton': 'Unregister',
  'workbench.settings.proxyTrustPane.helper.loginItemsButton': 'Open Login Items',
  'workbench.settings.proxyTrustPane.helper.actionFailed': 'Helper action failed: {message}',

  // ── Git pane (workspace-tree binding card, the git-sync plan §9) ─────────
  'workbench.settings.gitPane.notBound.title': 'No folder bound',
  'workbench.settings.gitPane.notBound.body':
    'Bind this workspace to a folder to keep a live YAML tree of every rule, request, and environment — ready for backups, diffs, hand edits, and (soon) git.',
  'workbench.settings.gitPane.pathPlaceholder': 'Absolute folder path',
  'workbench.settings.gitPane.chooseFolder': 'Choose Folder…',
  'workbench.settings.gitPane.bindButton': 'Bind Folder',
  'workbench.settings.gitPane.willCreateFolder': 'Folder will be created: {path}',
  'workbench.settings.gitPane.bound': 'Folder bound.',
  'workbench.settings.gitPane.boundInitialized': 'Folder initialized as a new workspace tree.',
  'workbench.settings.gitPane.boundBody':
    'Edits materialize to this folder continuously; changes made to the files land back in the app.',
  'workbench.settings.gitPane.unbindButton': 'Unbind',
  'workbench.settings.gitPane.unbindConfirm.title': 'Unbind this folder?',
  'workbench.settings.gitPane.unbindConfirm.body':
    'The folder stays a valid workspace tree on disk; the app just stops reading and writing it.',
  'workbench.settings.gitPane.unbindConfirm.ok': 'Unbind',
  'workbench.settings.gitPane.unbound': 'Folder unbound.',
  'workbench.settings.gitPane.issuesTitle': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} file was not taken in and is left untouched',
      other: '{count} files were not taken in and are left untouched',
    }),
  'workbench.settings.gitPane.issuesInside': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'and {count} file inside it',
      other: 'and {count} files inside it',
    }),
  'workbench.settings.gitPane.issuesUncontained': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} file in no collection or folder',
      other: '{count} files in no collection or folder',
    }),
  'workbench.settings.gitPane.refusal.locked':
    'This folder is already bound to another running engine (process {pid}).',
  'workbench.settings.gitPane.refusal.uuidCollision':
    'This folder holds a workspace that already exists on this host via another source.',
  'workbench.settings.gitPane.refusal.identityMismatch': 'This folder belongs to a different workspace ({uid}).',
  'workbench.settings.gitPane.refusal.invalidManifest': 'The folder’s workspace.yaml could not be read: {message}',
  'workbench.settings.gitPane.refusal.alreadyBound': 'This workspace is already bound to a folder.',
  'workbench.settings.gitPane.refusal.unknownWorkspace': 'No workspace to bind.',
  'workbench.settings.gitPane.refusal.folderOutsideRoot': 'Workspace folders on this server stand under {root}.',
  'workbench.settings.gitPane.refusal.folderNoRoot': 'Bind the folder in the app on the computer that holds it.',
  'workbench.settings.gitPane.refusal.folderOverlapsBinding':
    'This folder is inside another workspace’s folder, or holds one.',
  'workbench.settings.gitPane.refusal.folderReservedName': 'A workspace’s folder cannot stand inside .git or .oh.',
  'workbench.settings.gitPane.adoptHint':
    'Open it here as its own workspace instead: the folder keeps its identity, so it stays the workspace your teammates push to. For a private copy of a workspace you already use from a server, duplicate that workspace instead.',
  'workbench.settings.gitPane.adoptButton': 'Open as workspace “{name}”',
  'workbench.settings.gitPane.adopted': 'Opened “{name}” as a new workspace from its folder.',
  'workbench.settings.gitPane.refusal.notAWorkspace': 'This folder holds no workspace.yaml.',
  'workbench.settings.gitPane.refusal.adoptFailed': 'The folder could not be opened as a workspace: {detail}',
  'workbench.settings.gitPane.git.available': 'Git {version} found',
  'workbench.settings.gitPane.needsRepo': 'This page needs a bound folder with a repository — bind one under',
  'workbench.settings.gitPane.section.workingTree': 'Working tree',
  'workbench.settings.gitPane.section.branches': 'Branches',
  'workbench.settings.gitPane.section.commit': 'Commit',
  'workbench.settings.gitPane.section.history': 'History',
  'workbench.settings.gitPane.git.missing.title': 'Git is not installed',
  'workbench.settings.gitPane.git.missing.body':
    'Install git to commit this folder’s history. Everything else keeps working without it.',
  'workbench.settings.gitPane.git.belowFloor.body':
    'The installed git ({version}) is too old for this feature. Update git to enable commits.',
  'workbench.settings.gitPane.git.dirtyCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} uncommitted change',
      other: '{count} uncommitted changes',
    }),
  'workbench.settings.gitPane.git.clean': 'Working tree clean',
  'workbench.settings.gitPane.git.indexBusy': 'Auto-commit is paused while your own git index has staged changes.',
  'workbench.settings.gitPane.git.messagePlaceholder': 'Commit message',
  'workbench.settings.gitPane.git.commitButton': 'Commit',
  'workbench.settings.gitPane.git.committed': 'Committed {sha}.',
  'workbench.settings.gitPane.git.nothingToCommit': 'Nothing to commit — the tree matches the last commit.',
  'workbench.settings.gitPane.git.commitFailed': 'Commit failed: {detail}',
  'workbench.settings.gitPane.git.cadenceLabel': 'Auto-commit',
  'workbench.settings.gitPane.git.cadenceDescription':
    'When the engine records your edits as commits on its own. Off keeps every commit an explicit gesture.',
  'workbench.settings.gitPane.git.cadenceOff': 'Off — commit manually',
  'workbench.settings.gitPane.git.cadenceAuto': 'After quiet edits',
  'workbench.settings.gitPane.git.cadenceOnBlur': 'When focus leaves the app',
  'workbench.settings.gitPane.git.cadenceEvery': 'Every {minutes} minutes',
  'workbench.settings.gitPane.git.bypassHooksLabel': 'Bypass git hooks',
  'workbench.settings.gitPane.git.bypassHooksDescription':
    "Run the engine's commits with --no-verify, skipping your pre-commit and commit-msg hooks.",
  'workbench.settings.gitPane.git.bypassHooksWarning':
    'Engine commits skip your pre-commit and commit-msg hooks while this is on.',
  'workbench.settings.gitPane.git.remoteInSync': '{upstream}: in sync',
  'workbench.settings.gitPane.git.remoteStatus': '{upstream}: {ahead} ahead, {behind} behind',
  'workbench.settings.gitPane.git.noUpstream':
    'No remote configured — add one with git remote add and git push -u to enable Pull.',
  'workbench.settings.gitPane.git.pullButton': 'Pull',
  'workbench.settings.gitPane.git.pulled': 'Merged {sha}.',
  'workbench.settings.gitPane.git.upToDate': 'Already up to date.',
  'workbench.settings.gitPane.git.pullFailed': 'Pull failed: {detail}',
  'workbench.settings.gitPane.git.pushButton': 'Push',
  'workbench.settings.gitPane.git.pushed': 'Pushed {sha}.',
  'workbench.settings.gitPane.git.nothingToPush': 'Nothing to push — already in sync.',
  'workbench.settings.gitPane.git.pushFailed': 'Push failed: {detail}',
  'workbench.settings.gitPane.git.pushRejected': 'The remote has new commits — pull first, then push again.',
  'workbench.settings.gitPane.git.pushNoPermission.title': 'No push access',
  'workbench.settings.gitPane.git.pushNoPermission.body':
    'This remote is read-only for you. Your commits stay local; you can publish them as a new branch and open a merge request from your git host.',
  'workbench.settings.gitPane.git.exportBranchPlaceholder': 'new-branch-name',
  'workbench.settings.gitPane.git.exportBranchButton': 'Push as New Branch',
  'workbench.settings.gitPane.git.exportedBranch': 'Pushed branch {branch}.',
  'workbench.settings.gitPane.git.autoPushLabel': 'Push after every commit',
  'workbench.settings.gitPane.git.autoPushDescription':
    'Push the current branch to its upstream right after every commit the engine records.',
  'workbench.settings.gitPane.log.compactReferencesLabel': 'Compact references',
  'workbench.settings.gitPane.log.compactReferencesDescription':
    'One label per row with the full list on hover; off lists every branch and tag inline.',
  'workbench.settings.gitPane.log.referencesOnLeftLabel': 'References on the left',
  'workbench.settings.gitPane.log.referencesOnLeftDescription':
    'Place the branch and tag labels before the subject instead of after it.',
  'workbench.settings.gitPane.log.tagNamesLabel': 'Tag names',
  'workbench.settings.gitPane.log.tagNamesDescription':
    'Name the tags on the commit rows; off, a tag is its glyph alone.',
  'workbench.settings.gitPane.log.commitTimestampLabel': 'Commit timestamp',
  'workbench.settings.gitPane.log.commitTimestampDescription':
    'Show the time of day next to dates older than yesterday.',
  'workbench.settings.gitPane.log.mergeCommitsLabel': 'Highlight merge commits',
  'workbench.settings.gitPane.log.mergeCommitsDescription':
    'Dim the subject of merge commits so the linear history stands out.',
  'workbench.settings.gitPane.log.currentBranchLabel': 'Highlight current branch',
  'workbench.settings.gitPane.log.currentBranchDescription':
    'Tint the rows of commits that are on the checked-out branch.',
  'workbench.settings.gitPane.log.authorColumnLabel': 'Author column',
  'workbench.settings.gitPane.log.authorColumnDescription': 'Show the author’s name on the commit rows.',
  'workbench.settings.gitPane.log.hashColumnLabel': 'Hash column',
  'workbench.settings.gitPane.log.hashColumnDescription': 'Show the short commit hash on the commit rows.',
  'workbench.settings.gitPane.log.dateColumnLabel': 'Date column',
  'workbench.settings.gitPane.log.dateColumnDescription': 'Show the commit date on the commit rows.',
  'workbench.settings.gitPane.log.signatureColumnLabel': 'Signature column',
  'workbench.settings.gitPane.log.signatureColumnDescription':
    'Mark the signed commits on the commit rows, and whether Git could verify each signature.',
  'workbench.settings.gitPane.log.viewModeLabel': 'View mode',
  'workbench.settings.gitPane.log.viewModeDescription':
    'How every list of changed files reads: Workspace — what the files belong to in the workspace, by name — or Files, by path.',
  'workbench.settings.gitPane.log.groupByDirectoryLabel': 'Group by directory',
  'workbench.settings.gitPane.log.groupByDirectoryDescription':
    'Nest a commit’s changed files under their directories; off lists them flat.',
  'workbench.settings.gitPane.log.showDetailsLabel': 'Show details',
  'workbench.settings.gitPane.log.showDetailsDescription': 'Keep the commit details below the changed files.',
  'workbench.settings.gitPane.log.doubleClickLabel': 'Double-click opens',
  'workbench.settings.gitPane.log.doubleClickDescription':
    'What a double-click on a changed file opens: its diff, or the entity it belongs to in its editor.',
  'workbench.settings.gitPane.log.softWrapLabel': 'Soft-wrap',
  'workbench.settings.gitPane.log.softWrapDescription': 'Fold long command lines and output at the pane’s edge.',
  'workbench.settings.gitPane.log.foldOptionsLabel': 'Fold options',
  'workbench.settings.gitPane.log.foldOptionsDescription':
    'Collapse every command’s pinned global options to one chip; hover reads them, click lays them open.',
  'workbench.settings.gitPane.log.shortenPathsLabel': 'Shorten paths',
  'workbench.settings.gitPane.log.shortenPathsDescription':
    'Elide the middle of absolute paths; hover shows the whole path.',
  'workbench.settings.gitPane.git.branch.current': 'On branch {branch}',
  'workbench.settings.gitPane.git.branch.detached': 'Detached HEAD — create a branch to keep this history.',
  'workbench.settings.gitPane.git.branch.switchLabel': 'Switch to',
  'workbench.settings.gitPane.git.branch.switched': 'Switched to {branch}.',
  'workbench.settings.gitPane.git.branch.switchFailed': 'Switch failed: {detail}',
  'workbench.settings.gitPane.git.branch.dirtyTitle': 'You have uncommitted changes',
  'workbench.settings.gitPane.git.branch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Commit, stash, or discard {count} uncommitted change before switching to {branch}.',
        other: 'Commit, stash, or discard {count} uncommitted changes before switching to {branch}.',
      }),
      { branch: String(branch) },
    ),
  'workbench.settings.gitPane.git.branch.dirtyCommit': 'Commit and switch',
  'workbench.settings.gitPane.git.branch.dirtyStash': 'Stash and switch',
  'workbench.settings.gitPane.git.branch.dirtyDiscard': 'Discard changes',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.title': 'Discard uncommitted changes?',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.body':
    'Every uncommitted change is deleted, including new files. This cannot be undone.',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.ok': 'Discard',
  'workbench.settings.gitPane.git.branch.createPlaceholder': 'new-branch-name',
  'workbench.settings.gitPane.git.branch.createButton': 'Create & Switch',
  'workbench.settings.gitPane.git.branch.created': 'Created branch {branch}.',
  'workbench.settings.gitPane.git.branch.createFailed': 'Could not create branch: {detail}',
  'workbench.settings.gitPane.git.branch.mergeLabel': 'Merge into current',
  'workbench.settings.gitPane.git.branch.mergeButton': 'Merge',
  'workbench.settings.gitPane.git.branch.merged': 'Merged {sha}.',
  'workbench.settings.gitPane.git.branch.mergeUpToDate': 'Already up to date.',
  'workbench.settings.gitPane.git.branch.mergeFailed': 'Merge failed: {detail}',
  'workbench.settings.gitPane.git.forcePush.title': 'Remote history was rewritten',
  'workbench.settings.gitPane.git.forcePush.body':
    'The remote branch no longer contains the history you last synced ({sha}). Choose how to proceed — nothing changes until you decide.',
  'workbench.settings.gitPane.git.forcePush.abandon': 'Abandon local changes',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.title': 'Abandon local changes?',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.body':
    'Local commits since the last sync are discarded and the rewritten remote history becomes the workspace state.',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.ok': 'Abandon',
  'workbench.settings.gitPane.git.forcePush.rescue': 'Preserve on a rescue branch',
  'workbench.settings.gitPane.git.forcePush.reapply': 'Re-apply on top',
  'workbench.settings.gitPane.git.forcePush.resolved': 'Rewritten history accepted ({sha}).',
  'workbench.settings.gitPane.git.forcePush.rescued': 'Local history preserved on {branch}.',
  'workbench.settings.gitPane.git.forcePush.failed': 'Could not resolve: {detail}',
  'workbench.settings.gitPane.git.history.show': 'Show History',
  'workbench.settings.gitPane.git.history.hide': 'Hide',
  'workbench.settings.gitPane.git.history.empty': 'No commits yet.',
  'workbench.settings.gitPane.git.history.loadFailed': 'Could not read history: {detail}',
  'workbench.settings.gitPane.git.history.authorLine': '{author} · {date}',
  'workbench.settings.gitPane.git.history.coAuthors': 'Co-authored by {authors}',
  'workbench.settings.gitPane.git.history.fileTitle': 'History — {path}',
  'workbench.settings.gitPane.git.history.fileEmpty': 'No commits touch this file yet.',

  // ── Roles and permissions pane (the Permissions plan, slice 11) ───────────
  'workbench.settings.rolesPane.workspaceThing.workspace': 'Workspace',
  'workbench.settings.rolesPane.workspaceThing.rule': 'Rules',
  'workbench.settings.rolesPane.workspaceThing.request': 'Requests',
  'workbench.settings.rolesPane.workspaceThing.template': 'Templates',
  'workbench.settings.rolesPane.workspaceThing.environment': 'Environments',
  'workbench.settings.rolesPane.workspaceThing.workflow': 'Workflows',
  'workbench.settings.rolesPane.workspaceThing.mock': 'Mocks',
  'workbench.settings.rolesPane.workspaceThing.spec': 'Specs',
  'workbench.settings.rolesPane.workspaceThing.file': 'Files',
  'workbench.settings.rolesPane.workspaceThing.script': 'Scripts',
  'workbench.settings.rolesPane.workspaceThing.certificate': 'Certificates',
  'workbench.settings.rolesPane.workspaceThing.activity': 'Activity',
  'workbench.settings.rolesPane.workspaceThing.cookie': 'Cookies',
  'workbench.settings.rolesPane.workspaceThing.member': 'Members',
  'workbench.settings.rolesPane.workspaceThing.git': 'Git',
  'workbench.settings.rolesPane.serverThing.user': 'People',
  'workbench.settings.rolesPane.serverThing.token': 'Tokens',
  'workbench.settings.rolesPane.serverThing.audit': 'Reports',
  'workbench.settings.rolesPane.serverThing.license': 'License',
  'workbench.settings.rolesPane.serverThing.cli': 'Command line',
  'workbench.settings.rolesPane.serverThing.server': 'Server',
  'workbench.settings.rolesPane.serverThing.workspace': 'Workspaces',
  'workbench.settings.rolesPane.verb.seeEverything': 'see everything in it',
  'workbench.settings.rolesPane.verb.rename': 'rename, recolor, move',
  'workbench.settings.rolesPane.verb.delete': 'delete',
  'workbench.settings.rolesPane.verb.changeVisibility': 'change who sees it',
  'workbench.settings.rolesPane.verb.publishLink': 'publish a link',
  'workbench.settings.rolesPane.verb.create': 'create',
  'workbench.settings.rolesPane.verb.edit': 'edit',
  'workbench.settings.rolesPane.verb.pause': 'pause',
  'workbench.settings.rolesPane.verb.send': 'send',
  'workbench.settings.rolesPane.verb.run': 'run',
  'workbench.settings.rolesPane.verb.stop': 'stop',
  'workbench.settings.rolesPane.verb.openCalls': 'open calls',
  'workbench.settings.rolesPane.verb.change': 'change',
  'workbench.settings.rolesPane.verb.see': 'see',
  'workbench.settings.rolesPane.verb.markRead': 'mark as read',
  'workbench.settings.rolesPane.verb.revert': 'revert',
  'workbench.settings.rolesPane.verb.clear': 'clear',
  'workbench.settings.rolesPane.verb.manageMembers': 'add, change, remove',
  'workbench.settings.rolesPane.verb.seeHistory': 'see history',
  'workbench.settings.rolesPane.verb.commit': 'commit',
  'workbench.settings.rolesPane.verb.sync': 'pull, push, branches',
  'workbench.settings.rolesPane.verb.setUp': 'set up',
  'workbench.settings.rolesPane.verb.add': 'add',
  'workbench.settings.rolesPane.verb.deactivate': 'deactivate',
  'workbench.settings.rolesPane.verb.revoke': 'revoke',
  'workbench.settings.rolesPane.verb.setUpAccess': 'set up access',
  'workbench.settings.rolesPane.verb.seeSettings': 'see settings',
  'workbench.settings.rolesPane.verb.changeSettings': 'change settings',
  'workbench.settings.rolesPane.verb.administer': 'administer',
  'workbench.settings.rolesPane.yourRole': 'Your role in "{name}":',
  'workbench.settings.rolesPane.you': 'You',
  'workbench.settings.rolesPane.inWorkspace': 'In this workspace',
  'workbench.settings.rolesPane.onServer': 'On this server',
  'workbench.settings.rolesPane.anyoneWithLink': 'Anyone with the link',
  'workbench.settings.rolesPane.readsPublishedCopy': 'Reads the published copy',
  'workbench.settings.rolesPane.publicLinksOff': 'Public links are off on this server',
  'workbench.settings.rolesPane.permission.seeWorkspace': 'See the workspace and everything in it',
  'workbench.settings.rolesPane.permission.changeWorkspace': 'Change its name, color, icon and place in the list',
  'workbench.settings.rolesPane.permission.deleteIt': 'Delete it',
  'workbench.settings.rolesPane.permission.changeWhoSees': 'Change who can see it',
  'workbench.settings.rolesPane.permission.publishLink': 'Publish a link to a copy of it',
  'workbench.settings.rolesPane.permission.pauseAndResume': 'Pause and resume',
  'workbench.settings.rolesPane.permission.openCall': 'Open a call it received',
  'workbench.settings.rolesPane.permission.changeCertificates': 'Change the trusted certificates',
  'workbench.settings.rolesPane.permission.markActivity': 'Mark as read, mute',
  'workbench.settings.rolesPane.permission.revertChange': 'Revert a change',
  'workbench.settings.rolesPane.permission.seeMembers': 'See who is in',
  'workbench.settings.rolesPane.permission.manageMembers': 'Add, change and remove',
  'workbench.settings.rolesPane.permission.seeHistory': 'See the history',
  'workbench.settings.rolesPane.permission.syncBranches': 'Pull, push and switch branches',
  'workbench.settings.rolesPane.permission.setUpRepository': 'Set up the repository',
  'workbench.settings.rolesPane.permission.seeSettings': 'See its settings',
  'workbench.settings.rolesPane.permission.changeSettings': 'Change its settings',
  'workbench.settings.rolesPane.buildsOn.viewer': 'Everything a Viewer may, and:',
  'workbench.settings.rolesPane.buildsOn.editor': 'Everything an Editor may, and:',
  'workbench.settings.rolesPane.yourRoleTag': 'Your role',
  'workbench.settings.rolesPane.holds': 'Yes',
} as const satisfies Catalog;
