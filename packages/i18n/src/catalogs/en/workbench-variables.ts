/**
 * Workbench variables station (Phase C) — the five sibling variables
 * pages (Workspace / Environment / Collection / Vault / Live Variables)
 * plus their shared spreadsheet editor (`VariableTable` +
 * `VariableTableRow`), the TOTP live preview (`workbench.totpPreview.*`
 * — a workbench-pane-shared component: mounted by the vault table rows
 * AND the variables panel), and the Variable Scope tool window
 * (`workbench.variables.panel.*` — the workbench Scope panel's section
 * chrome, scope-info popovers, read-only table, and resolution-error
 * list).
 *
 * Namespaces: page copy under `workbench.variables.<page>.*`, the shared
 * table chrome under `workbench.variables.table.*`, the live-variables
 * list page under `workbench.variables.live.*`, the Scope tool window
 * under `workbench.variables.panel.*`.
 *
 * Technical plane stays raw inside keyed sentences: `{{live.NAME}}`
 * reference syntax, TOTP algorithm names (SHA1/SHA256/SHA512), PEM /
 * Base32 / TOTP spec vocabulary (glossary duty), masking bullets,
 * variable/workflow names ({name}), server error text ({message}).
 * The conflict-adapter labels (prettyPath / rowLabel) key under
 * `shared.conflicts.label.*` in the shared family (S26), not here.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchVariables = {
  // ── Shared table chrome (VariableTable + VariableTableRow) ─────────
  'workbench.variables.table.headerVariable': 'Variable',
  'workbench.variables.table.headerSecret': 'Secret',
  'workbench.variables.table.headerValue': 'Value',
  'workbench.variables.table.namePlaceholder': 'Name',
  'workbench.variables.table.valuePlaceholder': 'Value',
  'workbench.variables.table.addVariable': 'Add variable…',
  'workbench.variables.table.addSecret': 'Add secret…',
  'workbench.variables.table.enableRow': 'Enable variable',
  'workbench.variables.table.disableRow': 'Disable variable',
  'workbench.variables.table.markSensitive': 'Mark as sensitive',
  'workbench.variables.table.unmarkSensitive': 'Unmark as sensitive',
  'workbench.variables.table.showValue': 'Show value',
  'workbench.variables.table.hideValue': 'Hide value',
  'workbench.variables.table.kindText': 'Text',
  'workbench.variables.table.kindTotp': 'TOTP',
  'workbench.variables.table.kindCertificate': 'Certificate',
  'workbench.variables.table.kindSecretManager': 'Secret Manager',
  'workbench.variables.table.smProvider.onepassword': '1Password',
  'workbench.variables.table.smProvider.bitwarden': 'Bitwarden',
  'workbench.variables.table.smProvider.oskeychain': 'OS credential store',
  'workbench.variables.table.smProvider.awssm': 'AWS Secrets Manager',
  'workbench.variables.table.smProvider.azurekv': 'Azure Key Vault',
  'workbench.variables.table.smProvider.hashivault': 'HashiCorp Vault',
  'workbench.variables.table.smField.provider': 'Provider',
  'workbench.variables.table.smField.vault': 'Vault',
  'workbench.variables.table.smField.item': 'Item',
  'workbench.variables.table.smField.field': 'Field',
  'workbench.variables.table.smField.account': 'Account',
  'workbench.variables.table.smField.secretId': 'Secret ID',
  'workbench.variables.table.smField.service': 'Service',
  'workbench.variables.table.smField.name': 'Name',
  'workbench.variables.table.smField.stage': 'Stage',
  'workbench.variables.table.smField.region': 'Region',
  'workbench.variables.table.smField.profile': 'Profile',
  'workbench.variables.table.smField.vaultUrl': 'Vault URL',
  'workbench.variables.table.smField.version': 'Version',
  'workbench.variables.table.smField.mount': 'Mount',
  'workbench.variables.table.smField.path': 'Path',
  'workbench.variables.table.smField.key': 'Key',
  'workbench.variables.table.smField.serverUrl': 'Server URL',
  'workbench.variables.table.smFieldOptional': '{label} (optional)',
  'workbench.variables.table.smStatus.notTested': 'Not tested',
  'workbench.variables.table.smStatus.connected': 'Connected',
  'workbench.variables.table.smStatus.connectedDetail': 'The last contact succeeded at {time}.',
  'workbench.variables.table.smStatus.notInstalled': 'Not available on this device',
  'workbench.variables.table.smStatus.integrationDisabled': 'Integration disabled',
  'workbench.variables.table.smStatus.noCredentials': 'No credentials configured',
  'workbench.variables.table.smStatus.locked': 'Locked',
  'workbench.variables.table.smStatus.denied': 'Access denied',
  'workbench.variables.table.smStatus.unreachable': 'Unreachable',
  'workbench.variables.table.smStatus.brokerUnreachable': 'Connect the desktop app',
  'workbench.variables.table.smStatus.noConnection': 'No connection selected',
  'workbench.variables.table.smStatus.guidance.onepassword.connected':
    '1Password asks for approval again after 10 minutes of inactivity; the next use prompts.',
  'workbench.variables.table.smStatus.guidance.onepassword.unreachable':
    'The 1Password app did not accept the connection. Check that the account name matches its sidebar and that Settings › Developer › Integrate with 1Password SDKs is turned on.',
  'workbench.variables.table.smConnection': 'Connection',
  'workbench.variables.table.smConnectionPlaceholder': 'Connection…',
  'workbench.variables.table.smConnectionDesktopOnly': 'Set up in the desktop app',
  'workbench.variables.table.smConnectionConnectDesktop': 'Connect the desktop app',
  'workbench.variables.table.smConnectionNone': 'No connection for this provider yet',
  'workbench.variables.table.smConnectionManage': 'Manage…',
  'workbench.variables.table.smField.auth': 'Authentication',
  'workbench.variables.table.smField.auth.app': 'Desktop app (biometric)',
  'workbench.variables.table.smField.auth.serviceAccount': 'Service account token (environment)',
  'workbench.variables.table.smField.auth.appHint':
    'Needs the 1Password app with Settings › Developer › Integrate with 1Password SDKs turned on; the account name is the one its sidebar shows.',
  'workbench.variables.table.smField.namespace': 'Namespace',
  'workbench.variables.table.smField.authMethod': 'Auth method',
  'workbench.variables.table.smField.authMethod.token': 'Token',
  'workbench.variables.table.smField.authMethod.approle': 'AppRole',
  'workbench.variables.table.smField.authMethod.oidc': 'OIDC',
  'workbench.variables.secretManagers.addDesktopOnly': 'Add connections in the desktop app.',
  'workbench.variables.secretManagers.editDesktopOnly': 'Edit or remove connections in the desktop app.',
  'workbench.variables.secretManagers.add': 'Add connection',
  'workbench.variables.secretManagers.empty': 'No secret manager connections yet',
  'workbench.variables.secretManagers.emptyHint':
    'Connect a secret manager once; Vault entries then reference secrets by path through it, and the secret is fetched only when a request runs.',
  'workbench.variables.secretManagers.header.label': 'Name',
  'workbench.variables.secretManagers.header.provider': 'Provider',
  'workbench.variables.secretManagers.header.target': 'Account or server',
  'workbench.variables.secretManagers.header.status': 'Status',
  'workbench.variables.secretManagers.row.test': 'Test',
  'workbench.variables.secretManagers.row.edit': 'Edit',
  'workbench.variables.secretManagers.row.remove': 'Remove',
  'workbench.variables.secretManagers.form.provider': 'Provider',
  'workbench.variables.secretManagers.form.label': 'Name',
  'workbench.variables.secretManagers.form.labelPlaceholder': 'Work',
  'workbench.variables.secretManagers.form.save': 'Save',
  'workbench.variables.secretManagers.form.cancel': 'Cancel',
  'workbench.variables.secretManagers.form.incomplete': 'Fill in the required fields.',
  'workbench.variables.secretManagers.test.ok': 'Connected — {label} is authorized on this device.',
  'workbench.variables.secretManagers.test.failed': 'Could not connect: {detail}',
  'workbench.variables.secretManagers.saveFailedDetail': 'Could not save the connection: {message}',
  'workbench.variables.secretManagers.browserNote':
    'Secret manager connections live on the desktop app. Open it to add or test one.',
  'workbench.variables.secretManagers.browserNoteConnected':
    "These connections are the desktop app's. Test them from here; add or edit them in the desktop app.",
  'workbench.variables.table.smInfo.exampleCaption': 'Example connection and reference',
  'workbench.variables.table.smInfo.referenceTitle': 'Reference',
  'workbench.variables.table.smInfo.fieldsHeading': 'Fields',
  'workbench.variables.table.smInfo.reference':
    'The path to one secret inside the manager. The value is fetched through the connection only when a request runs and is never stored here.',
  'workbench.variables.table.smInfo.label':
    "Your own name for this connection — what the Vault row's connection picker shows. It never reaches the manager.",
  'workbench.variables.table.smInfo.provider.onepassword':
    'Secrets stay in 1Password. A Vault entry names a vault, an item and a field; the value is fetched through the 1Password app on this device (it asks you to approve) or a service account token, only when a request runs.',
  'workbench.variables.table.smInfo.provider.bitwarden':
    'Secrets stay in Bitwarden Secrets Manager. A Vault entry names a secret by its ID; the value is fetched with the machine account access token this device holds, only when a request runs.',
  'workbench.variables.table.smInfo.provider.oskeychain':
    "Secrets stay in this computer's credential store — macOS Keychain, Windows Credential Manager or Secret Service on Linux. A Vault entry names a service and an account; the value is read only when a request runs.",
  'workbench.variables.table.smInfo.provider.awssm':
    'Secrets stay in AWS Secrets Manager. A Vault entry names a secret and optionally a stage; the value is fetched with the AWS credentials this device holds, only when a request runs.',
  'workbench.variables.table.smInfo.provider.azurekv':
    'Secrets stay in Azure Key Vault. A Vault entry names a secret and optionally a version in one Key Vault; the value is fetched with the Azure identity this device holds, only when a request runs.',
  'workbench.variables.table.smInfo.provider.hashivault':
    'Secrets stay in HashiCorp Vault. A Vault entry names a mount, a path and a key; the value is fetched from the server with the auth method you pick, only when a request runs.',
  'workbench.variables.table.smInfo.connection.onepassword.account':
    'The account name exactly as the 1Password app lists it in its sidebar — the app matches on this name.',
  'workbench.variables.table.smInfo.connection.onepassword.auth':
    "How this device signs in: the 1Password desktop app, which asks you to approve each session (Touch ID where available), or a service account token read from OP_SERVICE_ACCOUNT_TOKEN in this app's environment for machines without the app.",
  'workbench.variables.table.smInfo.connection.bitwarden.serverUrl':
    'Leave blank for bitwarden.com; set the address of a self-hosted or EU server.',
  'workbench.variables.table.smInfo.connection.awssm.profile':
    'The named profile from the AWS credentials file on this device; blank uses the default credential chain.',
  'workbench.variables.table.smInfo.connection.awssm.region':
    "The region the secrets live in; blank uses the profile's or the environment's default region.",
  'workbench.variables.table.smInfo.connection.azurekv.vaultUrl':
    "The Key Vault's own URL (https://<name>.vault.azure.net) — one connection per Key Vault.",
  'workbench.variables.table.smInfo.connection.hashivault.serverUrl':
    "The HashiCorp Vault server's address, including the port.",
  'workbench.variables.table.smInfo.connection.hashivault.namespace':
    'The namespace on an Enterprise server; blank for the root namespace.',
  'workbench.variables.table.smInfo.connection.hashivault.authMethod':
    'How this device authenticates to the server: a token, an AppRole, or OIDC through your identity provider.',
  'workbench.variables.table.smInfo.locator.onepassword.vault': 'The 1Password vault that holds the item, by name.',
  'workbench.variables.table.smInfo.locator.onepassword.item': "The item's title, as 1Password shows it.",
  'workbench.variables.table.smInfo.locator.onepassword.field':
    "The field inside the item — password, credential or a custom field's label; write section/field when the field sits in a section.",
  'workbench.variables.table.smInfo.locator.bitwarden.secretId':
    "The secret's ID in Bitwarden Secrets Manager — the UUID on its page.",
  'workbench.variables.table.smInfo.locator.oskeychain.service':
    "The service the entry is stored under — the item's name in Keychain Access or the target in Credential Manager.",
  'workbench.variables.table.smInfo.locator.oskeychain.account': 'The account name on that entry.',
  'workbench.variables.table.smInfo.locator.awssm.name': "The secret's name or its full ARN.",
  'workbench.variables.table.smInfo.locator.awssm.stage': 'The staging label to read; blank reads AWSCURRENT.',
  'workbench.variables.table.smInfo.locator.azurekv.name': "The secret's name in the Key Vault.",
  'workbench.variables.table.smInfo.locator.azurekv.version': 'A specific version to read; blank reads the latest.',
  'workbench.variables.table.smInfo.locator.hashivault.mount':
    'The secrets engine mount path — secret for the default KV engine.',
  'workbench.variables.table.smInfo.locator.hashivault.path': 'The path to the secret under that mount.',
  'workbench.variables.table.smInfo.locator.hashivault.key': 'The key inside the secret whose value is read.',
  'workbench.variables.table.certPlaceholder': 'Certificate (PEM)',
  'workbench.variables.table.certKeyPlaceholder': 'Private key (PEM)',
  'workbench.variables.table.passphrasePlaceholder': 'Key passphrase (optional)',
  'workbench.variables.table.showCertificate': 'Show certificate',
  'workbench.variables.table.hideCertificate': 'Hide certificate',
  'workbench.variables.table.seedPlaceholder': 'Base32 seed',
  'workbench.variables.table.showSeed': 'Show seed',
  'workbench.variables.table.hideSeed': 'Hide seed',
  'workbench.variables.table.totpSummary': '{algorithm} · {digits} digits · {period}s',
  'workbench.variables.table.totpSummaryIssuer': '{algorithm} · {digits} digits · {period}s · {issuer}',
  'workbench.variables.table.issuerPlaceholder': 'Issuer',

  // ── Shared page chrome ──────────────────────────────────────────────
  'workbench.variables.variablesCount': 'VARIABLES ({count})',

  // ── Workspace variables page ────────────────────────────────────────
  'workbench.variables.workspace.title': 'Workspace Variables',
  'workbench.variables.workspace.description':
    'Shared across every environment in this workspace. Lowest priority — overridden by collection, environment, and vault scopes.',
  'workbench.variables.workspace.saveFailed': 'Failed to save workspace variables',
  'workbench.variables.workspace.saveFailedDetail': 'Failed to save workspace variables: {message}',

  // ── Environment page ────────────────────────────────────────────────
  'workbench.variables.environment.notFound': 'Environment not found.',
  'workbench.variables.environment.activeTag': 'Active',
  'workbench.variables.environment.defaultTag': 'Default',
  'workbench.variables.environment.defaultTooltip':
    'Resolver falls back here when the active env is missing a variable.',
  'workbench.variables.environment.setActive': 'Set active',
  'workbench.variables.environment.setDefault': 'Set as default',
  'workbench.variables.environment.unsetDefault': 'Unset default',
  'workbench.variables.environment.setDefaultTooltip':
    'Set as default — resolver falls back here when the active env is missing a variable.',
  'workbench.variables.environment.unsetDefaultTooltip':
    'Unset as default — resolver will stop falling back to this env.',
  'workbench.variables.environment.deletedElsewhere': 'Environment was deleted from another tab',
  'workbench.variables.environment.updateFailed': 'Failed to update environment',
  'workbench.variables.environment.updateFailedDetail': 'Failed to update environment: {message}',

  // ── Collection variables page ───────────────────────────────────────
  'workbench.variables.collection.descriptionRule':
    'Variables available to every rule inside this collection. Overridden by environment and vault scopes; overrides the workspace scope. Stored in plain text — use the Vault for secrets.',
  'workbench.variables.collection.descriptionRequest':
    'Variables available to every request inside this collection. Overridden by environment and vault scopes; overrides the workspace scope. Stored in plain text — use the Vault for secrets.',
  'workbench.variables.collection.descriptionTemplate':
    'Variables available to every template inside this collection. Overridden by environment and vault scopes; overrides the workspace scope. Stored in plain text — use the Vault for secrets.',
  'workbench.variables.collection.deletedElsewhere': 'Collection was deleted from another tab',
  'workbench.variables.collection.saveFailed': 'Failed to save collection variables',
  'workbench.variables.collection.saveFailedDetail': 'Failed to save collection variables: {message}',

  // ── Vault page ──────────────────────────────────────────────────────
  'workbench.variables.vault.title': 'Vault',
  'workbench.variables.vault.infoBanner':
    'Vault secrets are encrypted at rest, never leave this device, and take priority over every other scope.',
  'workbench.variables.vault.trustedRootsNote':
    'Looking for CA certificates? Trusted certificates are workspace data, not secrets — they live in their own tab.',
  'workbench.variables.vault.trustedRootsLink': 'Open trusted certificates',
  'workbench.variables.vault.secretManagersNote':
    'Secret manager accounts and servers are device settings, not Vault entries.',
  'workbench.variables.vault.secretManagersLink': 'Open secret managers',
  'workbench.variables.vault.cipherLocked':
    'Secrets storage is locked — the system denied access to its keychain, so vault secrets cannot be read or saved this session.',
  'workbench.variables.vault.cipherLockedRelaunch': 'Relaunch app',
  'workbench.variables.vault.lockedTitle': 'Vault locked — at-rest key lost',
  'workbench.variables.vault.lockedDescription':
    "This vault's secrets are still stored on this device but can no longer be decrypted: the at-rest key that sealed them is gone (cleared browser data, a new profile, or a reset extension key). Editing is disabled so a new entry can't overwrite the sealed data. Re-enter the secrets to unlock the vault — the existing entries will be replaced.",
  'workbench.variables.vault.secretsCount':
    'SECRETS ({strings} string · {totps} TOTP · {certs} certificate · {refs} secret manager)',
  'workbench.variables.vault.saveFailed': 'Failed to save vault',
  'workbench.variables.vault.saveFailedDetail': 'Failed to save vault: {message}',

  // ── Live variables list page ────────────────────────────────────────
  'workbench.variables.live.title': 'Live Variables',
  'workbench.variables.live.newVariable': 'New live variable',
  'workbench.variables.live.descriptionPrefix':
    'Each binding maps a name to a capture from a Workflow (a scheduled request chain). Referenced in rules and requests as',
  'workbench.variables.live.descriptionSuffix': '.',
  'workbench.variables.live.headerName': 'Name',
  'workbench.variables.live.headerValue': 'Value',
  'workbench.variables.live.headerWorkflow': 'Workflow',
  'workbench.variables.live.empty': "No live variables yet. Create one to bind a name to a workflow's captured value.",
  'workbench.variables.live.draftMarker': 'draft',
  'workbench.variables.live.offMarker': 'off',
  'workbench.variables.live.overrideMarker': 'override',
  'workbench.variables.live.clickEyeToReveal': 'Click eye to reveal',
  'workbench.variables.live.showValue': 'Show value',
  'workbench.variables.live.hideValue': 'Hide value',
  'workbench.variables.live.notCapturedYet': 'not captured yet',
  'workbench.variables.live.missingWorkflow': 'missing workflow',
  'workbench.variables.live.refreshNow': 'Refresh workflow now',
  'workbench.variables.live.refreshAria': 'Refresh {name}',
  'workbench.variables.live.editBinding': 'Edit binding (name / enabled / override)',
  'workbench.variables.live.editAria': 'Edit {name}',
  'workbench.variables.live.delete': 'Delete',
  'workbench.variables.live.deleteAria': 'Delete {name}',
  'workbench.variables.live.deleteFailed': 'Failed to delete "{name}"',

  // ── Variable Scope tool window (Scope panel) ────────────────────────
  'workbench.variables.panel.scope.vault': 'Vault',
  'workbench.variables.panel.scope.environment': 'Environment',
  'workbench.variables.panel.scope.collection': 'Collection',
  'workbench.variables.panel.scope.workspace': 'Workspace',
  'workbench.variables.panel.scope.live': 'Live',
  'workbench.variables.panel.inContextTitle': 'In scope',
  'workbench.variables.panel.inContextTitleNamed': 'In scope: {name}',
  'workbench.variables.panel.inContextSummary':
    'The variables the active rule, request, or template references — each resolved through every scope so you see the exact value that will apply. Empty until you open one.',
  'workbench.variables.panel.allScopesTitle': 'All scopes',
  'workbench.variables.panel.allScopesSummary':
    "Every variable defined across all scopes, grouped by resolution priority. Open a scope's (i) for how to reference it and where it ranks.",
  'workbench.variables.panel.sectionAboutAria': 'About {title}',
  'workbench.variables.panel.scopeAboutAria': 'About {scope} variables',
  'workbench.variables.panel.scopeSummary.vault': 'Per-user secrets, stored in your vault and never synced.',
  'workbench.variables.panel.scopeSummary.environment':
    'Variables from the active environment, with default-environment fallback.',
  'workbench.variables.panel.scopeSummary.collection': 'Variables scoped to the active collection.',
  'workbench.variables.panel.scopeSummary.workspace': 'Variables shared across the whole workspace.',
  'workbench.variables.panel.scopeSummary.live': 'A workflow-backed value, resolved from the latest run.',
  'workbench.variables.panel.scopeInfo.title': '{label} {qualifier}',
  'workbench.variables.panel.scopeInfo.qualifierSecret': 'secret',
  'workbench.variables.panel.scopeInfo.qualifierVariable': 'variable',
  'workbench.variables.panel.scopeInfo.writePrefix': 'Write',
  'workbench.variables.panel.scopeInfo.liveOnlyMiddle': 'only — not as bare',
  'workbench.variables.panel.scopeInfo.orJustMiddle': 'or just',
  'workbench.variables.panel.scopeInfo.sentenceEnd': '.',
  'workbench.variables.panel.scopeInfo.barePrefix': 'Bare',
  'workbench.variables.panel.scopeInfo.bareSuffix': 'resolves by priority:',
  'workbench.variables.panel.scopeInfo.liveOutside': 'Live sits outside this order.',
  'workbench.variables.panel.env.subtitleActiveDefault': '{active} · default: {default}',
  'workbench.variables.panel.env.subtitleNoneDefault': 'No environment · default: {default}',
  'workbench.variables.panel.env.subtitleNone': 'No environment',
  'workbench.variables.panel.env.editTooltip': 'Open the environment variables editor',
  'workbench.variables.panel.env.createTooltip': 'Create your first environment',
  'workbench.variables.panel.env.selectTooltip': 'Choose the active environment',
  'workbench.variables.panel.collection.noneActive': 'No active collection',
  'workbench.variables.panel.live.resolvedCount': '{resolved}/{total} resolved',
  'workbench.variables.panel.live.noneDefined': 'no live variables defined',
  'workbench.variables.panel.action.edit': 'Edit',
  'workbench.variables.panel.action.editTooltip': 'Open the {scope} variables editor',
  'workbench.variables.panel.action.create': 'Create',
  'workbench.variables.panel.action.select': 'Select',
  'workbench.variables.panel.emptyScopeSecrets': 'No secrets defined.',
  'workbench.variables.panel.emptyScopeVariables': 'No variables defined.',
  'workbench.variables.panel.openHint': 'Open a request or rule to see the variables it references.',
  'workbench.variables.panel.noneReferenced': 'No variables referenced in this {noun}.',
  'workbench.variables.panel.noun.rule': 'rule',
  'workbench.variables.panel.noun.request': 'request',
  'workbench.variables.panel.noun.template': 'template',
  'workbench.variables.panel.allResolved': ({ count }, locale) =>
    plural(locale, Number(count), { one: 'All {count} variable resolved', other: 'All {count} variables resolved' }),
  'workbench.variables.panel.unresolvedCount': '{count} unresolved',
  'workbench.variables.panel.valueUnresolved': 'unresolved',
  'workbench.variables.panel.valueEmpty': '(empty)',
  'workbench.variables.panel.showValue': 'Show value',
  'workbench.variables.panel.hideValue': 'Hide value',
  'workbench.variables.panel.copyValue': 'Copy value',
  'workbench.variables.panel.copied': 'Copied',
  'workbench.variables.panel.errors.title': 'Resolution issues ({count})',
  'workbench.variables.panel.errors.referenceTooltip': 'The raw reference inside {{…}}',
  'workbench.variables.panel.errors.reason.unresolved': 'unresolved',
  'workbench.variables.panel.errors.reason.unsetInScope': 'not in scope',
  'workbench.variables.panel.errors.reason.unknownNamespace': 'unknown namespace',
  'workbench.variables.panel.errors.reason.stepOutOfContext': 'step ref out of scope',
  'workbench.variables.panel.errors.reason.callOutOfContext': 'call ref out of scope',
  'workbench.variables.panel.errors.reason.mockOutOfContext': 'mock ref out of scope',
  'workbench.variables.panel.errors.reason.mockNotRunning': 'mock not running',
  'workbench.variables.panel.errors.reason.mockNoPlace': 'mocks cannot run here',
  'workbench.variables.panel.errors.reason.mockUnasked': 'desktop app did not answer',
  'workbench.variables.panel.errors.reason.mockUnreachable': 'mock out of reach',
  'workbench.variables.panel.errors.reason.empty': 'empty',
  'workbench.variables.panel.errors.reason.invalidResolvedValue': 'invalid value',
  'workbench.variables.panel.errors.reason.secretAuthorizationRequired': 'authorization required',
  'workbench.variables.panel.errors.reason.secretNotFound': 'secret not found',
  'workbench.variables.panel.errors.reason.secretUnavailable': 'manager unavailable',
  'workbench.variables.panel.errors.reason.secretBrokerUnreachable': 'desktop app not connected',

  // ── TOTP preview (workbench-pane-shared component) ─────────────────
  'workbench.totpPreview.copyCode': 'Copy code',
  'workbench.totpPreview.copied': 'Copied',
  'workbench.totpPreview.refreshesTooltip': 'Refreshes in {seconds}s',
  'workbench.totpPreview.refreshesAria': 'TOTP code refreshes in {seconds} seconds',
} as const satisfies Catalog;
