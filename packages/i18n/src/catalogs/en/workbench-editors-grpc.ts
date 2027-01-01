/**
 * Workbench editors — the gRPC client editor and gRPC response
 * examples. gRPC status-code names, rpc/service identifiers, and
 * Protobuf vocabulary ride raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsGrpc = {
  // ── gRPC request editor ─────────────────────────────────────────────
  'workbench.editors.grpc.notFound': 'gRPC request not found.',
  'workbench.editors.grpc.urlPlaceholder': 'Enter URL',
  'workbench.editors.grpc.tls.disable': 'Disable TLS',
  'workbench.editors.grpc.tls.enable': 'Enable TLS',
  'workbench.editors.grpc.tls.secured': 'This call goes over a secured connection.',
  'workbench.editors.grpc.tls.plaintext': 'This call goes in plaintext, unsecured.',
  'workbench.editors.grpc.tls.settings': 'TLS & trust settings',
  'workbench.editors.grpc.method.placeholder': 'Select a method',
  'workbench.editors.grpc.method.noSpecPlaceholder': 'Link a Protobuf spec to pick a method',
  'workbench.editors.grpc.method.unresolvedGroup': 'Not in linked spec',
  'workbench.editors.grpc.method.unresolvedOption': '{rpc} (unresolved)',
  'workbench.editors.grpc.method.linkGroup': 'Link a Protobuf spec',
  'workbench.editors.grpc.method.importProto': 'Import a .proto file…',
  'workbench.editors.grpc.invoke.label': 'Invoke',
  'workbench.editors.grpc.invoke.stop': 'Stop',
  'workbench.editors.grpc.invoke.needsMethod': 'Pick a method that resolves against the linked spec to invoke',
  'workbench.editors.grpc.invoke.needsUrl': 'Enter a target host to invoke',
  'workbench.editors.grpc.invoke.failed': 'Invoke failed — the host did not answer the call',
  'workbench.editors.grpc.response.title': 'Response',
  'workbench.editors.grpc.response.empty.prompt': 'Invoke a method to get a response.',
  'workbench.editors.grpc.response.empty.invoking': 'Invoking…',
  'workbench.editors.grpc.status.kicker': 'gRPC status',
  // Canonical gRPC status vocabulary — the official per-code
  // descriptions, verbatim, so the pill popover reads exactly like the
  // protocol documentation.
  'workbench.editors.grpc.status.desc.unknownCode': 'A non-standard status code outside the gRPC vocabulary.',
  'workbench.editors.grpc.status.desc.OK':
    'Status code 0 OK is a standard response for successfully invoking a gRPC method.',
  'workbench.editors.grpc.status.desc.CANCELLED':
    'Status code 1 CANCELLED is returned if the operation is cancelled by the caller.',
  'workbench.editors.grpc.status.desc.UNKNOWN':
    "Status code 2 UNKNOWN is returned if the operation couldn't be completed because of an unknown error. For example, this error may be returned when a Status value received from another address space belongs to an error space that is not known in this address space. Also errors raised by APIs that do not return enough error information may be converted to this error.",
  'workbench.editors.grpc.status.desc.INVALID_ARGUMENT':
    'Status code 3 INVALID_ARGUMENT is returned if the client has specified an invalid argument. This stands for arguments that are problematic regardless of the state of the system (e.g. a malformed file name).',
  'workbench.editors.grpc.status.desc.DEADLINE_EXCEEDED':
    'Status code 4 DEADLINE_EXCEEDED is returned if the deadline expires before the operation could be completed. For operations that change the state of the system, this error may be returned even if the operation has completed successfully. For example, a successful response from a server could have been delayed long.',
  'workbench.editors.grpc.status.desc.NOT_FOUND':
    'Status code 5 NOT_FOUND is returned if a requested entity (e.g., file or directory) was not found.',
  'workbench.editors.grpc.status.desc.ALREADY_EXISTS':
    'Status code 6 ALREADY_EXISTS is returned if the entity you attempted to create (e.g., file or directory) already exists.',
  'workbench.editors.grpc.status.desc.PERMISSION_DENIED':
    'Status code 7 PERMISSION_DENIED is returned if the caller does not have permission to execute the specified operation. This error code does not imply the request is valid or the requested entity exists or satisfies other pre-conditions.',
  'workbench.editors.grpc.status.desc.RESOURCE_EXHAUSTED':
    'Status code 8 RESOURCE_EXHAUSTED is returned if a per-user quota, or perhaps the entire file system is out of space.',
  'workbench.editors.grpc.status.desc.FAILED_PRECONDITION':
    "Status code 9 FAILED_PRECONDITION is returned if the operation was rejected because of the system not being in the required state for the operation's execution. For example, the directory to be deleted is non-empty, an rmdir operation is applied to a non-directory, etc.",
  'workbench.editors.grpc.status.desc.ABORTED':
    'Status code 10 ABORTED is returned if the operation was aborted, typically due to a concurrency issue such as a sequencer check failure or transaction abort.',
  'workbench.editors.grpc.status.desc.OUT_OF_RANGE':
    'Status code 11 OUT_OF_RANGE is returned if the operation was attempted past the valid range. For example, seeking or reading past end-of-file.',
  'workbench.editors.grpc.status.desc.UNIMPLEMENTED':
    'Status code 12 UNIMPLEMENTED is returned if the operation is not implemented or is not supported/enabled in this service.',
  'workbench.editors.grpc.status.desc.INTERNAL':
    "Status code 13 INTERNAL is returned if there's an internal error. This means that some invariants expected by the underlying system have been broken.",
  'workbench.editors.grpc.status.desc.UNAVAILABLE':
    'Status code 14 UNAVAILABLE is returned if the service is currently unavailable.',
  'workbench.editors.grpc.status.desc.DATA_LOSS':
    'Status code 15 DATA_LOSS is returned if there is an irrecoverable data loss or corruption.',
  'workbench.editors.grpc.status.desc.UNAUTHENTICATED':
    'Status code 16 UNAUTHENTICATED is returned if the request does not have valid authentication credentials for the operation.',
  'workbench.editors.grpc.response.error.title': 'Call failed',
  'workbench.editors.grpc.response.error.localGuidance':
    'The call never reached a reply. Check the target, TLS mode, and that the server is reachable.',
  'workbench.editors.grpc.response.error.statusGuidance': 'Check the message and invoke the method again.',
  'workbench.editors.grpc.response.tab.response': 'Response',
  'workbench.editors.grpc.response.tab.metadata': 'Metadata',
  'workbench.editors.grpc.response.tab.metadataCount': 'Metadata ({count})',
  'workbench.editors.grpc.response.tab.trailers': 'Trailers',
  'workbench.editors.grpc.response.tab.trailersCount': 'Trailers ({count})',
  'workbench.editors.grpc.response.filterMetadata': 'Filter metadata',
  'workbench.editors.grpc.response.filterTrailers': 'Filter trailers',
  'workbench.editors.grpc.response.duration': '{ms} ms',
  'workbench.editors.grpc.response.noStatus': 'No gRPC status',
  'workbench.editors.grpc.response.connectionLost': 'Connection lost',
  'workbench.editors.grpc.response.includeDefaultValues': 'Include default values',
  'workbench.editors.grpc.response.noMessage': 'The reply carried no response message.',
  'workbench.editors.grpc.response.noMetadata': 'No metadata',
  'workbench.editors.grpc.response.noTrailers': 'No trailers',
  'workbench.editors.grpc.response.trailersOnly':
    'Trailers-only reply — the status arrived with the initial metadata and no message followed.',
  'workbench.editors.grpc.response.compressed':
    'The response frame is compressed — compression is not negotiated, so it cannot be decoded.',
  'workbench.editors.grpc.response.structuralNotice':
    'Structural decode (field numbers) — the response type did not resolve against the linked spec.',
  'workbench.editors.grpc.response.rawNotice': 'The message did not decode; raw bytes shown as base64.',
  'workbench.editors.grpc.response.extraFrames':
    '{count} message frames arrived — a unary reply carries one; showing the first.',
  'workbench.editors.grpc.response.incompleteTail': 'The response ended mid-frame; complete frames shown.',
  'workbench.editors.grpc.response.truncated': 'Response capped at {bytes} bytes.',
  'workbench.editors.grpc.tab.docs': 'Docs',
  'workbench.editors.grpc.tab.message': 'Message',
  'workbench.editors.grpc.tab.metadata': 'Metadata',
  'workbench.editors.grpc.tab.scripts': 'Scripts',
  'workbench.editors.grpc.tab.settings': 'Settings',
  'workbench.editors.grpc.messagePlaceholder': 'Request message as JSON',
  'workbench.editors.grpc.example.label': 'Use example message',
  'workbench.editors.grpc.example.needsMethod': 'Pick a method that resolves against the linked spec first',
  'workbench.editors.grpc.metadata.keyPlaceholder': 'Key',
  'workbench.editors.grpc.metadata.valuePlaceholder': 'Value',
  'workbench.editors.grpc.spec.selectLabel': 'Protobuf spec',
  'workbench.editors.grpc.spec.selectPlaceholder': 'Link a Protobuf spec…',
  'workbench.editors.grpc.spec.summary': '{services} services · {methods} methods',
  'workbench.editors.grpc.spec.parseFailure': '{path}: {message}',
  'workbench.editors.grpc.spec.issue': '{kind}: {reference}',
  'workbench.editors.grpc.spec.importReadFailed': 'Failed to read the file: {message}',
  'workbench.editors.grpc.spec.importFailed': 'Failed to import the .proto file',
  'workbench.editors.grpc.method.usingSpec': 'Using {name}',
  'workbench.editors.grpc.method.refreshSpec': 'Rebuild from the spec’s current files',
  // ── Service definition tab — the definition's source, server reflection ──
  'workbench.editors.grpc.tab.definition': 'Service definition',
  'workbench.editors.grpc.method.usingReflection': 'Using server reflection',
  'workbench.editors.grpc.method.refreshReflection': 'Ask the server again',
  'workbench.editors.grpc.method.reflecting': 'Asking the server for its methods…',
  'workbench.editors.grpc.method.reflectRetry': 'Try again',
  'workbench.editors.grpc.method.unresolvedGroupReflected': 'Not in the server’s definition',
  'workbench.editors.grpc.invoke.asksFirst': 'Invoke — asks the server for its definition first',
  'workbench.editors.grpc.invoke.picksFirst': 'Invoke — select a method first',
  'workbench.editors.grpc.example.needsMethodReflected': 'Pick a method the server’s definition declares first',
  'workbench.editors.grpc.definition.sourceLabel': 'Definition source',
  'workbench.editors.grpc.definition.source.reflection': 'Server reflection',
  'workbench.editors.grpc.definition.source.spec': 'Linked Protobuf spec',
  'workbench.editors.grpc.definition.notReflected':
    'Not reflected yet — the services load from the server through this request’s auth, metadata and settings.',
  'workbench.editors.grpc.definition.reflectedAt': 'Reflected {when}',
  'workbench.editors.grpc.definition.reflectedAtFrom': 'Reflected {when} from {address}',
  'workbench.editors.grpc.definition.reflect': 'Use server reflection',
  'workbench.editors.grpc.definition.needsUrl': 'Enter the server address first.',
  'workbench.editors.grpc.definition.failed': 'Reflection failed: {message}',
  'workbench.editors.grpc.definition.failure.unavailable': 'The server does not offer reflection.',
  'workbench.editors.grpc.definition.failure.refused': 'The server refused reflection: {message} (status {code}).',
  'workbench.editors.grpc.definition.failure.refusedNoMessage': 'The server refused reflection (status {code}).',
  'workbench.editors.grpc.definition.failure.refusedNoStatus': 'The server ended reflection with no status.',
  'workbench.editors.grpc.definition.failure.unreadable': 'The server’s answer does not read: {message}',
  'workbench.editors.grpc.definition.failure.unreadableFile': 'The server’s file {file} does not read: {message}',
  'workbench.editors.grpc.definition.failure.incomplete': 'The server ended before it answered every request.',
  'workbench.editors.grpc.definition.failure.tooLarge': 'The server’s definition is larger than {size}.',
  'workbench.editors.grpc.definition.failure.stopped': 'Reflection was stopped.',
  'workbench.editors.grpc.definition.services': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} service', other: '{count} services' }),
  'workbench.editors.grpc.definition.methods': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} method', other: '{count} methods' }),
  'workbench.editors.grpc.definition.refusedName': '{name}: {message} (status {code})',
  'workbench.editors.grpc.definition.noSpecLinked': 'No Protobuf spec is linked.',
  'workbench.editors.grpc.definition.hint':
    'The definition feeds the method list, the example message and how a call is written and read — reflected from the server through this request’s auth and settings, linked from a Protobuf spec, or imported from a .proto file.',
  'workbench.editors.grpc.definition.fault.imports': 'Some of the import directives couldn’t be resolved.',
  'workbench.editors.grpc.definition.fault.importDetail': 'unresolved import: {path}',
  'workbench.editors.grpc.definition.fault.unreadable': 'The spec’s text doesn’t read.',
  'workbench.editors.grpc.definition.fault.names': 'Some of the spec’s names couldn’t be resolved.',
  'workbench.editors.grpc.definition.fault.reflection': 'The server didn’t answer with its definition.',
  'workbench.editors.grpc.definition.fault.refused': 'The server kept some of its names back.',
  'workbench.editors.grpc.method.useSpecLead': 'Use a Protobuf spec to load the services and methods.',
  'workbench.editors.grpc.method.moreSpecs': 'View more specs',
  'workbench.editors.grpc.method.faultDetails': 'View error details',
  'workbench.editors.grpc.method.importProtoLine': 'Select a .proto file from your computer.',
  'workbench.editors.grpc.method.useReflectionLine': 'Load methods using server reflection.',
  'workbench.editors.grpc.settings.exampleCaption': 'Example call',
  'workbench.editors.grpc.settings.group.connection': 'Connection',
  'workbench.editors.grpc.settings.group.tls': 'TLS & trust',
  'workbench.editors.grpc.settings.group.messages': 'Messages',
  'workbench.editors.grpc.settings.groupInfo.connection':
    'How the call reaches the server: where the channel dials, the name the call is addressed to, the ceiling on the whole call, and the keepalive that catches a dead connection mid-call.',
  'workbench.editors.grpc.settings.groupInfo.tls':
    'How TLS channels establish trust: whether the server certificate is verified against the system roots, the client certificate this device presents, the TLS version window and cipher list on the handshake, and the SNI name it offers.',
  'workbench.editors.grpc.settings.groupInfo.messages':
    'How the workbench treats a message that does not parse — an app-wide posture shared with the API Requests settings, not a per-request field.',
  'workbench.editors.grpc.settings.unixSocketLabel': 'Unix socket',
  'workbench.editors.grpc.settings.unixSocketHelp':
    'Dial this local socket — an absolute Unix socket path, or a Windows named pipe like \\\\.\\pipe\\name — instead of opening a TCP connection. The target keeps deciding the :authority header, TLS server name, and certificate verification; only where the connection goes changes. Leave empty for a normal TCP connection.',
  'workbench.editors.grpc.settings.unixSocketPlaceholder': 'TCP connection (default)',
  'workbench.editors.grpc.settings.timeoutLabel': 'Call timeout',
  'workbench.editors.grpc.settings.timeoutHelp':
    'Wall-clock ceiling on the whole call — sent as the gRPC deadline so the server can enforce it, and enforced locally. Empty sets no deadline.',
  'workbench.editors.grpc.settings.timeoutPlaceholder': 'No limit (default)',
  'workbench.editors.grpc.settings.authorityLabel': 'Authority',
  'workbench.editors.grpc.settings.authorityHelp':
    "The :authority the call is addressed to on the wire — the name the server routes on — while the connection still goes to the target. For a gateway that routes on the authority, or a server reached by IP that expects its own name. TLS server name and certificate verification keep the target's host; the SNI server name setting changes that one. Leave empty to send the target itself.",
  'workbench.editors.grpc.settings.authorityPlaceholder': 'The target (default)',
  'workbench.editors.grpc.settings.keepaliveIntervalLabel': 'Keepalive ping',
  'workbench.editors.grpc.settings.keepaliveIntervalHelp':
    'Send an HTTP/2 PING on this cadence while the call is open, so a quiet server stream or a slow unary learns of a dead connection instead of waiting on the deadline. Each connection serves one call, so there is nothing to keep alive between calls. Servers reject pings arriving faster than their floor — 5 minutes without data flowing by default — by closing the connection with too_many_pings; the call then names it. Leave empty for no pings.',
  'workbench.editors.grpc.settings.keepaliveIntervalPlaceholder': 'No pings (default)',
  'workbench.editors.grpc.settings.keepaliveTimeoutLabel': 'Keepalive timeout',
  'workbench.editors.grpc.settings.keepaliveTimeoutHelp':
    'How long to wait for the ping’s acknowledgement before the connection is declared dead and the call ends naming it. Leave empty for the default of 20 s.',
  'workbench.editors.grpc.settings.keepaliveTimeoutPlaceholder': '20 s (default)',
  'workbench.editors.grpc.settings.sendInvalidMessageLabel': 'Send invalid messages',
  'workbench.editors.grpc.settings.sendInvalidMessageHelp':
    'When the message is not valid JSON, invoke anyway with an empty message and let the server answer — usually INVALID_ARGUMENT. Off by default: the invoke fails before the wire with the exact parse error. Applies to every gRPC request.',
  'workbench.editors.grpc.tab.auth': 'Authorization',
  'workbench.editors.grpc.auth.help':
    'Sent as authorization: Bearer <token> metadata on the call. An explicit authorization metadata row takes precedence.',
  'workbench.editors.grpc.auth.inheritUnsupported': '{type} — from {source} — cannot be applied to a gRPC call.',
  'workbench.editors.grpc.auth.helpOwn':
    'Minted once per invoke and sent as authorization (or the key’s own name) metadata on the call — a query placement never rides a gRPC call. An explicit metadata row with the same name takes precedence.',
  'workbench.editors.grpc.auth.ownUnsupported': '{type} cannot be applied to a gRPC call.',
  // ── gRPC streaming pane + message timeline ──────────────────────────
  'workbench.editors.grpc.stream.streamingBadge': 'Streaming',
  'workbench.editors.grpc.stream.stoppedBadge': 'Stopped',
  'workbench.editors.grpc.stream.tab.timeline': 'Timeline',
  'workbench.editors.grpc.stream.trailersPending': 'Trailers arrive when the call completes.',
  'workbench.editors.grpc.stream.sendMessage': 'Send message',
  'workbench.editors.grpc.stream.endStreaming': 'End streaming',
  'workbench.editors.grpc.stream.controlsIdle': 'Invoke the call to open the stream first',
  'workbench.editors.grpc.stream.sendFailed': 'The message did not send',
  'workbench.editors.grpc.timeline.requestSent': 'Request sent',
  'workbench.editors.grpc.timeline.noMetadataSent': 'No metadata sent.',
  // {metadata} marks where the linked word (receivedMetadataLink)
  // renders — the display splits on it, so word order stays free.
  'workbench.editors.grpc.timeline.receivedMetadata': 'Received {metadata}.',
  'workbench.editors.grpc.timeline.receivedMetadataLink': 'metadata',
  'workbench.editors.grpc.timeline.noMetadataReceived': 'No metadata received.',
  'workbench.editors.grpc.timeline.responseReceived': 'Response received',
  'workbench.editors.grpc.timeline.completed': 'Call completed',
  'workbench.editors.grpc.timeline.stopped': 'Call stopped',
  'workbench.editors.grpc.timeline.failed': 'Call failed',
  'workbench.editors.grpc.timeline.lost': 'Connection lost',
  'workbench.editors.grpc.timeline.noMatches': 'No messages match.',
  'workbench.editors.grpc.timeline.searchMessages': 'Search messages',
  'workbench.editors.grpc.timeline.filterAll': 'All',
  'workbench.editors.grpc.timeline.filterSent': 'Sent',
  'workbench.editors.grpc.timeline.filterReceived': 'Received',
  'workbench.editors.grpc.timeline.filterLifecycle': 'Lifecycle only',
  'workbench.editors.grpc.timeline.messageCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} message', other: '{count} messages' }),
  'workbench.editors.grpc.timeline.sortOrder': 'Sort order',
  'workbench.editors.grpc.timeline.newestFirst': 'Newest first',
  'workbench.editors.grpc.timeline.oldestFirst': 'Oldest first',
  'workbench.editors.grpc.timeline.showTypes': 'Show message types',
  'workbench.editors.grpc.timeline.groupByType': 'Group by message type',
  'workbench.editors.grpc.timeline.groupByDirection': 'Group by direction',
  'workbench.editors.grpc.timeline.rowsPerGroup': 'Rows per group',
  'workbench.editors.grpc.timeline.noLimit': 'No limit',
  'workbench.editors.grpc.timeline.clearMessages': 'Clear messages (display only)',
  'workbench.editors.grpc.timeline.filterAllMessages': 'All messages',
  'workbench.editors.grpc.timeline.directionFilter': 'Message direction',
  'workbench.editors.grpc.timeline.clear': 'Clear',
  'workbench.editors.grpc.timeline.sortBy': 'Sort by',
  'workbench.editors.grpc.timeline.view': 'View',
  'workbench.editors.grpc.timeline.viewTooltip': 'Display options',
  'workbench.editors.grpc.timeline.viewGroup': 'Group',
  'workbench.editors.grpc.timeline.viewShow': 'Show',
  'workbench.editors.grpc.timeline.messageCountFiltered': '{shown} of {total} messages',
  'workbench.editors.grpc.timeline.trustCertificate': 'Trust certificate',
  'workbench.editors.grpc.timeline.newMessages': 'New messages',
  'workbench.editors.grpc.timeline.sentAria': 'Sent message',
  'workbench.editors.grpc.timeline.receivedAria': 'Received message',
  'workbench.editors.grpc.timeline.copyMessage': 'Copy message',
  'workbench.editors.grpc.timeline.info.label': 'Message details',
  'workbench.editors.grpc.timeline.info.size': 'Size',
  'workbench.editors.grpc.timeline.script': '{hook} — {levels}',
  'workbench.editors.grpc.timeline.scriptFailed': '{hook} failed — {error}',
  // ── The call's scripts — the result panes' Scripts tab and tag ──────
  'workbench.editors.grpc.response.tab.scripts': 'Scripts',
  'workbench.editors.grpc.scripts.empty': 'No script has run in this call.',
  'workbench.editors.grpc.scripts.console': 'Console',
  'workbench.editors.grpc.scripts.tests': 'Tests',
  'workbench.editors.grpc.scripts.consoleEmpty': 'Nothing logged.',
  'workbench.editors.grpc.scripts.testsEmpty': 'No assertions registered.',
  'workbench.editors.grpc.scripts.attempt': 'attempt {attempt}',
  'workbench.editors.grpc.scripts.atMessage': 'message {index}',
  'workbench.editors.grpc.scripts.tag': 'Scripts · {count}',
  'workbench.editors.grpc.scripts.tagTitle': 'Call scripts',
  'workbench.editors.grpc.scripts.tagSummary': 'The hooks that ran in this call, with the levels that contributed.',
  'workbench.editors.grpc.scripts.tagSummaryFailed': 'A hook failed — its last error is listed under it.',
  'workbench.editors.grpc.scripts.runs': '{count} runs',
  'workbench.editors.grpc.scripts.runsOne': '1 run',
  'workbench.editors.grpc.scripts.failed': '{count} failed',
  'workbench.editors.grpc.scripts.dropped': '{count} dropped',
  'workbench.editors.grpc.scripts.marksCapped':
    'Per-message detail stopped after {count} runs; the hooks keep running and the full counts land when the call settles.',
  'workbench.editors.grpc.toast.deletedOtherTab': 'gRPC request was deleted from another tab',
  'workbench.editors.grpc.toast.updateFailed': 'Failed to update gRPC request',
  'workbench.editors.grpc.toast.updateFailedDetail': 'Failed to update gRPC request: {message}',
  'workbench.editors.grpc.response.saveResponse': 'Save Response',
  'workbench.editors.grpc.toast.savedExample': 'Saved example "{name}"',
  'workbench.editors.grpc.toast.saveExampleFailed': 'Failed to save example',
  'workbench.editors.grpc.toast.saveExampleFailedDetail': 'Failed to save example: {message}',
  'workbench.editors.grpcExample.loading': 'Loading example…',
  'workbench.editors.grpcExample.notFound': 'Example not found.',
  'workbench.editors.grpcExample.toast.deletedOtherTab': 'Example was deleted from another tab',
  'workbench.editors.grpcExample.toast.saveFailed': 'Failed to save example',
  'workbench.editors.grpcExample.toast.saveFailedDetail': 'Failed to save example: {message}',
  'workbench.editors.grpcExample.openInRequest': 'Open in Request',
  'workbench.editors.grpcExample.openInRequestTooltip':
    'Copy this example’s captured call into the parent gRPC request’s editor as unsaved edits',
  'workbench.editors.grpcExample.noMethod': 'No method recorded',
  'workbench.editors.grpcExample.capturedTooltip': 'Captured {date}',
  'workbench.editors.grpcExample.result.title': 'Captured response',
} as const satisfies Catalog;
