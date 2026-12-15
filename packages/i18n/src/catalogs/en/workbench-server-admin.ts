/**
 * Daemon-admin family — the workbench console for the daemon's team
 * tier (`workbench/components/daemon-admin/`): the user directory with
 * per-workspace grants, the password modal, and the audit-reports
 * surface.
 *
 * Raw by design inside keyed sentences: capability ids rendered as
 * monospace data (`daemon.admission` cell values), admission-status
 * enum values and audit `reason` strings ({status} / {reason} holes
 * carry server data), license ids ({id}), the `oh-license.` key prefix
 * and `openheaders.com/pricing` URL, `IdP` / `SSO` / `JSONL` vocabulary,
 * and the ` · ` separator glyphs.
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': 'Server administration',
  'workbench.serverAdmin.intro':
    "Directory users sign in with a bound token or SSO and see exactly the workspaces granted here. Deactivation revokes the user's tokens and disconnects them immediately.",
  'workbench.serverAdmin.deniedDescription': 'Administering this server requires the daemon.admin capability.',
  'workbench.serverAdmin.cancel': 'Cancel',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.users': 'Users',
  'workbench.serverAdmin.panel.usersHint': 'Directory, roles, and workspace access',
  'workbench.serverAdmin.panel.devices': 'Paired devices',
  'workbench.serverAdmin.panel.devicesHint': 'Tokens, pairing, and signed-in sessions',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': 'Bind workspaces to repositories',
  'workbench.serverAdmin.panel.audit': 'Audit',
  'workbench.serverAdmin.panel.auditHint': 'Query the audit trail',
  'workbench.serverAdmin.panel.server': 'Server',
  'workbench.serverAdmin.panel.serverHint': 'Requests from devices, build, version, and release notes',
  'workbench.serverAdmin.nav.workspaceGroup': 'Workspace',
  'workbench.serverAdmin.nav.organizationGroup': 'Organization',
  'workbench.serverAdmin.gate.unlockHeading': "What you'll unlock",

  // ── Server build section ───────────────────────────────────────────
  'workbench.serverAdmin.build.sectionTitle': 'Build',
  'workbench.serverAdmin.build.sectionHint': 'The build this console administers.',
  'workbench.serverAdmin.build.versionLabel': 'Version',
  'workbench.serverAdmin.build.versionUnknown': 'Unknown',
  'workbench.serverAdmin.notes.sectionTitle': 'Release notes',
  'workbench.serverAdmin.notes.sectionHint': 'What shipped in the build this console administers.',
  'workbench.serverAdmin.notes.empty': 'This build ships no release notes.',
  // The Server domain's switch — the egress opt-in's remote tier, on by
  // default on a standalone server; the desktop app keeps its own rows.
  'workbench.serverAdmin.requests.sectionTitle': 'Requests from devices',
  'workbench.serverAdmin.requests.sectionHint': 'Whether devices that joined this server may run their requests on it.',
  'workbench.serverAdmin.requests.allowLabel': 'Let connected devices run requests on this server',
  'workbench.serverAdmin.requests.allowDescription':
    'A request sent from a joined device is filled in there first, then this server opens the connection with its own network access and address. On by default; each send still needs write access to the workspace. Off refuses every such send until it is on again.',
  'workbench.serverAdmin.requests.enabledDone': 'Requests from devices turned on.',
  'workbench.serverAdmin.requests.disabledDone': 'Requests from devices turned off.',
  'workbench.serverAdmin.requests.updateFailed': 'Failed to change the setting: {message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': 'Users',
  'workbench.serverAdmin.users.nameRequired': 'Name is required',
  'workbench.serverAdmin.users.workspaceRequired': 'Grant at least one workspace',
  'workbench.serverAdmin.users.emailPlaceholder': 'Email',
  'workbench.serverAdmin.users.emailRequired': 'Email is required. Users sign in with it.',
  'workbench.serverAdmin.users.emailInvalid': 'Enter a valid email address',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': 'Initial password (optional)',
  'workbench.serverAdmin.users.passwordTooShort': 'Password must be at least 8 characters',
  'workbench.serverAdmin.users.seatKeyPlaceholder': 'Individual seat key (oh-license.…)',
  'workbench.serverAdmin.users.addUser': 'Add user',
  'workbench.serverAdmin.users.kindUser': 'User',
  'workbench.serverAdmin.users.kindService': 'Service account',
  'workbench.serverAdmin.users.serviceExplainer':
    'A service account holds workspace grants and bound tokens for automation — it can never sign in and takes no seat. Generate its token on the Paired devices page.',
  'workbench.serverAdmin.users.serviceNamePlaceholder': 'Service account name (e.g. CI deploy)',
  'workbench.serverAdmin.users.addService': 'Add service account',
  'workbench.serverAdmin.users.serviceTag': 'Service',
  'workbench.serverAdmin.users.serviceLimit':
    'The free plan allows {limit} service accounts; any paid license removes the limit.',
  'workbench.serverAdmin.users.licensesSoldAt': 'Licenses are sold at',
  'workbench.serverAdmin.users.neverSeenService': 'never used',
  'workbench.serverAdmin.users.seatLimit':
    "This server is at its seat limit. Add seats to your team license, or paste the joining user's own individual seat key above — it admits them without using a pool seat.",
  'workbench.serverAdmin.users.seatsSoldAt': 'Individual seats are sold at',
  'workbench.serverAdmin.users.emptyDirectory':
    'No directory users yet — the server runs in its solo tier. Add a user to open the team tier.',
  'workbench.serverAdmin.users.deactivatedOn': 'Deactivated {date}',
  'workbench.serverAdmin.users.addedOn': 'added {date}',
  'workbench.serverAdmin.users.lastSeenOn': 'last seen {date}',
  'workbench.serverAdmin.users.neverSeen': 'never signed in',
  'workbench.serverAdmin.users.loadFailed': 'Failed to load the user directory: {message}',
  'workbench.serverAdmin.users.addFailed': 'Failed to add user: {message}',
  'workbench.serverAdmin.users.description': 'Who can sign in to this organization, and what each one can open.',
  'workbench.serverAdmin.users.searchPlaceholder': 'Search by name or email',
  'workbench.serverAdmin.users.shownEveryone': 'Everyone',
  'workbench.serverAdmin.users.shownPeople': 'People',
  'workbench.serverAdmin.users.shownServices': 'Service accounts',
  'workbench.serverAdmin.users.shownDeactivated': 'Deactivated',
  'workbench.serverAdmin.users.columnUser': 'User',
  'workbench.serverAdmin.users.columnAccess': 'Workspace access',
  'workbench.serverAdmin.users.columnLastSeen': 'Last seen',
  'workbench.serverAdmin.users.deactivatedTag': 'Deactivated',
  'workbench.serverAdmin.users.signsInWithToken': 'Signs in with a token',
  'workbench.serverAdmin.users.noEmail': 'No email',
  'workbench.serverAdmin.users.noMatch': 'No user matches.',
  'workbench.serverAdmin.users.nameLabel': 'Name',
  'workbench.serverAdmin.users.emailHint': 'They sign in with it.',
  'workbench.serverAdmin.users.accessHint': 'More workspaces can be added after.',
  'workbench.serverAdmin.users.signInTitle': 'Sign-in',
  'workbench.serverAdmin.users.none': 'None',
  'workbench.serverAdmin.users.saved': 'Changes saved.',
  'workbench.serverAdmin.users.saveFailed': 'Some changes were not saved: {message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': 'Individual seat',
  'workbench.serverAdmin.seat.healthyTooltip':
    "Admitted by their own individual seat ({id}) — not counted against this server's pool.",
  'workbench.serverAdmin.seat.lapsedTooltip':
    'Their individual seat ({id}) is {status}. They stay signed in — a lapse never evicts — but the seat no longer renews.',
  'workbench.serverAdmin.seat.absorbTitle': 'Absorb this seat into the pool?',
  'workbench.serverAdmin.seat.absorbDescription':
    'The user becomes a regular pool seat and their individual license stops renewing here. This cannot be undone.',
  'workbench.serverAdmin.seat.absorbOk': 'Absorb',
  'workbench.serverAdmin.seat.absorbCta': 'Absorb into pool',
  'workbench.serverAdmin.seat.absorbed': 'Seat absorbed into the pool.',
  'workbench.serverAdmin.seat.absorbFailed': 'Failed to absorb the seat: {message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': 'Deactivate this user?',
  'workbench.serverAdmin.deactivate.description':
    'Their tokens are revoked and live connections closed. Re-admit later by adding the same email anew.',
  'workbench.serverAdmin.deactivate.cta': 'Deactivate',
  'workbench.serverAdmin.deactivate.done': 'User deactivated. Their tokens were revoked and live connections closed.',
  'workbench.serverAdmin.deactivate.failed': 'Failed to deactivate: {message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': 'Viewer',
  'workbench.serverAdmin.grants.roleEditor': 'Editor',
  'workbench.serverAdmin.grants.roleOwner': 'Owner',
  'workbench.serverAdmin.grants.none': 'No workspace access yet.',
  'workbench.serverAdmin.grants.idpTooltip':
    'Granted by the identity-provider mapping. Revoking holds only until their next SSO login re-applies it.',
  'workbench.serverAdmin.grants.workspacePlaceholder': 'Workspace',
  'workbench.serverAdmin.grants.everyWorkspace': 'Granted on every workspace.',
  'workbench.serverAdmin.grants.grantFailed': 'Failed to grant: {message}',
  'workbench.serverAdmin.grants.revokeFailed': 'Failed to revoke grant: {message}',
  'workbench.serverAdmin.grants.remove': 'Remove',
  'workbench.serverAdmin.grants.undo': 'Undo',
  'workbench.serverAdmin.grants.addPlaceholder': 'Add to a workspace',
  'workbench.serverAdmin.grants.add': 'Add',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': 'Set password — {name}',
  'workbench.serverAdmin.password.resetTitle': 'Reset password — {name}',
  'workbench.serverAdmin.password.explainer':
    "The user signs in with their email and this password at the server's web gate. Share it with them directly — it is hashed on the server and cannot be read back.",
  'workbench.serverAdmin.password.placeholder': 'New password (min 8 characters)',
  'workbench.serverAdmin.password.setCta': 'Set password',
  'workbench.serverAdmin.password.resetCta': 'Reset password',
  'workbench.serverAdmin.password.removeCta': 'Remove password',
  'workbench.serverAdmin.password.setDone': 'Password set.',
  'workbench.serverAdmin.password.removedDone': 'Password removed.',
  'workbench.serverAdmin.password.updateFailed': 'Failed to update password: {message}',
  'workbench.serverAdmin.password.needsEmail': 'Set an email first — users sign in with it.',
  'workbench.serverAdmin.password.label': 'Password',
  'workbench.serverAdmin.password.isSet': 'Set',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': 'Set email — {name}',
  'workbench.serverAdmin.email.explainer':
    "Users sign in with their email — at the server's page and from every client. Without one, this user cannot sign in by any route.",
  'workbench.serverAdmin.email.setCta': 'Set email',
  'workbench.serverAdmin.email.setDone': 'Email set.',
  'workbench.serverAdmin.email.updateFailed': 'Failed to set email: {message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': 'Set Git email — {name}',
  'workbench.serverAdmin.gitEmail.changeTitle': 'Change Git email — {name}',
  'workbench.serverAdmin.gitEmail.explainer':
    "Commits carrying this user's work are authored with this address, so they link to the user's Git-hosting profile. Without one, the directory email is used, then a noreply address.",
  'workbench.serverAdmin.gitEmail.placeholder': 'commit-author email',
  'workbench.serverAdmin.gitEmail.setCta': 'Set Git email',
  'workbench.serverAdmin.gitEmail.changeCta': 'Change Git email',
  'workbench.serverAdmin.gitEmail.removeCta': 'Remove override',
  'workbench.serverAdmin.gitEmail.setDone': 'Git email set.',
  'workbench.serverAdmin.gitEmail.removedDone': 'Git email override removed.',
  'workbench.serverAdmin.gitEmail.updateFailed': 'Failed to update Git email: {message}',
  'workbench.serverAdmin.gitEmail.label': 'Git email',
  'workbench.serverAdmin.gitEmail.sameAsEmail': 'Same as email',

  // ── Functional roles ───────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': 'Administrator',
  'workbench.serverAdmin.roles.createWorkspaces': 'Create workspaces',
  'workbench.serverAdmin.roles.daemonAdminGranted': 'Now an administrator.',
  'workbench.serverAdmin.roles.daemonAdminRevoked': 'Administrator role revoked.',
  'workbench.serverAdmin.roles.createWorkspacesGranted': 'Can now create workspaces.',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': 'Can no longer create workspaces.',
  'workbench.serverAdmin.roles.lastAdmin': 'this is the only administrator — make someone else an administrator first',
  'workbench.serverAdmin.roles.updateFailed': 'Failed to change role: {message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    'Manages users, devices and reports. It opens no workspace on its own.',
  'workbench.serverAdmin.roles.createWorkspacesSays': 'May create new workspaces in this organization.',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.sectionHint':
    "Bind a server workspace to a repository and drive commit, pull, push, and branches remotely. Paths are on the server's own filesystem.",
  'workbench.serverAdmin.git.workspaceLabel': 'Workspace',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.sectionTitle': 'Reports',
  'workbench.serverAdmin.audit.sectionHint':
    'Every permission decision this server makes, and each device admission, as a filterable audit trail. Export honors the active filters.',
  'workbench.serverAdmin.audit.capAdmission': 'Admission (connect)',
  'workbench.serverAdmin.audit.capAdminPlane': 'Admin plane',
  'workbench.serverAdmin.audit.capOperatorPlane': 'Operator only',
  'workbench.serverAdmin.audit.capSsoGrant': 'SSO grant (mapping)',
  'workbench.serverAdmin.audit.capSsoRevoke': 'SSO revoke (mapping)',
  'workbench.serverAdmin.audit.capSsoAdmin': 'SSO admin (declared)',
  'workbench.serverAdmin.audit.capDeviceLogin': 'Device sign-in (approved)',
  'workbench.serverAdmin.audit.capWorkspaceRead': 'Workspace read',
  'workbench.serverAdmin.audit.capWorkspaceWrite': 'Workspace write',
  'workbench.serverAdmin.audit.capWorkspaceList': 'Workspace list',
  'workbench.serverAdmin.audit.rangeLastHour': 'Last hour',
  'workbench.serverAdmin.audit.rangeLast24Hours': 'Last 24 hours',
  'workbench.serverAdmin.audit.rangeLast7Days': 'Last 7 days',
  'workbench.serverAdmin.audit.rangeLast30Days': 'Last 30 days',
  'workbench.serverAdmin.audit.colTime': 'Time',
  'workbench.serverAdmin.audit.colEvent': 'Event',
  'workbench.serverAdmin.audit.colCapability': 'Capability',
  'workbench.serverAdmin.audit.colWorkspace': 'Workspace',
  'workbench.serverAdmin.audit.colActor': 'Actor',
  'workbench.serverAdmin.audit.eventAdmission': 'Admission',
  'workbench.serverAdmin.audit.eventAdmissionRefused': 'Admission refused',
  'workbench.serverAdmin.audit.eventSsoGrant': 'SSO grant',
  'workbench.serverAdmin.audit.eventSsoRevoke': 'SSO revoke',
  'workbench.serverAdmin.audit.eventSsoAdmin': 'SSO admin',
  'workbench.serverAdmin.audit.eventDeviceLogin': 'Device sign-in',
  'workbench.serverAdmin.audit.eventAllow': 'Allow',
  'workbench.serverAdmin.audit.eventDeny': 'Deny',
  'workbench.serverAdmin.audit.filterActor': 'Actor',
  'workbench.serverAdmin.audit.filterCapability': 'Capability',
  'workbench.serverAdmin.audit.filterDecision': 'Decision',
  'workbench.serverAdmin.audit.filterWorkspace': 'Workspace',
  'workbench.serverAdmin.audit.filterAnyTime': 'Any time',
  'workbench.serverAdmin.audit.decisionAllow': 'Allow',
  'workbench.serverAdmin.audit.decisionDeny': 'Deny',
  'workbench.serverAdmin.audit.refresh': 'Refresh',
  'workbench.serverAdmin.audit.exportJsonl': 'Export JSONL',
  'workbench.serverAdmin.audit.emptyText': 'No audit rows match.',
  'workbench.serverAdmin.audit.loadMore': 'Load more',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.description': 'The devices that may connect, and the sign-in sessions that are open.',
  'workbench.serverAdmin.devices.searchPlaceholder': 'Search by label or user',
  'workbench.serverAdmin.devices.countConnected': 'Connected now',
  'workbench.serverAdmin.devices.groupDevices': 'Devices',
  'workbench.serverAdmin.devices.groupSessions': 'Sign-in sessions',
  'workbench.serverAdmin.devices.countEnded': 'Revoked or expired',
  'workbench.serverAdmin.devices.devicesHint': 'Each connects with an access token of its own.',
  'workbench.serverAdmin.devices.sessionsHint': 'A sign-in starts one; it ends on its own, or when it is revoked.',
  'workbench.serverAdmin.devices.columnDevice': 'Device',
  'workbench.serverAdmin.devices.columnStatus': 'Status',
  'workbench.serverAdmin.devices.columnLastUsed': 'Last used',
  'workbench.serverAdmin.devices.stateConnected': 'Connected',
  'workbench.serverAdmin.devices.stateNotConnected': 'Not connected',
  'workbench.serverAdmin.devices.stateRevoked': 'Revoked',
  'workbench.serverAdmin.devices.stateExpired': 'Expired',
  'workbench.serverAdmin.devices.neverUsed': 'Never used',
  'workbench.serverAdmin.devices.neverSeen': 'Never seen',
  'workbench.serverAdmin.devices.noUser': 'No user',
  'workbench.serverAdmin.devices.noLabel': 'No label',
  'workbench.serverAdmin.devices.kind.extension': 'Browser extension',
  'workbench.serverAdmin.devices.kind.desktop': 'Desktop app',
  'workbench.serverAdmin.devices.kind.web': 'Browser tab',
  'workbench.serverAdmin.devices.kind.cli': 'Command line',
  'workbench.serverAdmin.devices.kind.daemon': 'Server',
  'workbench.serverAdmin.devices.kind.agent': 'Agent',
  'workbench.serverAdmin.devices.runsOn': '{what} on {os}',
  'workbench.serverAdmin.devices.factLabel': 'Label',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty':
    'No devices yet. Generate a token and paste it into a device, or pair a device and have it enter the code.',
  'workbench.serverAdmin.devices.noMatch': 'No device or session matches.',
  'workbench.serverAdmin.devices.generateSays':
    'A token is a secret you paste into a device or give to a script yourself. It is shown once.',
  'workbench.serverAdmin.devices.generateNamePlaceholder': 'e.g. CI deploy',
  'workbench.serverAdmin.devices.advanced': 'Advanced',
  'workbench.serverAdmin.devices.new.ownerLabel': 'Who is it for?',
  'workbench.serverAdmin.devices.new.ownerPlaceholder': 'Pick a person or a service account',
  'workbench.serverAdmin.devices.new.ownerRequired': 'Pick who it is for.',
  'workbench.serverAdmin.devices.new.ownerPeople': 'People',
  'workbench.serverAdmin.devices.new.ownerServices': 'Service accounts',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': 'Nobody',
  'workbench.serverAdmin.devices.new.ownerNobody': 'Nobody — the server itself',
  'workbench.serverAdmin.devices.new.ownerSaysUser': 'It connects as {name} and can do what {name} can.',
  'workbench.serverAdmin.devices.new.ownerSaysNobody':
    'It connects as the server itself and can do everything an administrator can.',
  'workbench.serverAdmin.devices.new.nameLabel': 'Name',
  'workbench.serverAdmin.devices.new.nameRequired': 'Give it a name.',
  'workbench.serverAdmin.devices.new.nameHint': 'The list shows it by this name.',
  'workbench.serverAdmin.devices.pair.says':
    'The device gets a 6-digit code to type. No token passes through your hands.',
  'workbench.serverAdmin.devices.pair.namePlaceholder': "e.g. Jane's laptop",
  'workbench.serverAdmin.devices.pair.start': 'Get a code',
  'workbench.serverAdmin.devices.pair.waiting': 'Waiting for the device to take the code…',
  'workbench.serverAdmin.devices.pair.otherAddresses': 'Other addresses of this server',
  'workbench.serverAdmin.devices.pair.thisComputer': 'this computer',
  'workbench.serverAdmin.devices.pair.linkSays':
    'No box for a code on the device? Open this link on it. Its page gives a token to paste.',
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name} is paired',
  'workbench.serverAdmin.devices.pair.pairedSays': 'It is in the list now and connects on its own.',
  'workbench.serverAdmin.devices.pair.expiredTitle': 'The code ran out',
  'workbench.serverAdmin.devices.pair.expiredSays': 'Nothing was paired. A new code is good for 5 minutes.',
  'workbench.serverAdmin.devices.pair.again': 'Get a new code',
  'workbench.serverAdmin.devices.steps.heading': 'On {name}',
  'workbench.serverAdmin.devices.steps.headingToken': 'The token for {name}',
  'workbench.serverAdmin.devices.steps.settings': 'Settings',
  'workbench.serverAdmin.devices.steps.open.lead': 'Open',
  'workbench.serverAdmin.devices.steps.open.leadOnDevice': 'On the device, open',
  'workbench.serverAdmin.devices.steps.open.tail': 'in OpenHeaders.',
  'workbench.serverAdmin.devices.steps.address.lead': 'In',
  'workbench.serverAdmin.devices.steps.address.tail': 'type this address:',
  'workbench.serverAdmin.devices.steps.addressUnknown.lead': 'In',
  'workbench.serverAdmin.devices.steps.addressUnknown.tail': "type this server's address.",
  'workbench.serverAdmin.devices.steps.code.lead': 'Choose',
  'workbench.serverAdmin.devices.steps.code.tail': 'and type this code:',
  'workbench.serverAdmin.devices.steps.token.lead': 'Choose',
  'workbench.serverAdmin.devices.steps.token.tail': 'and paste the token.',
  'workbench.serverAdmin.devices.steps.copyToken': 'Copy the token. It is not shown again.',
  'workbench.serverAdmin.devices.steps.command': 'On the machine the script runs on, run this once:',
  'workbench.serverAdmin.devices.steps.commandOr': 'Or keep the token in OH_TOKEN where the script runs.',
  'workbench.serverAdmin.devices.revokeSessionBody':
    'The user is signed out and disconnected at once. They sign in again to come back.',
  'workbench.serverAdmin.devices.openClient': 'Client',
  'workbench.serverAdmin.devices.openToken': 'Token',
  'workbench.serverAdmin.devices.openSession': 'Session',
  'workbench.serverAdmin.devices.factKind': 'Kind',
  'workbench.serverAdmin.devices.factBrowser': 'Browser',
  'workbench.serverAdmin.devices.factSystem': 'Operating system',
  'workbench.serverAdmin.devices.factMachine': 'Machine name',
  'workbench.serverAdmin.devices.factAdded': 'Added',
  'workbench.serverAdmin.devices.factSignedIn': 'Signed in',
  'workbench.serverAdmin.devices.factExpires': 'Expires',
  'workbench.serverAdmin.devices.nothingSaid': 'Its client has not said what it is.',
} as const satisfies Catalog;
