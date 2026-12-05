/**
 * Workbench editors — the API spec editor: outline/overview pane,
 * validation strip, and section chrome. OpenAPI/Protobuf structural
 * vocabulary (Paths / Schemas / rpc names) rides raw where it names
 * document structure.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': 'Specification not found.',
  'workbench.editors.spec.deletedElsewhere': 'This specification was deleted in another session.',
  'workbench.editors.spec.saveFailed': 'Could not save the specification.',
  'workbench.editors.spec.toolbar.goToSymbol': 'Go to symbol',
  'workbench.editors.spec.convert.refused': 'Could not convert the text: {reason}',
  'workbench.editors.spec.convert.confirmTitle': 'Convert to JSON?',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'This YAML holds {count} comment. JSON cannot hold comments, so it will not be kept. Undo brings the YAML back.',
      other:
        'This YAML holds {count} comments. JSON cannot hold comments, so they will not be kept. Undo brings the YAML back.',
    }),
  'workbench.editors.spec.convert.confirmOk': 'Convert',
  'workbench.editors.spec.nameKept':
    'The file keeps the name {name}: this specification already has a file named {taken}.',
  'workbench.editors.spec.outline.renameHoldsYaml': 'This file holds YAML, so its name cannot end in .json.',
  'workbench.editors.spec.outline.renameHoldsJson': 'This file holds JSON, so its name ends in .json.',
  'workbench.editors.spec.validation.clean': 'No problems found',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} error', other: '{count} errors' }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} warning', other: '{count} warnings' }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} hint', other: '{count} hints' }),
  'workbench.editors.spec.problems.line': 'Line {line}',
  'workbench.editors.spec.rules.builtIn': '{format} rules, built in',
  'workbench.editors.spec.rules.fromRulesFile': '{format} rules, from the rules file',
  'workbench.editors.spec.rules.rulesFileNotUsed': '{format} rules, built in: the rules file was not used',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} more finding not listed',
      other: '{count} more findings not listed',
    }),
  'workbench.editors.spec.rules.elsewhere': 'The {format} rules run in Chrome and Edge',
  'workbench.editors.spec.rules.gaveUp': 'The rules did not finish on this text',
  'workbench.editors.spec.rules.failed': 'The rules could not run: {reason}',
  'workbench.editors.spec.rules.checking': 'Checking the rules…',
  'workbench.editors.spec.rules.again': 'Try again',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': 'In this editor',
  'workbench.editors.spec.lint.tab.command': 'Command',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': 'Show the command',
  'workbench.editors.spec.lint.ci.provider': 'Provider',
  'workbench.editors.spec.lint.command.run': 'Run in Terminal',
  'workbench.editors.spec.lint.command.noFolder': 'This workspace has no folder on disk.',
  'workbench.editors.spec.lint.command.installBody':
    'This line is run by the oh command-line tool, which isn’t installed on this machine yet. ' +
    'Run this in any terminal to install it, then press Run in Terminal again:',
  'workbench.editors.spec.lint.notCheckedHere':
    'The {format} rules did not check this text here; the command {command} does.',
  'workbench.editors.spec.lint.formatHasNoRules':
    'This format has no rules: the text is only checked for whether it parses.',
  'workbench.editors.spec.lint.command.how': 'Run from the workspace folder’s root to check the saved file.',
  'workbench.editors.spec.lint.command.pathHeld':
    'This spec’s path has characters a shell reads its own way: type it in place of {placeholder}.',
  'workbench.editors.spec.rulesFile.empty': 'This workspace has no rules file.',
  'workbench.editors.spec.rulesFile.start': 'Start a rules file',
  'workbench.editors.spec.rulesFile.reads': 'The rules file reads',
  'workbench.editors.spec.rulesFile.elsewhere': 'A rules file is checked in Chrome and Edge',
  'workbench.editors.spec.rulesFile.tooLong': 'The rules file is too long to save: at most {max} characters.',
  'workbench.editors.spec.rulesFile.saveFailed': 'Could not save the rules file.',
  'workbench.editors.spec.rulesFile.refusal.tooLarge': 'The text is larger than a rules file may be',
  'workbench.editors.spec.rulesFile.refusal.unreadable': 'The text does not read as YAML or JSON',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile':
    'This is not a rules file: it holds neither rules nor extends',
  'workbench.editors.spec.rulesFile.refusal.unknownKey': '“{name}” is not a key a rules file may hold here',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': '“{name}” is not a built-in set',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': 'This is not the name of a built-in set',
  'workbench.editors.spec.rulesFile.refusal.ruleName': '“{name}” is not a name a rule may have',
  'workbench.editors.spec.rulesFile.refusal.unknownRule': 'No set this file extends holds a rule named “{name}”',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': '“{name}” is not one of the rules’ functions',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': 'This rule names no function',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText': 'A rules file may not hold {mark} in a text',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath': 'A field is a name here, not a path that starts with $',
  'workbench.editors.spec.rulesFile.refusal.given.other': 'This given is not one a rules file may write',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'A given starts at the document’s root, $',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': 'This given is longer than a given may be',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep': 'This given takes a step a rules file may not write',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    'A quoted name in this given is not closed, or holds a backslash or a line break',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    'A filter in this given is not closed, or text follows where the path ends',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    'A filter in this given calls something, which a rules file may not',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    'A filter in this given reaches a member by something other than a name or an index',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName': 'This given uses a name a rules file may not',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    'A filter in this given holds a word or a mark a rules file does not know',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep': 'The filters in this given are nested too deep',
  'workbench.editors.spec.rulesFile.refusal.engine': 'The rules engine refused this file',
  'workbench.editors.spec.rulesFile.refusal.unnamed': 'A rules file may not hold this',
  'workbench.editors.spec.outline.rootBadge': 'ROOT',
  'workbench.editors.spec.outline.makeRoot': 'Mark as Root file',
  'workbench.editors.spec.outline.groups.servers': 'Servers',
  'workbench.editors.spec.outline.groups.tags': 'Tags',
  'workbench.editors.spec.outline.groups.paths': 'Paths',
  'workbench.editors.spec.outline.groups.components': 'Components',
  'workbench.editors.spec.outline.groups.schemas': 'Schemas',
  'workbench.editors.spec.outline.groups.securitySchemes': 'Security Schemes',
  'workbench.editors.spec.outline.groups.security': 'Security',
  'workbench.editors.spec.outline.groups.package': 'Package',
  'workbench.editors.spec.outline.groups.imports': 'Imports',
  'workbench.editors.spec.outline.groups.services': 'Services',
  'workbench.editors.spec.outline.groups.messages': 'Messages',
  'workbench.editors.spec.outline.groups.enums': 'Enums',
  'workbench.editors.spec.outline.groups.channels': 'Channels',
  'workbench.editors.spec.outline.groups.operations': 'Operations',
  'workbench.editors.spec.outline.groups.query': 'Query',
  'workbench.editors.spec.outline.groups.mutation': 'Mutation',
  'workbench.editors.spec.outline.groups.subscription': 'Subscription',
  'workbench.editors.spec.outline.groups.types': 'Types',
  'workbench.editors.spec.outline.groups.interfaces': 'Interfaces',
  'workbench.editors.spec.outline.groups.unions': 'Unions',
  'workbench.editors.spec.outline.groups.inputs': 'Inputs',
  'workbench.editors.spec.outline.groups.scalars': 'Scalars',
  'workbench.editors.spec.outline.groups.directives': 'Directives',
  'workbench.editors.spec.outline.groups.files': 'Files',
  'workbench.editors.spec.outline.streaming.unary': 'Unary',
  'workbench.editors.spec.outline.streaming.server': 'Server streaming',
  'workbench.editors.spec.outline.streaming.client': 'Client streaming',
  'workbench.editors.spec.outline.streaming.bidi': 'Bidirectional streaming',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': 'Add server',
  'workbench.editors.spec.outline.add.tag': 'Add tag',
  'workbench.editors.spec.outline.add.path': 'Add path',
  'workbench.editors.spec.outline.add.operation': 'Add operation',
  'workbench.editors.spec.outline.add.schema': 'Add schema',
  'workbench.editors.spec.outline.add.securityScheme': 'Add security scheme',
  'workbench.editors.spec.outline.add.securityRequirement': 'Add security requirement',
  'workbench.editors.spec.outline.add.channel': 'Add channel',
  'workbench.editors.spec.outline.add.message': 'Add message',
  'workbench.editors.spec.outline.add.field': 'Add field',
  'workbench.editors.spec.outline.add.type': 'Add type',
  'workbench.editors.spec.outline.add.interface': 'Add interface',
  'workbench.editors.spec.outline.add.union': 'Add union',
  'workbench.editors.spec.outline.add.enum': 'Add enum',
  'workbench.editors.spec.outline.add.input': 'Add input',
  'workbench.editors.spec.outline.add.scalar': 'Add scalar',
  'workbench.editors.spec.outline.add.directive': 'Add directive',
  'workbench.editors.spec.outline.add.service': 'Add service',
  'workbench.editors.spec.outline.add.rpc': 'Add rpc',
  'workbench.editors.spec.preview.empty': 'Open a spec to read the part under its caret here.',
  'workbench.editors.spec.preview.unread': 'This text does not parse, so there is no part to read.',
  'workbench.editors.spec.preview.button': 'Preview',
  'workbench.editors.spec.preview.behind': 'This text does not parse. The card is of the last text that did.',
  'workbench.editors.spec.preview.external': 'A reference to another file is named as written; it is not read.',
  'workbench.editors.spec.preview.required': 'Required',
  'workbench.editors.spec.preview.heading.cookies': 'Cookies',
  'workbench.editors.spec.preview.heading.responses': 'Responses',
  'workbench.editors.spec.preview.heading.variables': 'Variables',
  'workbench.editors.spec.preview.heading.usedBy': 'Used by',
  'workbench.editors.spec.preview.usedByNone': 'Nothing refers to this schema.',
  'workbench.editors.spec.generate.button': 'Generate Collection',
  'workbench.editors.spec.generate.collectionsButton': 'Collections',
  'workbench.editors.spec.generate.popoverTitle': 'Generated collections',
  'workbench.editors.spec.generate.modalTitle': 'GENERATE COLLECTION',
  'workbench.editors.spec.generate.namePlaceholder': 'Collection name',
  'workbench.editors.spec.generate.nameRequired': 'The collection needs a name',
  'workbench.editors.spec.generate.dirtyHint':
    'Unsaved editor changes are not included — generation uses the last saved document.',
  'workbench.editors.spec.generate.parseFailed': "This specification doesn't parse",
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} request', other: '{count} requests' }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} folder', other: '{count} folders' }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} collection variable', other: '{count} collection variables' }),
  'workbench.editors.spec.generate.action': 'Generate',
  'workbench.editors.spec.generate.success': 'Generated "{name}" — {summary}',
  'workbench.editors.spec.generate.failed': 'Could not create the collection.',
  'workbench.editors.spec.generate.linkFailed':
    'The collection was generated, but recording its spec link failed — it will not appear in this list.',
  'workbench.editors.spec.generate.field.name': 'Name',
  'workbench.editors.spec.generate.field.requestNames': 'Request names',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    'The summary; where an operation has none, its id, then its method and path.',
  'workbench.editors.spec.generate.field.folders': 'Folders',
  'workbench.editors.spec.generate.field.foldersHelp': 'One folder a tag, a folder for each step of the path, or none.',
  'workbench.editors.spec.generate.field.optionalParameters': 'Optional parameters',
  'workbench.editors.spec.generate.field.optionalParametersHelp': 'Switched off on each request, or switched on.',
  'workbench.editors.spec.generate.field.deprecatedOperations': 'Deprecated operations',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': 'Included and marked, or left out.',
  'workbench.editors.spec.generate.field.authorizationHelp':
    'On the collection and inherited, or written on every request.',
  'workbench.editors.spec.generate.option.summary': 'Summary',
  'workbench.editors.spec.generate.option.path': 'Path',
  'workbench.editors.spec.generate.option.none': 'None',
  'workbench.editors.spec.generate.option.off': 'Off',
  'workbench.editors.spec.generate.option.on': 'On',
  'workbench.editors.spec.generate.option.included': 'Included',
  'workbench.editors.spec.generate.option.leftOut': 'Left out',
  'workbench.editors.spec.generate.option.inherited': 'Inherited',
  'workbench.editors.spec.generate.option.eachRequest': 'Each request',
  'workbench.editors.spec.generate.more': 'More',
  'workbench.editors.spec.generate.treeCaption': 'What you get',
  'workbench.editors.spec.generateProto.blurb':
    'Generate a collection from this specification. Service methods become gRPC requests with their example messages pre-filled, grouped in a folder per service. The collection stays linked to this spec.',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} gRPC request', other: '{count} gRPC requests' }),
  'workbench.editors.spec.generateProto.empty': 'The document declares no service methods to generate from.',
  'workbench.editors.spec.generateProto.partial': 'Generated with gaps — {created} created, {failed} failed.',
  'workbench.editors.spec.generateWs.blurb':
    'Generate a collection from this specification. Operations become WebSocket requests targeting the document’s ws/wss server, or MQTT requests targeting its mqtt server, with an example message pre-filled from the channel’s schema. The collection stays linked to this spec.',
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} WebSocket request', other: '{count} WebSocket requests' }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} MQTT request', other: '{count} MQTT requests' }),
  'workbench.editors.spec.generateWs.empty': 'The document declares no operations to generate from.',
  'workbench.editors.spec.generateWs.noServer': 'The document declares no ws, wss, or mqtt server to connect to.',
  'workbench.editors.spec.generateWs.partial': 'Generated with gaps — {created} created, {failed} failed.',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} operation left out',
      other: '{count} operations left out',
    })} (${operations}) — the document has no such channel.`,
  'workbench.editors.spec.generateGraphql.blurb':
    'Generate a collection from this schema. Query and Mutation root fields become GraphQL requests with their document and example variables pre-filled, grouped in a folder per root type when both exist; subscription fields are left out. The collection stays linked to this spec.',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} GraphQL request', other: '{count} GraphQL requests' }),
  'workbench.editors.spec.generateGraphql.empty': 'The schema declares no Query or Mutation fields to generate from.',
  'workbench.editors.spec.generateGraphql.partial': 'Generated with gaps — {created} created, {failed} failed.',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    'Every generated request targets this endpoint; leave it blank to fill the URL in later.',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} subscription field left out',
      other: '{count} subscription fields left out',
    })} (${fields}) — subscriptions are not supported.`,
  'workbench.editors.spec.generateGraphql.problem': 'Schema problem: {message}',
  'workbench.editors.spec.update.button': 'Update',
  'workbench.editors.spec.update.protoUnavailable':
    'Updating from a Protobuf spec is not available yet — generate a fresh collection to pick up changes.',
  'workbench.editors.spec.update.graphqlUnavailable':
    'Updating from a GraphQL schema is not available yet — generate a fresh collection to pick up changes.',
  'workbench.editors.spec.update.inSyncBadge': 'In sync with the saved document',
  'workbench.editors.spec.update.driftedBadge': 'The specification changed since the last update',
  'workbench.editors.spec.update.modalTitle': 'UPDATE COLLECTION',
  'workbench.editors.spec.update.blurb':
    'Review the differences between the saved document and "{name}", then apply the selected updates. Unchecked rows are left untouched.',
  'workbench.editors.spec.update.dirtyHint':
    'Unsaved editor changes are not included — the update uses the last saved document.',
  'workbench.editors.spec.update.parseFailed': "This specification doesn't parse",
  'workbench.editors.spec.update.inSync':
    'No request-level differences — applying marks the collection in sync with the saved document.',
  'workbench.editors.spec.update.groupAdded': 'Added ({count})',
  'workbench.editors.spec.update.groupChanged': 'Changed ({count})',
  'workbench.editors.spec.update.groupRemoved': 'Removed from spec ({count})',
  'workbench.editors.spec.update.removeHint': 'Unchecked requests stay in the collection.',
  'workbench.editors.spec.update.groupCollection': 'Collection',
  'workbench.editors.spec.update.variablesRow': 'Collection variables',
  'workbench.editors.spec.update.authRow': 'Collection auth',
  'workbench.editors.spec.update.field.name': 'name',
  'workbench.editors.spec.update.field.description': 'description',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': 'headers',
  'workbench.editors.spec.update.field.params': 'params',
  'workbench.editors.spec.update.field.pathParams': 'path parameters',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': 'body',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), { one: 'Apply {count} update', other: 'Apply {count} updates' }),
  'workbench.editors.spec.update.markInSync': 'Mark in sync',
  'workbench.editors.spec.update.hashNote':
    'Applying records this document version on the collection link, so the link reads in sync even if rows were left unchecked.',
  'workbench.editors.spec.update.success': 'Updated "{name}" — {count} applied',
  'workbench.editors.spec.update.partial':
    '{applied} applied, {failed} failed — the collection may be partially updated.',
  'workbench.editors.spec.update.failed': 'Could not update the collection.',
} as const satisfies Catalog;
