/**
 * Workbench editors — the API request editor: params/auth/headers/
 * body/scripts/settings tabs, send flow, response pane, and their
 * corpora.
 *
 * Raw by design inside or beside keyed values: HTTP methods, header
 * names, MIME types, auth scheme names (Basic / Bearer / OAuth 2.0
 * as spec vocabulary), `{{ns.NAME}}` variable refs, and technical
 * example placeholders.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsRequest = {
  // ── Request editor shell ───────────────────────────────────────────
  'workbench.editors.request.notFound': 'Request not found.',
  'workbench.editors.request.loading': 'Loading request…',
  'workbench.editors.request.toast.deletedOtherTab': 'Request was deleted from another tab',
  'workbench.editors.request.toast.updateFailed': 'Failed to update request',
  'workbench.editors.request.toast.updateFailedDetail': 'Failed to update request: {message}',
  'workbench.editors.request.toast.invalidSetting': '{label} is invalid — fix it in Settings before saving.',
  'workbench.editors.request.toast.savedExample': 'Saved example "{name}"',
  'workbench.editors.request.toast.saveExampleFailed': 'Failed to save example',
  'workbench.editors.request.toast.saveExampleFailedDetail': 'Failed to save example: {message}',
  'workbench.editors.request.send.label': 'Send',
  'workbench.editors.request.send.sending': 'Sending…',
  'workbench.editors.request.send.stop': 'Stop',
  'workbench.editors.request.send.stopTooltip': 'Stop the request and keep what has arrived',
  'workbench.editors.request.menu.copyAsCurl': 'Copy as cURL',
  'workbench.editors.request.menu.copyAsFetch': 'Copy as fetch',
  'workbench.editors.request.convert.menu': 'Convert to GraphQL request',
  'workbench.editors.request.convert.title': 'CONVERT TO GRAPHQL REQUEST',
  'workbench.editors.request.convert.body':
    '"{name}" becomes a GraphQL request in the same place — headers, auth, scripts, settings and docs carry over, and the HTTP request is removed.',
  'workbench.editors.request.convert.noteParamsFolded': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} query parameter is folded into the URL.',
      other: '{count} query parameters are folded into the URL.',
    }),
  'workbench.editors.request.convert.noteDisabledParamsDropped': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} disabled query parameter is dropped — a GraphQL request keeps none.',
      other: '{count} disabled query parameters are dropped — a GraphQL request keeps none.',
    }),
  'workbench.editors.request.convert.noteMethodChanged':
    'The {method} method becomes POST — every GraphQL operation posts.',
  'workbench.editors.request.convert.notePathParamsInlined': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} path parameter is written into the URL as its value reads.',
      other: '{count} path parameters are written into the URL as their values read.',
    }),
  'workbench.editors.request.convert.refusedPathParams':
    'Set a value for {keys} first — a GraphQL request has no path parameters.',
  'workbench.editors.request.convert.noteExamples': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} saved response moves under the new request.',
      other: '{count} saved responses move under the new request.',
    }),
  'workbench.editors.request.convert.ok': 'Convert',
  'workbench.editors.request.convert.notConvertible': 'Only a request whose body is GraphQL can be converted.',
  'workbench.editors.request.convert.saveFirst': 'Save the request before converting it.',
  'workbench.editors.request.convert.failed': 'Could not convert the request.',
  'workbench.editors.request.convert.failedDetail': 'Could not convert the request: {message}',
  'workbench.editors.request.convert.done': 'Converted "{name}" to a GraphQL request.',
  'workbench.editors.request.schemeHint':
    'Your URL has no scheme. It will be sent as https:// — click the URL bar and press Tab or Enter to lock it in.',

  // ── Request editor tab registry ────────────────────────────────────
  'workbench.editors.request.tab.docs': 'Docs',
  'workbench.editors.request.tab.params': 'Params',
  'workbench.editors.request.tab.authorization': 'Authorization',
  'workbench.editors.request.tab.headers': 'Headers',
  'workbench.editors.request.tab.body': 'Body',
  'workbench.editors.request.tab.scripts': 'Scripts',
  'workbench.editors.request.tab.settings': 'Settings',
  'workbench.editors.request.spec.selectPlaceholder': 'Link an OpenAPI spec…',
  'workbench.editors.request.spec.inheritedPlaceholder': 'Inherited from the collection: {name}',
  'workbench.editors.request.spec.fromCollection': 'From collection {name}',
  'workbench.editors.request.spec.drifted': 'The spec changed after this collection was generated.',
  'workbench.editors.request.spec.operation': 'Operation',
  'workbench.editors.request.spec.noOperation': 'No operation in the spec matches {method} {url}.',
  'workbench.editors.request.spec.inSync': 'In sync with the spec.',
  'workbench.editors.request.spec.fieldDiffers.name': 'The name differs from the spec.',
  'workbench.editors.request.spec.fieldDiffers.description': 'The description differs from the spec.',
  'workbench.editors.request.spec.fieldDiffers.url': 'The URL differs from the spec.',
  'workbench.editors.request.spec.fieldDiffers.headers': 'The headers differ from the spec.',
  'workbench.editors.request.spec.fieldDiffers.params': 'The params differ from the spec.',
  'workbench.editors.request.spec.fieldDiffers.pathParams': 'The path parameters differ from the spec.',
  'workbench.editors.request.spec.fieldDiffers.auth': 'The auth differs from the spec.',
  'workbench.editors.request.spec.fieldDiffers.body': 'The body differs from the spec.',
  'workbench.editors.request.spec.apply': 'Apply',
  'workbench.editors.request.spec.applyAll': 'Apply all',

  // ── Where a request’s definition comes from — the gRPC Service definition and GraphQL Schema tabs ──
  'workbench.editors.request.definition.or': 'or',
  'workbench.editors.request.definition.refresh': 'Refresh',
  'workbench.editors.request.definition.specMissing': 'The linked spec no longer exists in this workspace.',
  'workbench.editors.request.definition.unreadable': 'The spec’s text doesn’t read.',
  'workbench.editors.request.definition.noAnswer': 'The host did not answer.',

  'workbench.editors.request.definition.openSpec': 'Open specification',
  'workbench.editors.request.definition.noSpecsFound': 'Couldn’t find any specs',
  'workbench.editors.request.definition.faultDetails': 'Details:',
  'workbench.editors.request.definition.retry': 'Try again',
  'workbench.editors.request.definition.tried': 'Tried again at {time}',
  'workbench.editors.request.definition.triedNoChange': 'Tried again at {time} · no change',
  'workbench.editors.request.definition.readAt': 'Read at {time}',
  'workbench.editors.request.definition.fromSpec': 'FROM THE SPEC',
  'workbench.editors.request.definition.importFile': 'Import an {format} file…',
  'workbench.editors.request.definition.createSpec': 'Create an {format} spec',
  'workbench.editors.request.definition.importReadFailed': 'Failed to read the file: {message}',
  'workbench.editors.request.definition.importFailed': 'Failed to import the file as a spec',
  'workbench.editors.request.definition.importNotFormat': 'That file is not an {format} document.',
  // ── URL bar + method picker (method names stay raw parity vocab) ───
  'workbench.editors.request.url.placeholder': 'Enter URL or paste text',
  'workbench.editors.request.url.socketCta': 'Socket-style URL — sends dial {path} via the Unix-socket setting.',
  'workbench.editors.request.url.socketCtaApply': 'Apply',
  'workbench.editors.request.method.customGroup': 'Custom',
  'workbench.editors.request.method.usePrefix': 'Use',
  'workbench.editors.request.method.forbiddenSuffix': "can't be sent from a browser.",
  'workbench.editors.request.method.invalidHint': 'Methods use letters, digits, and hyphens (max 32).',
  'workbench.editors.request.method.removeCustomAria': 'Remove custom method {method}',

  // ── Params / Headers tabs ──────────────────────────────────────────
  'workbench.editors.request.params.queryHeading': 'Query Params',
  'workbench.editors.request.params.pathHeading': 'Path Parameters',
  'workbench.editors.request.params.pathEmpty':
    'Add a /:name segment to the URL path, before any ?query, to create a path parameter.',
  'workbench.editors.request.params.pathMissing': 'No value for {keys} — sent as written.',
  'workbench.editors.request.params.pathNameHeader': 'Name',
  'workbench.editors.request.params.queryInfoSummary':
    'Key=value pairs after the ? — ?page=2. Each enabled row is appended to the URL on send; the URL bar and this table edit the same list.',
  'workbench.editors.request.params.queryInfoDescription':
    'Type ?key=value in the URL bar and the row appears here; clear a row and the pair leaves the URL. Values are template fields — a {{reference}} resolves before the send.',
  'workbench.editors.request.params.pathInfoSummary':
    'A :name segment of the path is a placeholder — /users/:id. On send the row’s value replaces the whole segment, percent-encoded as one segment.',
  'workbench.editors.request.params.pathInfoDescription':
    'The URL owns the names: type :name to add a row, remove the segment to drop it. Values are template fields. A row without a value goes on the wire as written and is named under Sent as written.',
  'workbench.editors.request.goToAuthorization': 'Go to authorization',
  'workbench.editors.request.goToBody': 'Go to body',
  'workbench.editors.request.headers.keyPlaceholder': 'Header',
  'workbench.editors.request.headers.hideAuto': 'Hide auto-generated headers',
  'workbench.editors.request.headers.hiddenCount': '{count} hidden',
  'workbench.editors.request.headers.autoInfo':
    'These headers will be automatically added and sent with the request. Click the info icon on a row for per-header detail.',
  'workbench.editors.request.headers.duplicateAuthOverride':
    'This is a duplicate header and will be overridden by the {header} header generated by the authorization settings.',
  'workbench.editors.request.headers.calculated': '<calculated when request is sent>',
  'workbench.editors.request.headers.browserUserAgent': '<browser user agent>',
  'workbench.editors.request.headers.hint.cacheControl':
    '"Cache-Control: no-cache" goes out with every browser-host send so the server never answers from a stale cache when you repeat a request. Add your own Cache-Control row to send a different value.',
  'workbench.editors.request.headers.hint.contentType':
    'The runtime computes Content-Type from the body encoding (form-data → multipart/form-data with a boundary; x-www-form-urlencoded → application/x-www-form-urlencoded; raw JSON → application/json; etc.). Set your own header to override.',
  'workbench.editors.request.headers.hint.contentLength':
    'Content-Length is computed from the serialized body byte size before the request is sent. The browser refuses to honour a user-set Content-Length that does not match the actual body length.',
  'workbench.editors.request.headers.hint.host':
    'The browser derives Host from the target URL and refuses to let userland code override it.',
  'workbench.editors.request.headers.hint.userAgent':
    'The User-Agent identifies the client. Requests go out with the browser’s own User-Agent; add your own User-Agent row below to override it.',
  'workbench.editors.request.headers.hint.accept':
    'Accept tells the server which media types the client can parse. `*/*` lets the server pick; override with a narrower set (e.g. `application/json`) to constrain responses.',
  'workbench.editors.request.headers.hint.acceptEncoding':
    'Compression algorithms the browser supports. Set by the browser and negotiated per-connection; not overridable from userland.',
  'workbench.editors.request.headers.hint.connection':
    'HTTP/1.1 connection reuse. The browser manages the connection pool and does not let userland code override this header.',
  'workbench.editors.request.headers.hint.node.host':
    'Derived from the target URL when the request is sent. A Host row of your own replaces it on the wire.',
  'workbench.editors.request.headers.hint.node.connection':
    'The node runtime keeps connections alive and pools them per origin. A Connection row of your own replaces it.',
  'workbench.editors.request.headers.hint.node.acceptLanguage':
    'The node runtime’s fetch client sends a wildcard. A row of your own replaces it.',
  'workbench.editors.request.headers.hint.node.secFetchMode':
    'Stamped by the node runtime’s fetch client on every send. A row of your own replaces it.',
  'workbench.editors.request.headers.hint.node.userAgent':
    'The node runtime identifies this app on every send. Add your own User-Agent row to send a different one.',
  'workbench.editors.request.headers.hint.node.acceptEncoding':
    'Compression the node runtime accepts and decodes for you. A row of your own replaces it — the response body then arrives as sent.',

  // ── Auth preview rows (Headers/Params generated rows) ──────────────
  'workbench.editors.request.authPreview.basicValue': 'Basic <credentials>',
  'workbench.editors.request.authPreview.bearerValue': 'Bearer <token>',
  'workbench.editors.request.authPreview.apiKeyValue': '<value>',
  'workbench.editors.request.authPreview.accessTokenValue': '<access token>',
  'workbench.editors.request.authPreview.bearerAccessTokenValue': 'Bearer <access token>',
  'workbench.editors.request.authPreview.basicHint':
    'Generated from the Authorization tab (Basic Auth). Username and password are base64-encoded into this header when the request is sent.',
  'workbench.editors.request.authPreview.bearerHint':
    'Generated from the Authorization tab (Bearer Token). The token is added to this header when the request is sent.',
  'workbench.editors.request.authPreview.apiKeyHeaderHint':
    'Generated from the Authorization tab (API Key). The value is added to this header when the request is sent.',
  'workbench.editors.request.authPreview.apiKeyQueryHint':
    'Generated from the Authorization tab (API Key). The value is added to this query param when the request is sent.',
  'workbench.editors.request.authPreview.oauth2HeaderHint':
    'Generated from the Authorization tab (OAuth 2.0). The access token is added to this header when the request is sent.',
  'workbench.editors.request.authPreview.oauth2QueryHint':
    'Generated from the Authorization tab (OAuth 2.0). The access token is appended to the request URL when the request is sent.',
  'workbench.editors.request.authPreview.awsSigV4Value': 'AWS4-HMAC-SHA256 <signature>',
  'workbench.editors.request.authPreview.awsSigV4DateValue': '<request timestamp>',
  'workbench.editors.request.authPreview.awsSigV4Hint':
    'Generated from the Authorization tab (AWS Signature v4). The request is signed with your credentials when it is sent.',
  'workbench.editors.request.authPreview.awsSigV4DateHint':
    'Generated from the Authorization tab (AWS Signature v4). The signing timestamp is added to this header when the request is sent.',
  'workbench.editors.request.authPreview.awsSigV4QueryValue': '<signed parameters>',
  'workbench.editors.request.authPreview.awsSigV4QueryHint':
    'Generated from the Authorization tab (AWS Signature v4). The X-Amz-* parameters are added to the URL query when the request is sent.',
  'workbench.editors.request.authPreview.edgeGridValue': 'EG1-HMAC-SHA256 <signed parameters>',
  'workbench.editors.request.authPreview.edgeGridHint':
    'Generated from the Authorization tab (Akamai EdgeGrid). The request is signed with your credentials when it is sent.',
  'workbench.editors.request.authPreview.asapValue': 'Bearer <signed JWT>',
  'workbench.editors.request.authPreview.asapHint':
    'Generated from the Authorization tab (ASAP). A fresh token is signed with your private key and added to this header when the request is sent.',
  'workbench.editors.request.authPreview.httpSignatureInputValue': 'sig1=(<covered components>);created=…',
  'workbench.editors.request.authPreview.httpSignatureValue': 'sig1=:<signature>:',
  'workbench.editors.request.authPreview.httpSignatureHint':
    'Generated from the Authorization tab (HTTP Message Signature). The request is signed with your key when it is sent.',
  'workbench.editors.request.authPreview.httpSignatureDigestValue': 'sha-256=:<digest of the body>:',
  'workbench.editors.request.authPreview.httpSignatureDigestHint':
    'Generated from the Authorization tab (HTTP Message Signature). The body digest is computed when the request is sent.',
  'workbench.editors.request.authPreview.digestValue': 'Digest <challenge response>',
  'workbench.editors.request.authPreview.digestHint':
    'Generated from the Authorization tab (Digest Auth). The value is computed from the server’s challenge when the request is sent, then the request is resent with it.',
  'workbench.editors.request.authPreview.oauth1Value': 'OAuth <signed parameters>',
  'workbench.editors.request.authPreview.oauth1Hint':
    'Generated from the Authorization tab (OAuth 1.0). The request is signed with your credentials when it is sent.',
  'workbench.editors.request.authPreview.oauth1QueryValue': '<signed parameters>',
  'workbench.editors.request.authPreview.oauth1QueryHint':
    'Generated from the Authorization tab (OAuth 1.0). The oauth_* parameters are added to the URL query when the request is sent.',
  'workbench.editors.request.authPreview.hawkValue': 'Hawk <signed parameters>',
  'workbench.editors.request.authPreview.hawkHint':
    'Generated from the Authorization tab (Hawk Authentication). The request is signed with your credentials when it is sent.',
  'workbench.editors.request.authPreview.jwtValue': '<signed JWT>',
  'workbench.editors.request.authPreview.jwtHint':
    'Generated from the Authorization tab (JWT Bearer). The token is signed and added to this header when the request is sent.',
  'workbench.editors.request.authPreview.jwtQueryHint':
    'Generated from the Authorization tab (JWT Bearer). The token is signed and added to this query param when the request is sent.',
  'workbench.editors.request.authPreview.inheritedFrom': 'Inherited from {source} \u2014 edit it in the parent.',

  // ── Authorization tab ──────────────────────────────────────────────
  'workbench.editors.request.auth.typeLabel': 'Auth Type',
  'workbench.editors.request.auth.group.credentials': 'Credentials',
  'workbench.editors.request.auth.group.token': 'Token',
  'workbench.editors.request.auth.group.signing': 'Signing',
  'workbench.editors.request.auth.group.consumer': 'Consumer',
  'workbench.editors.request.auth.group.attributes': 'Attributes',
  'workbench.editors.request.auth.group.delivery': 'Delivery',
  'workbench.editors.request.auth.group.challenge': 'Challenge',
  'workbench.editors.request.auth.group.grant': 'Grant',
  'workbench.editors.request.auth.group.advanced': 'Advanced',
  'workbench.editors.request.auth.group.coverage': 'Coverage',
  'workbench.editors.request.auth.group.parameters': 'Parameters',
  'workbench.editors.request.auth.typeInfo.none':
    'Nothing is added \u2014 the request goes out exactly as its Headers and Params tabs show.',
  'workbench.editors.request.auth.typeInfo.basic':
    'The username and password are joined with a colon, base64-encoded, and sent as an Authorization: Basic header on every send \u2014 encoded, not encrypted, so only over HTTPS.',
  'workbench.editors.request.auth.typeInfo.bearer':
    'The token is sent verbatim after the Bearer scheme in the Authorization header on every send.',
  'workbench.editors.request.auth.typeInfo.apiKey':
    'The key names a header or a query parameter and the value rides in it \u2014 the plain-credential scheme most public APIs use.',
  'workbench.editors.request.auth.typeInfo.digest':
    'The first send draws the server\u2019s 401 challenge (realm, nonce, qop); the credentials are hashed with it into response= and the request is retried \u2014 the password itself never rides.',
  'workbench.editors.request.auth.typeInfo.oauth1':
    'The consumer and token credentials sign a base string of the method, URL, and parameters; the signed oauth_* parameters ride in the Authorization header or the URL, with the nonce, timestamp, and version minted per send.',
  'workbench.editors.request.auth.typeInfo.hawk':
    'A MAC over the method, URL, timestamp, nonce, and the optional attributes rides in an Authorization: Hawk header; the timestamp and nonce are minted per send.',
  'workbench.editors.request.auth.typeInfo.jwt':
    'A fresh JWT is minted and signed per send from the key material here \u2014 the header, payload, and signature below \u2014 and delivered as a bearer token or a query parameter.',
  'workbench.editors.request.auth.groupInfo.basic.credentials':
    'The pair that becomes the base64 credential \u2014 both are sent, encoded but not encrypted.',
  'workbench.editors.request.auth.groupInfo.bearer.token':
    'The token as the server issued it; the Bearer scheme is prepended on the wire.',
  'workbench.editors.request.auth.groupInfo.apiKey.credentials':
    'The name and the secret \u2014 the name is the header or parameter, the value is what rides in it.',
  'workbench.editors.request.auth.groupInfo.apiKey.delivery':
    'Where the key lands: a request header, or a query parameter appended to the URL.',
  'workbench.editors.request.auth.groupInfo.digest.credentials':
    'The pair the challenge response is computed from \u2014 the username rides, the password only as part of the response hash.',
  'workbench.editors.request.auth.groupInfo.digest.challenge':
    'How the 401 leg is handled on desktop and CLI sends \u2014 answered and retried automatically unless disabled.',
  'workbench.editors.request.auth.groupInfo.oauth1.signing':
    'The method that signs the base string \u2014 HMAC with the secrets, RSA with the private key, or PLAINTEXT \u2014 and whether the body is hashed into it.',
  'workbench.editors.request.auth.groupInfo.oauth1.consumer':
    'The application\u2019s credentials \u2014 the key rides as oauth_consumer_key, the secret (or private key) only through oauth_signature.',
  'workbench.editors.request.auth.groupInfo.oauth1.token':
    'The user\u2019s access token pair from the three-legged flow \u2014 leave both empty for one-legged calls.',
  'workbench.editors.request.auth.groupInfo.oauth1.delivery':
    'Where the oauth_* parameters land \u2014 the Authorization header (with an optional realm) or the URL\u2019s query string.',
  'workbench.editors.request.auth.groupInfo.hawk.credentials':
    'The id rides in the header; the key only through the MAC it computes.',
  'workbench.editors.request.auth.groupInfo.hawk.signing':
    'The MAC\u2019s digest, and whether the request body is hashed into it as hash=.',
  'workbench.editors.request.auth.groupInfo.hawk.attributes':
    'The scheme\u2019s optional attributes \u2014 application data (ext), the application id (app) and the delegating one (dlg) \u2014 signed when present.',
  'workbench.editors.request.auth.groupInfo.jwt.signing':
    'The algorithm named in the JWT header and the key material that signs it \u2014 a shared secret for HS, a private key for RS / PS / ES.',
  'workbench.editors.request.auth.groupInfo.jwt.token':
    'What the JWT carries \u2014 the payload claims, extra protected headers, and the optional lifetime stamped as iat / exp.',
  'workbench.editors.request.auth.groupInfo.jwt.delivery':
    'Where the signed JWT lands \u2014 the Authorization header behind its prefix, or a token query parameter.',
  'workbench.editors.request.auth.rowInfo.basicUsername': 'Rides before the colon in the base64 credential.',
  'workbench.editors.request.auth.rowInfo.basicPassword':
    'Rides after the colon \u2014 encoded, never encrypted, so only over HTTPS.',
  'workbench.editors.request.auth.rowInfo.bearerToken':
    'Sent verbatim after Bearer; a pasted \u201cBearer \u2026\u201d sheds its prefix here.',
  'workbench.editors.request.auth.rowInfo.apiKeyKey': 'The header name or the query parameter name the value rides in.',
  'workbench.editors.request.auth.rowInfo.apiKeyValue':
    'The secret sent as the header\u2019s value or the parameter\u2019s value.',
  'workbench.editors.request.auth.rowInfo.apiKeyAddTo':
    'Header puts the key on the request; Query Params appends it to the URL, where it lands in logs.',
  'workbench.editors.request.auth.rowInfo.digestUsername': 'Rides as username= in the answer to the challenge.',
  'workbench.editors.request.auth.rowInfo.digestPassword':
    'Never rides \u2014 it is hashed with the realm, nonce, and method into response=.',
  'workbench.editors.request.auth.rowInfo.digestDisableRetry':
    'Stops the automatic second leg: the 401 is returned as the response instead of being answered.',
  'workbench.editors.request.auth.rowInfo.oauth1SignatureMethod':
    'Names the signing algorithm in oauth_signature_method and picks the credential set below.',
  'workbench.editors.request.auth.rowInfo.oauth1BodyHash':
    'Digests a non-form body with the method\u2019s hash into oauth_body_hash, signed with the rest.',
  'workbench.editors.request.auth.rowInfo.oauth1ConsumerKey':
    'Identifies the application \u2014 rides as oauth_consumer_key.',
  'workbench.editors.request.auth.rowInfo.oauth1ConsumerSecret':
    'Signs the request together with the token secret; it never rides, only oauth_signature does.',
  'workbench.editors.request.auth.rowInfo.oauth1PrivateKey':
    'The PEM key that signs the base string for the RSA methods \u2014 only the signature rides.',
  'workbench.editors.request.auth.rowInfo.oauth1Token':
    'The user\u2019s access token, sent as oauth_token; empty for one-legged calls.',
  'workbench.editors.request.auth.rowInfo.oauth1TokenSecret':
    'The second half of the signing key; it never rides, only oauth_signature does.',
  'workbench.editors.request.auth.rowInfo.oauth1AddTo':
    'Header carries the oauth_* parameters in the Authorization header; Query Params appends them to the URL.',
  'workbench.editors.request.auth.rowInfo.oauth1Realm':
    'Echoed as realm= at the start of the header, naming the protection space.',
  'workbench.editors.request.auth.rowInfo.hawkAuthId': 'Identifies the credential \u2014 rides as id= in the header.',
  'workbench.editors.request.auth.rowInfo.hawkAuthKey': 'The shared secret that computes mac=; it never rides.',
  'workbench.editors.request.auth.rowInfo.hawkAlgorithm': 'The HMAC digest the MAC and the payload hash use.',
  'workbench.editors.request.auth.rowInfo.hawkPayloadHash':
    'Hashes the body and its content type into hash=, binding the payload to the signature.',
  'workbench.editors.request.auth.rowInfo.hawkExt': 'Application-specific data \u2014 rides as ext= and is signed.',
  'workbench.editors.request.auth.rowInfo.hawkApp': 'The application id \u2014 rides as app= and is signed.',
  'workbench.editors.request.auth.rowInfo.hawkDlg':
    'The delegating application id \u2014 rides as dlg= after app= and is signed.',
  'workbench.editors.request.auth.rowInfo.jwtAlgorithm':
    'Written as alg in the protected header and picks the key field below.',
  'workbench.editors.request.auth.rowInfo.jwtSecret':
    'The shared HMAC secret that produces the signature; it never rides.',
  'workbench.editors.request.auth.rowInfo.jwtSecretBase64':
    'Decodes the secret from base64 before signing, for secrets issued in that form.',
  'workbench.editors.request.auth.rowInfo.jwtPrivateKey':
    'The PEM private key that produces the signature for RS / PS / ES; only the signature rides.',
  'workbench.editors.request.auth.rowInfo.jwtPayload':
    'The claims as JSON \u2014 templates resolve per send; an iat or exp set here wins over the lifetime.',
  'workbench.editors.request.auth.rowInfo.jwtHeaders':
    'Extra protected headers as JSON (kid is the usual one); alg and typ are added automatically.',
  'workbench.editors.request.auth.rowInfo.jwtExpiresIn':
    'Stamps iat and exp into the payload at sign time so every send carries a fresh lifetime.',
  'workbench.editors.request.auth.rowInfo.jwtAddTo':
    'Header sends the JWT in the Authorization header; Query Params appends it as token= on the URL.',
  'workbench.editors.request.auth.rowInfo.jwtHeaderPrefix':
    'The scheme before the JWT in the Authorization header \u2014 Bearer by default; empty sends the bare token.',
  'workbench.editors.request.auth.typeInfo.awsSigV4':
    'The secret key signs the method, path, query, headers, and payload hash; the signature rides in an Authorization: AWS4-HMAC-SHA256 header with X-Amz-Date, or as X-Amz-* query parameters \u2014 nothing secret rides.',
  'workbench.editors.request.auth.groupInfo.awsSigV4.credentials':
    'The access key rides in Credential=, the secret key only through the signature it computes; the session token rides as X-Amz-Security-Token for temporary credentials.',
  'workbench.editors.request.auth.groupInfo.awsSigV4.signing':
    'The credential scope the signing key derives through \u2014 service and region; leave either blank and it derives from an AWS hostname (the region falls back to us-east-1).',
  'workbench.editors.request.auth.groupInfo.awsSigV4.delivery':
    'Where the signature lands \u2014 the Authorization header with X-Amz-Date, or X-Amz-* query parameters for endpoints that cannot take a header.',
  'workbench.editors.request.auth.rowInfo.awsAccessKey':
    'Identifies the key pair \u2014 rides in Credential= before the scope.',
  'workbench.editors.request.auth.rowInfo.awsSecretKey':
    'The key material the signing key derives from; it never rides.',
  'workbench.editors.request.auth.rowInfo.awsSessionToken':
    'The STS session token \u2014 rides as X-Amz-Security-Token, signed, for temporary credentials only.',
  'workbench.editors.request.auth.rowInfo.awsService':
    'The service in the credential scope (s3, execute-api, \u2026); blank derives it from an AWS hostname. s3 additionally signs the payload hash as a header.',
  'workbench.editors.request.auth.rowInfo.awsRegion':
    'The region in the credential scope; blank derives it from an AWS hostname, else us-east-1.',
  'workbench.editors.request.auth.rowInfo.awsAddTo':
    'A header (the default), or the URL query \u2014 the presigned shape for endpoints that cannot take a header.',
  'workbench.editors.request.auth.typeInfo.edgeGrid':
    'The client secret signs the method, scheme, host, path, the listed headers and a POST body hash; the tokens, a per-send timestamp and nonce, and the signature ride in an Authorization: EG1-HMAC-SHA256 header \u2014 the secret never rides.',
  'workbench.editors.request.auth.groupInfo.edgeGrid.credentials':
    'The two tokens ride in the header as client_token= and access_token=; the client secret only through the signature it derives.',
  'workbench.editors.request.auth.groupInfo.edgeGrid.signing':
    'What the signature covers beyond the request line \u2014 the headers an API names, in that order, and the POST body hash bounded by the byte window (the scheme\u2019s 128 KiB unless the API says otherwise).',
  'workbench.editors.request.auth.rowInfo.edgeGridClientToken':
    'Identifies the API client \u2014 rides as client_token=.',
  'workbench.editors.request.auth.rowInfo.edgeGridAccessToken':
    'Identifies the credential \u2014 rides as access_token=.',
  'workbench.editors.request.auth.rowInfo.edgeGridClientSecret':
    'The key material the per-send signing key derives from; it never rides.',
  'workbench.editors.request.auth.rowInfo.edgeGridHeadersToSign':
    'Header names folded into the signature, comma-separated, in signing order; a listed header the request lacks is skipped and unlisted headers never sign.',
  'workbench.editors.request.auth.rowInfo.edgeGridMaxBodySize':
    'The byte window of a POST body the content hash covers; blank = the scheme\u2019s 131072.',
  'workbench.editors.request.auth.typeInfo.asap':
    'A fresh JWT is minted per send \u2014 the issuer, audience and subject as claims, iat / exp from the clock, a unique jti nonce \u2014 signed with the private key under the kid header and delivered as a bearer token; the key never rides.',
  'workbench.editors.request.auth.groupInfo.asap.signing':
    'The asymmetric family named in the JWT header, the key id the receiver looks the public key up by, and the private key that signs.',
  'workbench.editors.request.auth.groupInfo.asap.token':
    'What the token claims \u2014 who issued it, for whom, on whose behalf, any extra claims, and how long it lives (the scheme\u2019s one-hour ceiling by default).',
  'workbench.editors.request.auth.rowInfo.asapAlgorithm':
    'Names the signing family in the header; HS is not allowed by the scheme.',
  'workbench.editors.request.auth.rowInfo.asapKeyId':
    'Rides as kid \u2014 issuer/key-name by the scheme\u2019s layout; the receiver fetches the public key by it.',
  'workbench.editors.request.auth.rowInfo.asapPrivateKey':
    'The PEM (or Atlassian\u2019s data:application/pkcs8 form) that signs; it never rides.',
  'workbench.editors.request.auth.rowInfo.asapIssuer': 'The registered service identifier \u2014 rides as iss.',
  'workbench.editors.request.auth.rowInfo.asapAudience':
    'Who the token is for \u2014 rides as aud; an array via Additional Claims.',
  'workbench.editors.request.auth.rowInfo.asapSubject': 'On whose behalf \u2014 rides as sub; blank sends the issuer.',
  'workbench.editors.request.auth.rowInfo.asapClaims':
    'Extra claims merged last \u2014 they win over every composed claim, jti / iat / exp included.',
  'workbench.editors.request.auth.rowInfo.asapExpiresIn':
    'The lifetime stamped as exp \u2212 iat; blank = 3600, the scheme\u2019s ceiling.',
  'workbench.editors.request.auth.typeInfo.httpSignature':
    'The request is signed at send time (RFC 9421): a signature base is built from the covered components — the method, the target, the named headers, a Content-Digest of the body — plus the signature parameters, signed with the key, and delivered as Signature-Input and Signature; the key never rides.',
  'workbench.editors.request.auth.groupInfo.httpSignature.signing':
    'The registered algorithm, the key id the verifier looks the key up by, and the key that signs — a PEM private key, or the shared secret under hmac-sha256.',
  'workbench.editors.request.auth.groupInfo.httpSignature.coverage':
    'What the signature covers: the components in signing order — derived ones such as @method and @target-uri, header fields by name — and whether a Content-Digest of the body is minted to cover.',
  'workbench.editors.request.auth.groupInfo.httpSignature.parameters':
    'The @signature-params metadata: the label both headers carry, the created / expires instants, a per-send nonce, the alg parameter, an application tag.',
  'workbench.editors.request.auth.rowInfo.httpSigAlgorithm':
    'One of the six registered algorithms; the verifier must hold the matching key. rsa-pss-sha512 leads the RFC’s own examples.',
  'workbench.editors.request.auth.rowInfo.httpSigKeyId':
    'Rides as keyid — the verifier fetches the public key (or the secret) by it. Blank omits the parameter.',
  'workbench.editors.request.auth.rowInfo.httpSigPrivateKey':
    'The PEM that signs — PKCS#8, PKCS#1 or SEC1; it never rides.',
  'workbench.editors.request.auth.rowInfo.httpSigSecret':
    'The secret shared with the verifier — keys the HMAC; it never rides.',
  'workbench.editors.request.auth.rowInfo.httpSigSecretBase64':
    'The secret is base64 text — decode it to the raw key bytes before signing.',
  'workbench.editors.request.auth.rowInfo.httpSigComponents':
    'Space-separated, in signing order: @method, @target-uri, @authority, @scheme, @request-target, @path, @query, and header names. A covered header the request does not carry fails the send.',
  'workbench.editors.request.auth.rowInfo.httpSigContentDigest':
    'Mint Content-Digest over the body bytes (RFC 9530) so content-digest can be covered; a bodyless send digests the empty content. Multipart bodies cannot be digested.',
  'workbench.editors.request.auth.rowInfo.httpSigLabel':
    'The dictionary key under which Signature-Input and Signature carry this signature; blank = sig1.',
  'workbench.editors.request.auth.rowInfo.httpSigCreated':
    'Write created = the signing instant; verifiers reject stale signatures by it. Off drops the parameter (and expires with it).',
  'workbench.editors.request.auth.rowInfo.httpSigExpiresIn':
    'Write expires = created + this many seconds; blank writes no expiry.',
  'workbench.editors.request.auth.rowInfo.httpSigNonce':
    'Write a fresh random nonce per send — the replay guard for verifiers that track them.',
  'workbench.editors.request.auth.rowInfo.httpSigIncludeAlg':
    'Write alg naming the algorithm; off leaves it to the key the verifier resolves (the RFC’s default).',
  'workbench.editors.request.auth.rowInfo.httpSigTag':
    'An application-specific tag parameter so the verifier can tell signatures apart; blank omits it.',
  'workbench.editors.request.auth.typeInfo.oauth2':
    'The client obtains an access token from the provider \u2014 a browser authorization then a token exchange, or a direct exchange for machine and password grants \u2014 and every send carries it as a bearer token, refreshed on expiry when a refresh token was issued.',
  'workbench.editors.request.auth.groupInfo.oauth2.token':
    'The token this config holds right now \u2014 what the send carries after Bearer, and whether it refreshes itself.',
  'workbench.editors.request.auth.groupInfo.oauth2.grant':
    'How a new token is obtained \u2014 the grant, the provider\u2019s endpoints, the client\u2019s identity, and what is asked for.',
  'workbench.editors.request.auth.groupInfo.oauth2.advanced':
    'The refresh leg and the extra parameters each of the three provider requests carries.',
  'workbench.editors.request.auth.groupInfo.oauth2.signing':
    'The JWT this config mints — as the client assertion on every token request, or as the JWT bearer grant itself.',
  'workbench.editors.request.auth.rowInfo.oauth2Token':
    'The access token the last flow stored \u2014 sent after Bearer on every send; empty until a flow runs.',
  'workbench.editors.request.auth.rowInfo.oauth2TokenBinding':
    "DPoP (RFC 9449) binds the token to a key pair generated at the exchange: every token request and every send carries a proof signed for that request's method and URL, the provider issues the token as DPoP and it is sent under that scheme — the header prefix and the URL mode step aside. The key stays beside the stored token, never in the config.",
  'workbench.editors.request.auth.rowInfo.oauth2DpopAlgorithm':
    'The signature family of the proof — the key pair is generated to match. ES256 is what every DPoP deployment accepts.',
  'workbench.editors.request.auth.rowInfo.oauth2HeaderPrefix':
    'The scheme before the token in the Authorization header — empty sends the token_type the provider issued (Bearer by default); set, it wins on the wire.',
  'workbench.editors.request.auth.rowInfo.oauth2AutoRefresh':
    'An expired access token is renewed before the send — with the refresh token when the provider issued one, or by re-running a grant that needs no browser.',
  'workbench.editors.request.auth.rowInfo.oauth2Status':
    'How long the stored token stays valid; Refresh exchanges it now, Disconnect forgets it.',
  'workbench.editors.request.auth.rowInfo.oauth2TokenName':
    'A label for this token in the app \u2014 nothing on the wire.',
  'workbench.editors.request.auth.rowInfo.oauth2GrantType':
    'The grant_type of the token exchange and which legs run before it — a browser authorization for the code grants, none for client, password or JWT bearer credentials.',
  'workbench.editors.request.auth.rowInfo.oauth2CallbackUrl':
    'The redirect_uri the provider sends the browser back to with the code \u2014 register it with the provider.',
  'workbench.editors.request.auth.rowInfo.oauth2AuthUrl':
    'The provider\u2019s authorization endpoint the browser is sent to first.',
  'workbench.editors.request.auth.rowInfo.oauth2DeviceAuthUrl':
    'The provider’s device authorization endpoint (RFC 8628) — answers the user code and the verification URL you approve on any device while this host polls the token endpoint.',
  'workbench.editors.request.auth.rowInfo.oauth2Issuer':
    'The provider’s issuer identifier, or its /.well-known/ metadata URL. Discover reads the metadata document (RFC 8414 / OpenID Connect Discovery), fills the endpoint rows below and lists what the document says about your picks — nothing else changes, and the rows stay yours afterwards.',
  'workbench.editors.request.auth.rowInfo.oauth2AccessTokenUrl':
    'The provider\u2019s token endpoint the code (or the credentials) is exchanged at.',
  'workbench.editors.request.auth.rowInfo.oauth2Username':
    'The resource owner\u2019s username, sent in the token request body \u2014 the password grant only.',
  'workbench.editors.request.auth.rowInfo.oauth2Password':
    'The resource owner\u2019s password, sent in the token request body \u2014 the password grant only.',
  'workbench.editors.request.auth.rowInfo.oauth2ClientId':
    'Identifies the application \u2014 on the authorization URL and in the token request.',
  'workbench.editors.request.auth.rowInfo.oauth2ClientSecret':
    'Authenticates the application at the token endpoint \u2014 in the body, or as a Basic header per Client Authentication.',
  'workbench.editors.request.auth.rowInfo.oauth2CodeChallengeMethod':
    'PKCE: the code_challenge on the authorization URL is the S256 digest of a verifier minted per flow.',
  'workbench.editors.request.auth.rowInfo.oauth2CodeVerifier':
    'Minted per flow and sent as code_verifier in the token exchange to prove the same client started it.',
  'workbench.editors.request.auth.rowInfo.oauth2Scope':
    'The scopes requested \u2014 sent space-separated as scope on the authorization URL or in the token request.',
  'workbench.editors.request.auth.rowInfo.oauth2State':
    'Minted per flow and echoed back by the provider so the callback is matched to this authorization.',
  'workbench.editors.request.auth.rowInfo.oauth2ClientAuthentication':
    'How the client proves itself in the token request — the credentials in the form body or an Authorization: Basic header, or a signed client_assertion in place of the secret.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionIssuer':
    'The iss claim of the grant assertion — the service account or consumer key the provider registered.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionSubject':
    'The optional sub claim — the user the token acts as (domain-wide delegation, impersonation); empty sends none.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionClaims':
    'Extra claims merged into the grant assertion, winning over the composed ones — vendor claims, or a scope of your own.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionAlgorithm':
    'The JWS family the assertion is signed with — an asymmetric one for the private key, HS256/384/512 for the client secret.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionKeyId':
    'The kid header naming the registered key, so the provider picks the right public half.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionPrivateKey':
    'The signing key — PEM, bare DER, or the data:application/pkcs8 form; never exported.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionAudience':
    'The aud claim — empty sends the Access Token URL; FAPI and Keycloak want the issuer identifier instead.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionLifetime':
    'exp minus iat, stamped at signing — 300 seconds by default; the provider may cap it (Google: one hour).',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionHeaders':
    'Extra protected-header JSON merged into the assertion — Azure\\u2019s x5t#S256 certificate thumbprint.',
  'workbench.editors.request.auth.rowInfo.oauth2RefreshTokenUrl':
    'The endpoint the refresh exchange posts to \u2014 empty means the Access Token URL.',
  'workbench.editors.request.auth.rowInfo.oauth2AuthRequest':
    'Extra parameters appended to the authorization URL (audience, prompt, \u2026).',
  'workbench.editors.request.auth.rowInfo.oauth2TokenRequest':
    'Extra parameters on the token request \u2014 each rides the form body, a header, or the URL per its Send In.',
  'workbench.editors.request.auth.rowInfo.oauth2RefreshRequest':
    'Extra parameters on the refresh request \u2014 each rides the form body, a header, or the URL per its Send In.',
  'workbench.editors.request.auth.rowInfo.oauth2SendAs':
    'Request Headers sends the token after Bearer in the Authorization header; Request URL appends it as access_token \u2014 deprecated, for legacy providers only.',
  'workbench.editors.request.auth.type.inherit': 'Inherit auth from parent',
  'workbench.editors.request.auth.type.none': 'No Auth',
  'workbench.editors.request.auth.type.basic': 'Basic Auth',
  'workbench.editors.request.auth.type.bearer': 'Bearer Token',
  'workbench.editors.request.auth.type.apiKey': 'API Key',
  'workbench.editors.request.auth.type.oauth2': 'OAuth 2.0',
  'workbench.editors.request.auth.type.awsSigV4': 'AWS Signature v4',
  'workbench.editors.request.auth.type.edgeGrid': 'Akamai EdgeGrid',
  'workbench.editors.request.auth.type.asap': 'ASAP (Atlassian)',
  'workbench.editors.request.auth.type.digest': 'Digest Auth',
  'workbench.editors.request.auth.type.oauth1': 'OAuth 1.0',
  'workbench.editors.request.auth.type.hawk': 'Hawk Authentication',
  'workbench.editors.request.auth.type.jwtBearer': 'JWT Bearer',
  'workbench.editors.request.auth.type.httpSignature': 'HTTP Message Signature',
  'workbench.editors.request.auth.oauth1ConsumerKey': 'Consumer Key',
  'workbench.editors.request.auth.oauth1ConsumerKeyPlaceholder': 'consumer key',
  'workbench.editors.request.auth.oauth1ConsumerSecret': 'Consumer Secret',
  'workbench.editors.request.auth.oauth1ConsumerSecretPlaceholder': 'consumer secret',
  'workbench.editors.request.auth.oauth1Token': 'Access Token',
  'workbench.editors.request.auth.oauth1TokenPlaceholder': 'optional — empty for one-legged calls',
  'workbench.editors.request.auth.oauth1TokenSecret': 'Token Secret',
  'workbench.editors.request.auth.oauth1TokenSecretPlaceholder': 'optional — empty for one-legged calls',
  'workbench.editors.request.auth.oauth1SignatureMethod': 'Signature Method',
  'workbench.editors.request.auth.oauth1PrivateKey': 'Private Key',
  'workbench.editors.request.auth.oauth1PrivateKeyPlaceholder': '{{vault.private_key}} or PEM',
  'workbench.editors.request.auth.oauth1IncludeBodyHash': 'Include body hash',
  'workbench.editors.request.auth.oauth1Realm': 'Realm',
  'workbench.editors.request.auth.oauth1RealmPlaceholder': 'optional',
  'workbench.editors.request.auth.hawkAuthId': 'Hawk Auth ID',
  'workbench.editors.request.auth.hawkAuthIdPlaceholder': 'hawk auth id',
  'workbench.editors.request.auth.hawkAuthKey': 'Hawk Auth Key',
  'workbench.editors.request.auth.hawkAuthKeyPlaceholder': 'hawk auth key',
  'workbench.editors.request.auth.hawkAlgorithm': 'Algorithm',
  'workbench.editors.request.auth.hawkExt': 'ext',
  'workbench.editors.request.auth.hawkExtPlaceholder': 'optional — app-specific data',
  'workbench.editors.request.auth.hawkApp': 'app',
  'workbench.editors.request.auth.hawkAppPlaceholder': 'optional — application ID',
  'workbench.editors.request.auth.hawkDlg': 'dlg',
  'workbench.editors.request.auth.hawkDlgPlaceholder': 'optional — delegated-by application ID',
  'workbench.editors.request.auth.hawkIncludePayloadHash': 'Include payload hash',
  'workbench.editors.request.auth.jwtAddTo': 'Add JWT token to',
  'workbench.editors.request.auth.jwtAlgorithm': 'Algorithm',
  'workbench.editors.request.auth.jwtSecret': 'Secret',
  'workbench.editors.request.auth.jwtSecretPlaceholder': 'secret',
  'workbench.editors.request.auth.jwtSecretBase64': 'Secret Base64 encoded',
  'workbench.editors.request.auth.jwtPrivateKey': 'Private Key',
  'workbench.editors.request.auth.jwtPrivateKeyPlaceholder': '{{vault.private_key}} or PEM',
  'workbench.editors.request.auth.jwtPayload': 'Payload',
  'workbench.editors.request.auth.jwtPayloadPlaceholder': '{}',
  'workbench.editors.request.auth.jwtHeaders': 'JWT headers',
  'workbench.editors.request.auth.jwtHeadersPlaceholder': '{}',
  'workbench.editors.request.auth.jwtHeadersNote': 'Headers specific to the algorithm are added automatically.',
  'workbench.editors.request.auth.jwtHeaderPrefix': 'Request header prefix',
  'workbench.editors.request.auth.jwtExpiresIn': 'Expires in (seconds)',
  'workbench.editors.request.auth.jwtExpiresInPlaceholder': 'optional',
  'workbench.editors.request.auth.jwtExpiresInNote':
    'When set, iat and exp are stamped into the payload at send time. Claims set in the payload win.',
  'workbench.editors.request.auth.digestBrowserNote':
    'Digest Auth answers the server’s challenge with a second request, which runs on the desktop app and CLI. Sends from this surface go out without it — the server replies 401.',
  'workbench.editors.request.auth.digestRetryNote':
    'By default, the 401 challenge is answered and the request is retried automatically. Do you want to disable this?',
  'workbench.editors.request.auth.digestDisableRetry': 'Yes, disable retrying the request',
  'workbench.editors.request.auth.authAutoGeneratedNote':
    'The authorization header will be automatically generated when you send the request.',
  'workbench.editors.request.auth.inheritNote':
    'The authorization header will be automatically generated when you send the request.',
  'workbench.editors.request.auth.noneNote': 'This request does not use any authorization.',
  'workbench.editors.request.auth.inheritDetail':
    "This request is using the authorization helper from its parent collection. Edit the collection's Authorization tab to change it.",
  'workbench.editors.request.auth.inheritedNone': 'No auth \u2014 nothing is set on the folder or the collection.',
  'workbench.editors.request.auth.sourceCollection': 'Collection \u2018{name}\u2019',
  'workbench.editors.request.auth.sourceFolder': 'Folder \u2018{name}\u2019',
  'workbench.editors.request.auth.groupInherited': 'Inherited',
  'workbench.editors.request.auth.refusalQualifier.inQuery': 'in query',
  'workbench.editors.request.auth.refusalQualifier.inHeader': 'in header',
  'workbench.editors.request.auth.refusalQualifier.dpopBound': 'bound to a DPoP key',
  'workbench.editors.request.auth.groupOwn': 'This request',
  'workbench.editors.request.auth.groupOwnFolder': 'This folder',
  'workbench.editors.request.auth.optionMissingEntry': 'Missing entry',
  'workbench.editors.request.auth.danglingPick':
    'The entry this request picked no longer exists \u2014 the nearest default applies instead.',
  'workbench.editors.request.auth.editInParent': 'Edit in parent',
  // The settings rows' inherited line — {source} is the level label
  // above (Collection ‘X’ / Folder ‘X’).
  'workbench.editors.request.settings.inheritedFrom': 'Inherited from {source}',
  'workbench.editors.request.settings.overridesSource': 'Overrides {source} ({value})',
  'workbench.editors.request.settings.settingChainTitle': 'Where this setting is set',
  'workbench.editors.request.settings.settingChainSummary':
    'Every level that sets this knob, outermost first — the innermost value is the one in effect.',
  'workbench.editors.request.settings.settingChainHeading': 'Levels',
  'workbench.editors.request.settings.thisRequest': 'This request',
  'workbench.editors.request.settings.thisFolder': 'This folder',
  'workbench.editors.request.auth.resetToInheritedAuth': 'Reset to inherited auth',
  'workbench.editors.request.auth.resizeRailAria': 'Resize auth-type rail',
  'workbench.editors.request.auth.username': 'Username',
  'workbench.editors.request.auth.password': 'Password',
  'workbench.editors.request.auth.token': 'Token',
  'workbench.editors.request.auth.key': 'Key',
  'workbench.editors.request.auth.keyPlaceholder': 'e.g. X-API-Key',
  'workbench.editors.request.auth.value': 'Value',
  'workbench.editors.request.auth.addTo': 'Add to',
  'workbench.editors.request.auth.addToHeader': 'Header',
  'workbench.editors.request.auth.addToQuery': 'Query Params',
  'workbench.editors.request.auth.usernamePlaceholder': 'username',
  'workbench.editors.request.auth.passwordPlaceholder': 'password',
  'workbench.editors.request.auth.tokenPlaceholder': 'bearer token',
  'workbench.editors.request.auth.valuePlaceholder': 'api key value',
  'workbench.editors.request.auth.awsAccessKey': 'Access Key',
  'workbench.editors.request.auth.awsSecretKey': 'Secret Key',
  'workbench.editors.request.auth.awsSessionToken': 'Session Token',
  'workbench.editors.request.auth.awsService': 'Service Name',
  'workbench.editors.request.auth.awsRegion': 'Region',
  'workbench.editors.request.auth.awsAccessKeyPlaceholder': 'e.g. AKIAIOSFODNN7EXAMPLE',
  'workbench.editors.request.auth.awsSecretKeyPlaceholder': 'secret access key',
  'workbench.editors.request.auth.awsSessionTokenPlaceholder': 'optional — temporary (STS) credentials only',
  'workbench.editors.request.auth.awsServicePlaceholder': 'auto from an AWS host \u2014 e.g. s3, execute-api',
  'workbench.editors.request.auth.awsRegionPlaceholder': 'auto from an AWS host, else us-east-1',
  'workbench.editors.request.auth.edgeGridClientToken': 'Client Token',
  'workbench.editors.request.auth.edgeGridAccessToken': 'Access Token',
  'workbench.editors.request.auth.edgeGridClientSecret': 'Client Secret',
  'workbench.editors.request.auth.edgeGridHeadersToSign': 'Headers to Sign',
  'workbench.editors.request.auth.edgeGridMaxBodySize': 'Max Body Size',
  'workbench.editors.request.auth.edgeGridClientTokenPlaceholder': 'e.g. akab-client-token-xxx',
  'workbench.editors.request.auth.edgeGridAccessTokenPlaceholder': 'e.g. akab-access-token-xxx',
  'workbench.editors.request.auth.edgeGridClientSecretPlaceholder': 'client secret',
  'workbench.editors.request.auth.edgeGridHeadersToSignPlaceholder':
    'optional \u2014 comma-separated, e.g. X-Test1, X-Test2',
  'workbench.editors.request.auth.edgeGridMaxBodySizePlaceholder': '131072',
  'workbench.editors.request.auth.asapAlgorithm': 'Algorithm',
  'workbench.editors.request.auth.asapKeyId': 'Key ID',
  'workbench.editors.request.auth.asapPrivateKey': 'Private Key',
  'workbench.editors.request.auth.asapIssuer': 'Issuer',
  'workbench.editors.request.auth.asapAudience': 'Audience',
  'workbench.editors.request.auth.asapSubject': 'Subject',
  'workbench.editors.request.auth.asapClaims': 'Additional Claims',
  'workbench.editors.request.auth.asapExpiresIn': 'Expiry (seconds)',
  'workbench.editors.request.auth.asapKeyIdPlaceholder': 'e.g. my-service/key-1',
  'workbench.editors.request.auth.asapPrivateKeyPlaceholder':
    '-----BEGIN PRIVATE KEY----- \u2026 or the data:application/pkcs8 form',
  'workbench.editors.request.auth.asapIssuerPlaceholder': 'e.g. my-service',
  'workbench.editors.request.auth.asapAudiencePlaceholder': 'e.g. api.openheaders.com',
  'workbench.editors.request.auth.asapSubjectPlaceholder': 'optional \u2014 blank sends the issuer',
  'workbench.editors.request.auth.asapClaimsPlaceholder': 'optional \u2014 JSON, e.g. {"scope":"read"}',
  'workbench.editors.request.auth.asapExpiresInPlaceholder': '3600',
  'workbench.editors.request.auth.httpSigAlgorithm': 'Algorithm',
  'workbench.editors.request.auth.httpSigKeyId': 'Key ID',
  'workbench.editors.request.auth.httpSigPrivateKey': 'Private Key',
  'workbench.editors.request.auth.httpSigSecret': 'Shared Secret',
  'workbench.editors.request.auth.httpSigSecretBase64': 'Secret is base64 encoded',
  'workbench.editors.request.auth.httpSigComponents': 'Covered Components',
  'workbench.editors.request.auth.httpSigContentDigest': 'Content Digest',
  'workbench.editors.request.auth.httpSigDigestNone': 'None',
  'workbench.editors.request.auth.httpSigLabel': 'Label',
  'workbench.editors.request.auth.httpSigCreated': 'Created timestamp',
  'workbench.editors.request.auth.httpSigExpiresIn': 'Expires after (seconds)',
  'workbench.editors.request.auth.httpSigNonce': 'Nonce',
  'workbench.editors.request.auth.httpSigIncludeAlg': 'Algorithm parameter (alg)',
  'workbench.editors.request.auth.httpSigTag': 'Tag',
  'workbench.editors.request.auth.httpSigKeyIdPlaceholder': 'e.g. my-service-key-1',
  'workbench.editors.request.auth.httpSigPrivateKeyPlaceholder': '-----BEGIN PRIVATE KEY----- (PEM)',
  'workbench.editors.request.auth.httpSigSecretPlaceholder': 'the secret the verifier shares',
  'workbench.editors.request.auth.httpSigLabelPlaceholder': 'sig1',
  'workbench.editors.request.auth.httpSigExpiresInPlaceholder': 'optional — e.g. 300',
  'workbench.editors.request.auth.httpSigTagPlaceholder': 'optional — an application tag',
  'workbench.editors.request.auth.sendAsLabel': 'Add authorization data to',
  'workbench.editors.request.auth.sendAsHeaders': 'Request Headers',
  'workbench.editors.request.auth.sendAsUrl': 'Request URL',
  'workbench.editors.request.auth.presetLabel': 'Provider preset',
  'workbench.editors.request.auth.presetInfo':
    'Picking a provider pre-fills its authorization/token endpoints, default scopes, and recommended flow. Pick Custom to configure everything manually.',
  'workbench.editors.request.auth.presetCustom': 'Custom (no preset)',

  // ── OAuth 2.0 editor (grant-type names stay raw spec vocabulary) ───
  'workbench.editors.request.oauth.queryWarningTitle': 'Sending the access token in the URL is deprecated',
  'workbench.editors.request.oauth.queryWarningBefore':
    'RFC 6750 §2.3 kept the URI query-parameter method available but warns against it: tokens leak into server logs, HTTP `Referer` headers, browser history, and intermediary caches. Prefer the default',
  'workbench.editors.request.oauth.queryWarningAfter': 'header unless the provider requires the query form.',
  'workbench.editors.request.oauth.tokenLabel': 'Token',
  'workbench.editors.request.oauth.noTokenPlaceholder': 'No token yet — use Get new access token below',
  'workbench.editors.request.oauth.headerPrefix': 'Header Prefix',
  'workbench.editors.request.oauth.tokenBinding': 'Token Binding',
  'workbench.editors.request.oauth.tokenBindingNone': 'None (bearer)',
  'workbench.editors.request.oauth.tokenBindingDpop': 'DPoP',
  'workbench.editors.request.oauth.dpopAlgorithm': 'Proof Algorithm',
  'workbench.editors.request.oauth.autoRefresh': 'Auto-refresh Token',
  'workbench.editors.request.oauth.autoRefreshDesc':
    'Your expired token will be auto-refreshed before sending a request.',
  'workbench.editors.request.oauth.status': 'Status',
  'workbench.editors.request.oauth.statusExpired':
    'Expired — next send will auto-refresh when a refresh_token is stored.',
  'workbench.editors.request.oauth.statusValid': 'Valid · {duration}',
  'workbench.editors.request.oauth.refreshNow': 'Refresh now',
  'workbench.editors.request.oauth.disconnect': 'Disconnect',
  'workbench.editors.request.oauth.tokenName': 'Token Name',
  'workbench.editors.request.oauth.tokenNameDesc':
    'Free-form label, surfaced in the credentials list when a workspace has several tokens against the same provider.',
  'workbench.editors.request.oauth.tokenNamePlaceholder': 'Enter a token name…',
  'workbench.editors.request.oauth.grantType': 'Grant type',
  'workbench.editors.request.oauth.callbackUrl': 'Callback URL',
  'workbench.editors.request.oauth.detecting': 'Detecting…',
  'workbench.editors.request.oauth.callbackTipBeforeExtUrl':
    'Register this URL at your OAuth provider. It looks different from the',
  'workbench.editors.request.oauth.callbackTipBeforeHost': 'URL in your address bar because Chrome exposes a dedicated',
  'workbench.editors.request.oauth.callbackTipBeforeApi': 'redirect host for',
  'workbench.editors.request.oauth.callbackTipAfterApi':
    '. The extension ID is the same; only the host + scheme differ.',
  'workbench.editors.request.oauth.authorizeUsingBrowser': 'Authorize using browser',
  'workbench.editors.request.oauth.noTokenNote':
    'No token yet — run a flow below to acquire one. For a token issued out-of-band, use Bearer Token auth instead.',
  'workbench.editors.request.oauth.authorizeBrowserInfoSummary':
    'Sign-in opens in your default browser — it holds your provider session, password manager, and passkeys, and identity providers block logins embedded inside apps (RFC 8252).',
  'workbench.editors.request.oauth.authorizeBrowserInfoDetail':
    'The provider sends the browser back to the Callback URL on the app’s backend port — changing the port in Settings changes the URL to register.',
  'workbench.editors.request.oauth.authUrl': 'Auth URL',
  'workbench.editors.request.oauth.accessTokenUrl': 'Access Token URL',
  'workbench.editors.request.oauth.clientId': 'Client ID',
  'workbench.editors.request.oauth.clientSecret': 'Client Secret',
  'workbench.editors.request.oauth.codeChallengeMethod': 'Code Challenge Method',
  'workbench.editors.request.oauth.codeVerifier': 'Code Verifier',
  'workbench.editors.request.oauth.codeVerifierPlaceholder': 'Automatically generated if left blank',
  'workbench.editors.request.oauth.scope': 'Scope',
  'workbench.editors.request.oauth.scopePlaceholder': 'e.g. read:org',
  'workbench.editors.request.oauth.state': 'State',
  'workbench.editors.request.oauth.stateAuto': 'Automatically generated per authorize request',
  'workbench.editors.request.oauth.clientAuthentication': 'Client Authentication',
  'workbench.editors.request.oauth.clientAuthenticationDesc':
    'How the client proves itself on token POSTs — the id and secret in the body or a Basic header, or a JWT signed with a private key (private_key_jwt) or the secret (client_secret_jwt).',
  'workbench.editors.request.oauth.clientAuthBody': 'Send client credentials in body',
  'workbench.editors.request.oauth.clientAuthBasicHeader': 'Send as Basic Auth header',
  'workbench.editors.request.oauth.clientAuthPrivateKeyJwt': 'Send a signed JWT (private_key_jwt)',
  'workbench.editors.request.oauth.clientAuthClientSecretJwt': 'Send an HMAC JWT (client_secret_jwt)',
  'workbench.editors.request.oauth.assertionIssuer': 'Issuer',
  'workbench.editors.request.oauth.assertionIssuerPlaceholder': 'e.g. service-account@openheaders.com',
  'workbench.editors.request.oauth.assertionSubject': 'Subject',
  'workbench.editors.request.oauth.assertionSubjectPlaceholder': 'optional — the user the token acts as',
  'workbench.editors.request.oauth.assertionClaims': 'Additional Claims',
  'workbench.editors.request.oauth.assertionClaimsPlaceholder': 'optional — JSON, e.g. {"box_sub_type":"enterprise"}',
  'workbench.editors.request.oauth.assertionAlgorithm': 'Algorithm',
  'workbench.editors.request.oauth.assertionKeyId': 'Key ID',
  'workbench.editors.request.oauth.assertionKeyIdPlaceholder': 'optional — the kid header, e.g. key-1',
  'workbench.editors.request.oauth.assertionPrivateKey': 'Private Key',
  'workbench.editors.request.oauth.assertionPrivateKeyPlaceholder':
    '-----BEGIN PRIVATE KEY----- … (PEM, or the data:application/pkcs8 form)',
  'workbench.editors.request.oauth.assertionAudience': 'Audience',
  'workbench.editors.request.oauth.assertionAudiencePlaceholder': 'empty = the Access Token URL',
  'workbench.editors.request.oauth.assertionLifetime': 'Lifetime (seconds)',
  'workbench.editors.request.oauth.assertionHeaders': 'Extra Headers',
  'workbench.editors.request.oauth.assertionHeadersPlaceholder': 'optional — JSON, e.g. {"x5t#S256":"…"}',
  'workbench.editors.request.oauth.advancedIntro':
    'You can add more specific customizations to your OAuth2 requests here.',
  'workbench.editors.request.oauth.advancedLearnMore': 'Learn more about configuration',
  'workbench.editors.request.oauth.refreshTokenUrl': 'Refresh Token URL',
  'workbench.editors.request.oauth.refreshTokenUrlDesc':
    'Most providers reuse the Access Token URL for refresh; supply an override only when the provider exposes a distinct path.',
  'workbench.editors.request.oauth.sendInColumn': 'Send in',
  'workbench.editors.request.oauth.sendInBody': 'Body',
  'workbench.editors.request.oauth.sendInHeader': 'Header',
  'workbench.editors.request.oauth.sendInUrl': 'URL',
  'workbench.editors.request.oauth.authRequest': 'Auth Request',
  'workbench.editors.request.oauth.tokenRequest': 'Token Request',
  'workbench.editors.request.oauth.refreshRequest': 'Refresh Request',
  'workbench.editors.request.oauth.getNewToken': 'Get new access token',
  'workbench.editors.request.oauth.clearCookies': 'Clear cookies',
  'workbench.editors.request.oauth.storedFootnoteBefore': 'Tokens are stored per workspace under',
  'workbench.editors.request.oauth.storedFootnoteAfter': '. Delete the workspace to purge.',
  'workbench.editors.request.oauth.toast.tokenReceived': 'OAuth: token received',
  'workbench.editors.request.oauth.toast.authorizationComplete': 'OAuth: authorization complete',
  'workbench.editors.request.oauth.toast.failed': 'OAuth failed: {error}',
  'workbench.editors.request.oauth.toast.refreshed': 'OAuth: access token refreshed',
  'workbench.editors.request.oauth.toast.refreshFailed': 'Refresh failed: {error}',
  'workbench.editors.request.oauth.toast.disconnected': 'OAuth: disconnected',
  'workbench.editors.request.oauth.toast.callbackCopied': 'Callback URL copied',
  'workbench.editors.request.oauth.toast.copyUnsupported': 'Copy not supported — select the URL manually',
  'workbench.editors.request.oauth.deviceAuthUrl': 'Device Authorization URL',
  'workbench.editors.request.oauth.deviceWaitingTitle': 'Waiting for you to approve on {host}',
  'workbench.editors.request.oauth.deviceWaitingDesc':
    'Open the link on any device, enter the code, and approve. This page updates on its own.',
  'workbench.editors.request.oauth.deviceCode': 'Code',
  'workbench.editors.request.oauth.deviceOpen': 'Open',
  'workbench.editors.request.oauth.deviceCancel': 'Cancel',
  'workbench.editors.request.oauth.deviceExpiresIn': 'Expires in {duration}',
  'workbench.editors.request.oauth.deviceCheckEvery': 'Checking every {seconds}s',
  'workbench.editors.request.oauth.toast.deviceStarted': 'OAuth: approve on {host} with code {code}',
  'workbench.editors.request.oauth.toast.deviceGranted': 'OAuth: device authorization approved',
  'workbench.editors.request.oauth.toast.deviceDenied': 'OAuth: the authorization was refused — {error}',
  'workbench.editors.request.oauth.toast.deviceExpired': 'OAuth: the device code expired — {error}',
  'workbench.editors.request.oauth.toast.deviceFailed': 'OAuth device authorization failed: {error}',
  'workbench.editors.request.oauth.toast.deviceCancelled': 'OAuth: device authorization cancelled',
  'workbench.editors.request.oauth.toast.codeCopied': 'Code copied',
  'workbench.editors.request.oauth.issuerUrl': 'Issuer URL',
  'workbench.editors.request.oauth.issuerUrlPlaceholder':
    'https://accounts.example.com — or the /.well-known/… metadata URL',
  'workbench.editors.request.oauth.discover': 'Discover',
  'workbench.editors.request.oauth.toast.discovered': 'OAuth: endpoints discovered',
  'workbench.editors.request.oauth.toast.discoveryFailed': 'Discovery failed: {error}',
  'workbench.editors.request.oauth.discoveryTitle': 'Discovered from {url}',
  'workbench.editors.request.oauth.discoveryFilled': 'Filled {rows}',
  'workbench.editors.request.oauth.discoveryFilledNone': 'The document names no endpoint — nothing filled',
  'workbench.editors.request.oauth.discoveryListed': '{pick} is listed by the provider',
  'workbench.editors.request.oauth.discoveryUnlisted': '{pick} is not listed — the provider lists {supported}',
  'workbench.editors.request.oauth.discoveryPickClientAuth': 'Client authentication {value}',
  'workbench.editors.request.oauth.discoveryPickGrant': 'Grant {value}',
  'workbench.editors.request.oauth.discoveryPickPkce': 'PKCE {value}',
  'workbench.editors.request.oauth.discoveryPickDpop': 'DPoP algorithm {value}',
  'workbench.editors.request.oauth.discoveryPickAssertionAlg': 'Assertion algorithm {value}',
  'workbench.editors.request.oauth.discoveryAudience':
    'The issuer identifier is {issuer} — some providers want it as the assertion Audience instead of the Access Token URL',
  'workbench.editors.request.oauth.discoveryScopes': 'Scopes offered: {supported} — suggested in the Scope row',

  // ── Body tab (encoding radios + format labels stay raw) ────────────
  'workbench.editors.request.body.noBody': 'This request does not have a body',
  'workbench.editors.request.body.modeNoneInfo':
    'The request is sent without a payload — no body bytes and no Content-Type header.',
  'workbench.editors.request.body.modeFormDataInfo':
    'Sends the parts as one multipart/form-data payload — each row is a text field or a file part.',
  'workbench.editors.request.body.modeFormDataDescription':
    'The boundary-framed Content-Type is minted at send time; a hand-set multipart Content-Type is replaced so the boundary always matches the payload.',
  'workbench.editors.request.body.modeFormUrlencodedInfo':
    'Sends the fields as percent-encoded key=value pairs with an application/x-www-form-urlencoded Content-Type. Disabled rows stay in the editor but never reach the wire.',
  'workbench.editors.request.body.modeRawInfo':
    'Sends the editor content verbatim — the bytes on the wire are exactly what you typed.',
  'workbench.editors.request.body.modeRawDescription':
    'The format picker drives syntax highlighting and the default Content-Type (application/json, application/xml, text/plain, text/javascript, text/html); a Content-Type set on the Headers tab wins.',
  'workbench.editors.request.body.modeGraphqlInfo':
    'Sends the query and variables as one application/json payload — { query, variables } — per the GraphQL HTTP transport.',
  'workbench.editors.request.body.modeGraphqlDescription':
    'Variables must be valid JSON; an unparsable variables pane is omitted from the wire body and the query is sent alone.',
  'workbench.editors.request.body.format': 'Format',
  'workbench.editors.request.body.formatAria': 'Format body',
  'workbench.editors.request.body.queryTitle': 'Query',
  'workbench.editors.request.body.queryInfoTitle': 'GraphQL query',
  'workbench.editors.request.body.queryInfoSummary':
    'Sent as a plain POST with a JSON body of { query, variables }. Schema introspection and query autocomplete are not available yet.',
  'workbench.editors.request.body.variablesTitle': 'GraphQL Variables',
  'workbench.editors.request.body.variablesInfoTitle': 'GraphQL variables',
  'workbench.editors.request.body.variablesInfoSummary':
    'Define variables in JSON format to reference from the query (e.g. $id).',
  'workbench.editors.request.body.kindText': 'Text',
  'workbench.editors.request.body.kindFile': 'File',
  'workbench.editors.request.body.newFile': 'New file from local machine',
  'workbench.editors.request.body.uploadedFiles': 'Uploaded files',
  'workbench.editors.request.body.allAttached': 'All uploaded files already attached',
  'workbench.editors.request.body.selectFiles': 'Select files',
  'workbench.editors.request.body.loadingFiles': 'Loading files…',
  'workbench.editors.request.body.addFile': '+ Add file',
  'workbench.editors.request.body.uploadRequired': 'Upload required',
  'workbench.editors.request.body.deleteFileAria': 'Delete {filename} from workspace',

  // ── Docs tab ───────────────────────────────────────────────────────
  'workbench.editors.request.docs.write': 'Write',
  'workbench.editors.request.docs.preview': 'Preview',
  'workbench.editors.request.docs.infoTitle': 'Docs',
  'workbench.editors.request.docs.infoSummary':
    'Document this request — why it exists, when to run it, expected auth scope. Markdown supported: headings, lists, tables, code blocks, links. {{variable}} references render as chips in the preview.',
  'workbench.editors.request.docs.placeholder':
    'What does this request do?\nWhy it exists, when to run it, expected auth scope.',
  'workbench.editors.request.docs.empty': 'Nothing documented yet — switch to Write to add notes.',

  // ── Scripts tab (oh.* API labels + Monaco menu plane stay raw) ─────
  'workbench.editors.request.scripts.preRequest': 'Before request',
  'workbench.editors.request.scripts.postResponse': 'After response',
  'workbench.editors.request.scripts.preInfoTitle': 'Before request script',
  'workbench.editors.request.scripts.preInfoSummary':
    'Runs once before the request leaves. Rewrite the URL, headers, params and body with the oh API.',
  'workbench.editors.request.scripts.postInfoTitle': 'After response script',
  'workbench.editors.request.scripts.postInfoSummary':
    'Runs once after the response lands. Read the status, headers and body; assertion results land in the ' +
    'Response panel.',
  'workbench.editors.request.scripts.apiHeading': 'API',
  'workbench.editors.request.scripts.apiSetHeader': 'add or replace a header',
  'workbench.editors.request.scripts.apiSetQueryParam': 'add or replace a query parameter',
  'workbench.editors.request.scripts.apiSetUrl': 'rewrite the target URL',
  'workbench.editors.request.scripts.apiSetBody': 'replace the request body',
  'workbench.editors.request.scripts.apiRequire': 'load a script package from the Package Library',
  'workbench.editors.request.scripts.apiTest': 'register an assertion',
  'workbench.editors.request.scripts.runsAfter': 'Runs after {count} scripts:',
  'workbench.editors.request.scripts.runsAfterOne': 'Runs after 1 script:',
  'workbench.editors.request.scripts.prePlaceholderContainer':
    'Write scripts to be run before each HTTP request is sent.',
  'workbench.editors.request.scripts.postPlaceholderContainer':
    'Write scripts to be run at the end of each HTTP response.',
  'workbench.editors.request.scripts.prePlaceholder': 'Use JavaScript to modify this request before it is sent.',
  'workbench.editors.request.scripts.postPlaceholder':
    'Use JavaScript to test and read this response after it arrives.',
  // ── Session script slots (gRPC · WebSocket · MQTT) ─────────────────
  'workbench.editors.request.scripts.grpcBeforeInvoke': 'Before invoke',
  'workbench.editors.request.scripts.grpcOnMessage': 'On message',
  'workbench.editors.request.scripts.grpcAfterResponse': 'After response',
  'workbench.editors.request.scripts.wsBeforeConnect': 'Before connect',
  'workbench.editors.request.scripts.wsBeforeSend': 'Before send',
  'workbench.editors.request.scripts.wsOnMessage': 'On message',
  'workbench.editors.request.scripts.wsAfterClose': 'After close',
  'workbench.editors.request.scripts.mqttBeforeConnect': 'Before connect',
  'workbench.editors.request.scripts.mqttBeforePublish': 'Before publish',
  'workbench.editors.request.scripts.mqttOnMessage': 'On message',
  'workbench.editors.request.scripts.mqttAfterClose': 'After close',
  'workbench.editors.request.scripts.grpcBeforeInvokePlaceholder':
    'Use JavaScript to modify the metadata and message before this call is invoked.',
  'workbench.editors.request.scripts.grpcOnMessagePlaceholder':
    'Use JavaScript to read each message frame as it arrives.',
  'workbench.editors.request.scripts.grpcAfterResponsePlaceholder':
    'Use JavaScript to test and read the reply after this call settles.',
  'workbench.editors.request.scripts.wsBeforeConnectPlaceholder':
    'Use JavaScript to modify the handshake before this session connects.',
  'workbench.editors.request.scripts.wsBeforeSendPlaceholder':
    'Use JavaScript to modify or drop each message before it is sent.',
  'workbench.editors.request.scripts.wsOnMessagePlaceholder': 'Use JavaScript to react to each message as it arrives.',
  'workbench.editors.request.scripts.wsAfterClosePlaceholder':
    'Use JavaScript to test and read this session after it closes.',
  'workbench.editors.request.scripts.mqttBeforeConnectPlaceholder':
    'Use JavaScript to modify the CONNECT before this session connects.',
  'workbench.editors.request.scripts.mqttBeforePublishPlaceholder':
    'Use JavaScript to modify or drop each message before it is published.',
  'workbench.editors.request.scripts.mqttOnMessagePlaceholder':
    'Use JavaScript to react to each message as it arrives.',
  'workbench.editors.request.scripts.mqttAfterClosePlaceholder':
    'Use JavaScript to test and read this session after it disconnects.',
  'workbench.editors.request.scripts.grpcBeforeInvokePlaceholderContainer':
    'Write scripts to be run before each gRPC call is invoked.',
  'workbench.editors.request.scripts.grpcOnMessagePlaceholderContainer':
    'Write scripts to be run on each gRPC message frame.',
  'workbench.editors.request.scripts.grpcAfterResponsePlaceholderContainer':
    'Write scripts to be run at the end of each gRPC call.',
  'workbench.editors.request.scripts.wsBeforeConnectPlaceholderContainer':
    'Write scripts to be run before each WebSocket session connects.',
  'workbench.editors.request.scripts.wsBeforeSendPlaceholderContainer':
    'Write scripts to be run before each WebSocket message is sent.',
  'workbench.editors.request.scripts.wsOnMessagePlaceholderContainer':
    'Write scripts to be run on each WebSocket message received.',
  'workbench.editors.request.scripts.wsAfterClosePlaceholderContainer':
    'Write scripts to be run after each WebSocket session closes.',
  'workbench.editors.request.scripts.mqttBeforeConnectPlaceholderContainer':
    'Write scripts to be run before each MQTT session connects.',
  'workbench.editors.request.scripts.mqttBeforePublishPlaceholderContainer':
    'Write scripts to be run before each MQTT message is published.',
  'workbench.editors.request.scripts.mqttOnMessagePlaceholderContainer':
    'Write scripts to be run on each MQTT message received.',
  'workbench.editors.request.scripts.mqttAfterClosePlaceholderContainer':
    'Write scripts to be run after each MQTT session disconnects.',
  'workbench.editors.request.scripts.grpcBeforeInvokeInfoTitle': 'Before invoke script',
  'workbench.editors.request.scripts.grpcBeforeInvokeInfoSummary':
    'Runs once before the call is invoked. Rewrite the metadata and the request message with the oh API; oh.session carries state into the call’s later hooks.',
  'workbench.editors.request.scripts.grpcOnMessageInfoTitle': 'On message script',
  'workbench.editors.request.scripts.grpcOnMessageInfoSummary':
    'Runs on every message frame the call captures, both directions, after the capture. Read the decoded message; the capture is never delayed.',
  'workbench.editors.request.scripts.grpcAfterResponseInfoTitle': 'After response script',
  'workbench.editors.request.scripts.grpcAfterResponseInfoSummary':
    'Runs once the call settles. Read the status, headers, trailers and messages; assertion results land in the response pane.',
  'workbench.editors.request.scripts.wsBeforeConnectInfoTitle': 'Before connect script',
  'workbench.editors.request.scripts.wsBeforeConnectInfoSummary':
    'Runs at every dial, reconnects included. Rewrite the URL, headers, params and subprotocols with the oh API; a failure is recorded and the dial proceeds unchanged.',
  'workbench.editors.request.scripts.wsBeforeSendInfoTitle': 'Before send script',
  'workbench.editors.request.scripts.wsBeforeSendInfoSummary':
    'Runs before each message you send. Rewrite or drop the outgoing message; heartbeat and protocol frames never pass through here.',
  'workbench.editors.request.scripts.wsOnMessageInfoTitle': 'On message script',
  'workbench.editors.request.scripts.wsOnMessageInfoSummary':
    'Runs on every message received, after the capture. React to it: reply with oh.send, keep state in oh.session, register assertions.',
  'workbench.editors.request.scripts.wsAfterCloseInfoTitle': 'After close script',
  'workbench.editors.request.scripts.wsAfterCloseInfoSummary':
    'Runs once the session settles after it opened. Read the close record and the session’s counts; assertion results land in the session pane.',
  'workbench.editors.request.scripts.mqttBeforeConnectInfoTitle': 'Before connect script',
  'workbench.editors.request.scripts.mqttBeforeConnectInfoSummary':
    'Runs at every dial, reconnects included. Rewrite the client id, credentials, will and subscriptions with the oh API; a failure is recorded and the dial proceeds unchanged.',
  'workbench.editors.request.scripts.mqttBeforePublishInfoTitle': 'Before publish script',
  'workbench.editors.request.scripts.mqttBeforePublishInfoSummary':
    'Runs before each message you publish. Rewrite the topic, payload, QoS, retain flag and properties, or drop the publish.',
  'workbench.editors.request.scripts.mqttOnMessageInfoTitle': 'On message script',
  'workbench.editors.request.scripts.mqttOnMessageInfoSummary':
    'Runs on every message received, after the capture. React to it: reply with oh.publish, keep state in oh.session, register assertions.',
  'workbench.editors.request.scripts.mqttAfterCloseInfoTitle': 'After close script',
  'workbench.editors.request.scripts.mqttAfterCloseInfoSummary':
    'Runs once the session settles after it opened. Read the end record, the CONNACK and the session’s counts; assertion results land in the session pane.',
  'workbench.editors.request.scripts.apiConnect': 'the dial as composed — URL, headers, params, subprotocols, attempt',
  'workbench.editors.request.scripts.apiSetSubprotocols': 'replace the subprotocol offer',
  'workbench.editors.request.scripts.apiMessage': 'the message — text, frame type, capture index',
  'workbench.editors.request.scripts.apiSetMessage': 'replace the outgoing text',
  'workbench.editors.request.scripts.apiSetEvent': 'rename the Socket.IO event',
  'workbench.editors.request.scripts.apiDrop': 'drop the message — nothing reaches the wire',
  'workbench.editors.request.scripts.apiSend': 'send a text frame into the session',
  'workbench.editors.request.scripts.apiSendBinary': 'send a binary frame (base64)',
  'workbench.editors.request.scripts.apiEmit': 'emit a Socket.IO event',
  'workbench.editors.request.scripts.apiClose': 'the end record — close code, reason, counts, duration',
  'workbench.editors.request.scripts.apiSession': 'state shared by every hook of this session',
  'workbench.editors.request.scripts.apiMqttConnect':
    'the CONNECT as composed — client id, credentials, will, subscriptions, user properties, attempt',
  'workbench.editors.request.scripts.apiSetClientId': 'replace the client id',
  'workbench.editors.request.scripts.apiSetUsername': 'replace the user name',
  'workbench.editors.request.scripts.apiSetPassword': 'replace the password',
  'workbench.editors.request.scripts.apiSetWill': 'replace the last will (null registers none)',
  'workbench.editors.request.scripts.apiAddSubscription': 'subscribe a topic filter at open',
  'workbench.editors.request.scripts.apiSetUserProperty': 'set a 5.0 user property',
  'workbench.editors.request.scripts.apiMqttMessage': 'the message — topic, payload, QoS, retain, capture index',
  'workbench.editors.request.scripts.apiSetTopic': 'retarget the publish',
  'workbench.editors.request.scripts.apiSetPayload': 'replace the payload (text, or base64 bytes)',
  'workbench.editors.request.scripts.apiSetQos': 'set the QoS',
  'workbench.editors.request.scripts.apiSetRetain': 'set the RETAIN flag',
  'workbench.editors.request.scripts.apiPublish': 'publish a message into the session',
  'workbench.editors.request.scripts.apiMqttClose': 'the end record — how it ended, the CONNACK, counts, duration',
  'workbench.editors.request.scripts.apiInvoke':
    'the call as composed — target, method, call shape, metadata, message text',
  'workbench.editors.request.scripts.apiSetMetadata': 'set a metadata pair',
  'workbench.editors.request.scripts.apiRemoveMetadata': 'remove a metadata pair',
  'workbench.editors.request.scripts.apiGrpcSetMessage': 'replace the message text (JSON)',
  'workbench.editors.request.scripts.apiGrpcMessage':
    'the captured frame — direction, type, the decoded message, capture index',
  'workbench.editors.request.scripts.apiGrpcResponse':
    'the end record — status, metadata, trailers, counts both directions, duration',

  // ── Settings tab — wired knobs ─────────────────────────────────────
  'workbench.editors.request.settings.followRedirects': 'Automatically follow redirects',
  'workbench.editors.request.settings.followRedirectsInfo':
    'Follow HTTP 3xx responses to their target. Switch off to stop at the redirect itself — the response shows as an opaque redirect with no headers or body, useful to confirm that a redirect happens at all.',
  'workbench.editors.request.settings.maxRedirects': 'Maximum redirects',
  'workbench.editors.request.settings.maxRedirectsInfo':
    'How many redirects a send may follow before failing with an error naming the limit. Leave empty for the default of 20. Set 0 to fail on any redirect at all.',
  'workbench.editors.request.settings.followOriginalMethod': 'Follow original HTTP method',
  'workbench.editors.request.settings.followOriginalMethodInfo':
    'Keep the original method and body when a 301, 302, or 303 redirect would normally switch the request to GET. 307 and 308 redirects always keep the method either way.',
  'workbench.editors.request.settings.followAuthHeader': 'Follow Authorization header',
  'workbench.editors.request.settings.followAuthHeaderInfo':
    "Keep the Authorization header when a redirect crosses to a different origin. Normally it is dropped on a cross-origin hop so credentials never travel to a host the request didn't address.",
  'workbench.editors.request.settings.followAuthHeaderWarning':
    'Credentials travel to whatever host the redirect chain lands on. A response whose chain actually crossed origins is marked.',
  'workbench.editors.request.settings.sendBrowserCookies': 'Send browser cookies',
  'workbench.editors.request.settings.sendBrowserCookiesInfo':
    "Attach the browser's existing cookies for the target site to this request. Off is the safe default: the request is sent with no cookies, so results don't depend on your logged-in browser state.",
  'workbench.editors.request.settings.sslVerification': 'SSL certificate verification',
  'workbench.editors.request.settings.sslVerificationSummary':
    "Verify the server's TLS certificate against the runtime's trusted CA store — on by default.",
  'workbench.editors.request.settings.sslVerificationDescription':
    'A host with a self-signed, expired, or otherwise untrusted certificate fails with a TLS certificate error — switch verification off to reach it anyway, e.g. a development server with a self-signed certificate.',
  'workbench.editors.request.settings.sslVerificationWarning':
    'Sends skip the server identity check — any certificate is accepted, including self-signed and expired ones.',
  'workbench.editors.request.settings.tlsMin': 'TLS version minimum',
  'workbench.editors.request.settings.tlsMinSummary':
    'Lowest TLS protocol version a send may negotiate — empty keeps the runtime default of TLS 1.2.',
  'workbench.editors.request.settings.tlsMinDescription':
    'Choosing 1.0 or 1.1 lowers the floor below the default to reach legacy servers — a response sent with a lowered floor is marked.',
  'workbench.editors.request.settings.tlsMinPlaceholder': '1.2 (default)',
  'workbench.editors.request.settings.tlsMinWarning':
    'Sends may negotiate TLS below 1.2 — protocol versions with known weaknesses. The response is marked.',
  'workbench.editors.request.settings.tlsMax': 'TLS version maximum',
  'workbench.editors.request.settings.tlsMaxSummary':
    'Highest TLS protocol version a send may negotiate — empty keeps the runtime default of TLS 1.3.',
  'workbench.editors.request.settings.tlsMaxDescription':
    "Lower it to check how a server behaves on an older protocol — the minimum may need lowering too, or the two won't overlap.",
  'workbench.editors.request.settings.tlsVersionsHeading': 'Versions',
  'workbench.editors.request.settings.tlsVersionLegacyDesc': 'Legacy, known weaknesses — sends are marked.',
  'workbench.editors.request.settings.tlsVersion12Desc': 'The default floor.',
  'workbench.editors.request.settings.tlsVersion13Desc': 'The default ceiling — current best practice.',
  'workbench.editors.request.settings.tlsMaxPlaceholder': '1.3 (default)',
  'workbench.editors.request.settings.tlsCipherSuites': 'TLS cipher suites',
  'workbench.editors.request.settings.tlsCipherSuitesSummary':
    "Cipher suites offered during the TLS handshake, as one colon-separated list — empty offers the runtime's default suites.",
  'workbench.editors.request.settings.tlsCipherSuitesDescription':
    'The server picks the suite from what is offered, in its own preference order.',
  'workbench.editors.request.settings.tlsCipherSuitesFormatHeading': 'Format',
  'workbench.editors.request.settings.tlsCipherSuitesIanaDesc': 'A TLS 1.3 suite by its IANA name.',
  'workbench.editors.request.settings.tlsCipherSuitesOpensslDesc':
    'An older suite by its OpenSSL name — both kinds go in the one list.',
  'workbench.editors.request.settings.tlsCipherSuitesJoinDesc': 'Joins the entries — no spaces.',
  'workbench.editors.request.settings.tlsCipherSuitesPlaceholder': 'Runtime default suites',
  'workbench.editors.request.settings.tlsCipherSuitesError': 'Colon-separated OpenSSL suite names only — no spaces.',
  'workbench.editors.request.settings.tlsCipherSuitesExample':
    'e.g. TLS_AES_256_GCM_SHA384:ECDHE-RSA-AES128-GCM-SHA256',
  'workbench.editors.request.settings.maxRedirectsPlaceholder': '20 hops (default)',
  'workbench.editors.request.settings.maxRedirectsHops': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} hop', other: '{count} hops' }),
  'workbench.editors.request.settings.responseSizeLimitPlaceholder': '2 MB (default)',
  'workbench.editors.request.settings.resetToDefault': 'Reset to default',
  'workbench.editors.request.settings.group.redirects': 'Redirects',
  'workbench.editors.request.settings.group.tls': 'TLS & trust',
  'workbench.editors.request.settings.group.connection': 'Connection',
  'workbench.editors.request.settings.group.cookies': 'Cookies',
  'workbench.editors.request.settings.group.execution': 'Execution & limits',
  'workbench.editors.request.settings.groupInfo.connection':
    'How the send reaches the server — the HTTP protocol it speaks and the leg it dials: direct, through a proxy, to a pinned address, or into a local socket.',
  'workbench.editors.request.settings.groupInfo.tls':
    'What the send trusts and offers in the TLS handshake — certificate verification, the protocol window, the cipher suites, and a client certificate.',
  'workbench.editors.request.settings.groupInfo.redirects':
    'What happens when the server answers with a redirect — whether the chain is followed, how far, and what the follow-up requests carry.',
  'workbench.editors.request.settings.groupInfo.cookies':
    'Whether cookies ride the send — off by default, so results never depend on ambient login state.',
  'workbench.editors.request.settings.groupInfo.execution':
    'How the run itself is bounded — the script mode, the time budget, and the response-size cap.',
  'workbench.editors.request.settings.httpVersion': 'HTTP version',
  'workbench.editors.request.settings.httpVersionSummary':
    'How the send speaks HTTP — Auto (the default) offers HTTP/2 alongside HTTP/1.1 and the server picks.',
  'workbench.editors.request.settings.httpVersionDescription':
    'A pinned version the server can’t speak fails with a clear error, never a silent fallback. The Network popover on the response always shows the protocol that was actually negotiated on the wire.',
  'workbench.editors.request.settings.httpVersionValuesHeading': 'Values',
  'workbench.editors.request.settings.httpVersionAutoDesc':
    'Offers HTTP/2 + HTTP/1.1 during the TLS handshake and the server picks — plain http:// stays HTTP/1.1.',
  'workbench.editors.request.settings.httpVersion11Desc': 'Pins classic HTTP/1.1 semantics.',
  'workbench.editors.request.settings.httpVersion2Desc': 'Pins HTTP/2 via the handshake offer.',
  'workbench.editors.request.settings.httpVersionPkDesc':
    'Speaks HTTP/2 immediately without negotiating — the route for cleartext HTTP/2 servers.',
  'workbench.editors.request.settings.httpVersion3Desc':
    'Dials the server directly over QUIC, with no fallback to TCP.',
  'workbench.editors.request.settings.exampleCaption': 'Example send',
  'workbench.editors.request.settings.httpVersionPlaceholder': 'Auto — server picks',
  'workbench.editors.request.settings.httpVersionPriorKnowledge': 'HTTP/2 (prior knowledge)',
  'workbench.editors.request.settings.resolveToAddress': 'Resolve to address',
  'workbench.editors.request.settings.resolveToAddressInfo':
    "Send this request to a specific server address instead of whatever DNS answers — the URL's hostname is still used for TLS and the Host header, so with verification on the certificate must still match it. Useful to test one specific backend behind a load balancer. The URL keeps its own port, and a redirect to another host also lands on this address. Leave empty to resolve through DNS as usual.",
  'workbench.editors.request.settings.resolveToAddressPlaceholder': 'System DNS',
  'workbench.editors.request.settings.resolveToAddressError': 'IPv4 or IPv6 address only — no hostname, no port.',
  'workbench.editors.request.settings.resolveToAddressExample': 'e.g. 10.0.0.12 or 2001:db8::1',
  'workbench.editors.request.settings.sni': 'SNI server name',
  'workbench.editors.request.settings.sniInfo':
    'Server name presented in the TLS handshake instead of the URL host — a gateway fronting many hostnames on one address, or a certificate issued for a name DNS does not answer. Empty sends the URL host.',
  'workbench.editors.request.settings.sniPlaceholder': 'Auto — the URL host',
  'workbench.editors.request.settings.sniExample': 'e.g. api.openheaders.com',
  'workbench.editors.request.settings.clientCertificate': 'Client certificate (mTLS)',
  'workbench.editors.request.settings.clientCertificateInfo':
    "Present a client certificate during the TLS handshake — mutual TLS (mTLS) — for APIs behind mutual-TLS gateways that authenticate the caller by certificate. Pick a certificate entry from the vault — the request saves only the entry's name, and each device presents its own vault entry of that name; the certificate and key never leave the vault. Leave empty to connect without a client certificate.",
  'workbench.editors.request.settings.clientCertificatePlaceholder': 'No client certificate',
  'workbench.editors.request.settings.clientCertificateEmpty':
    'No client-certificate entries in this device’s vault yet.',
  'workbench.editors.request.settings.vaultManageCertificates': 'Manage certificates in the vault',
  'workbench.editors.request.settings.clientCertificateDangling':
    'No vault certificate entry named "{name}" on this device — sends will fail until the entry exists or this setting is cleared.',
  'workbench.editors.request.settings.proxy': 'Proxy',
  'workbench.editors.request.settings.proxySummary':
    'How this send reaches the network. By default it inherits the executing device’s system setup — system proxy settings, PAC, or proxy environment variables — so a corporate machine’s pushed proxy just works; Direct opts this one request out of any ambient proxy, and Custom URL routes it through a proxy of its own.',
  'workbench.editors.request.settings.proxyDescription':
    'The response meta always records the route the send actually took — which proxy, and whether the request or the system decided it. HTTP(S) and SOCKS5 proxies are supported — a socks5:// URL works as a custom proxy and as a system answer; only the SOCKS4 family gets a clear error naming it.',
  'workbench.editors.request.settings.proxyModesHeading': 'Modes',
  'workbench.editors.request.settings.proxyModePlaceholder': 'Inherit — system decides',
  'workbench.editors.request.settings.proxyModeDirect': 'Direct — no proxy',
  'workbench.editors.request.settings.proxyModeCustom': 'Custom URL',
  'workbench.editors.request.settings.proxyModeInheritDesc':
    'The executing device’s system decides per URL — a proxy where the machine is configured for one, direct otherwise. An inherited proxy stands down for sends that pin HTTP/3, dial a local socket, or resolve to a fixed address.',
  'workbench.editors.request.settings.proxyModeDirectDesc':
    'Never a proxy for this request, whatever the machine’s system settings say.',
  'workbench.editors.request.settings.proxyModeCustomDesc':
    'Tunnel through this request’s own proxy URL — synced with the request, the same route on every device.',
  'workbench.editors.request.settings.proxyUrl': 'Proxy URL',
  'workbench.editors.request.settings.proxyUrlInfo':
    "Route this request through this HTTP(S) proxy. The connection to the target tunnels through the proxy, so an https exchange stays end-to-end encrypted and certificate verification still runs against the target. Credentials go in the 'Proxy credentials' setting below, never in this URL.",
  'workbench.editors.request.settings.proxyUrlPlaceholder': 'http://proxy.example:8080',
  'workbench.editors.request.settings.proxyUrlMissing':
    'Custom URL mode needs a proxy URL — enter one, or switch the mode back.',
  'workbench.editors.request.settings.proxyError':
    'http://, https://, or socks5:// URL with host and port only — no credentials in the URL.',
  'workbench.editors.request.settings.proxyUrlExample': 'e.g. http://127.0.0.1:8080 or socks5://127.0.0.1:1080',
  'workbench.editors.request.settings.proxyResolveConflict':
    'Also sets resolve-to-address, but a proxy resolves the hostname itself — sends will fail until one of the two is cleared.',
  'workbench.editors.request.settings.proxyCredentials': 'Proxy credentials',
  'workbench.editors.request.settings.proxyCredentialsInfo':
    "Authenticate against the proxy with credentials from the vault, as user:password in a string entry. The request saves only the entry's name, and each device resolves it against its own local vault — the credentials never leave the vault and are sent only to the proxy, never to the target. Leave empty for a proxy that needs no authentication.",
  'workbench.editors.request.settings.proxyCredentialsPlaceholder': 'No authentication',
  'workbench.editors.request.settings.proxyCredentialsEmpty': 'No string entries in this device’s vault yet.',
  'workbench.editors.request.settings.vaultManageCredentials': 'Manage credentials in the vault',
  'workbench.editors.request.settings.proxyCredentialsDangling':
    'No vault string entry named "{name}" on this device — sends will fail until the entry exists or this setting is cleared.',
  // ── Session resilience block (WebSocket / Socket.IO / MQTT) ─────────
  'workbench.editors.request.settings.autoReconnect': 'Reconnect automatically',
  'workbench.editors.request.settings.autoReconnectInfo':
    'Reopen the session when an open connection drops — a severed socket, a server close, the idle timeout — redialing on the reconnect period until it opens again or you disconnect. A first connect that fails never retries. Off by default.',
  'workbench.editors.request.settings.reconnectPeriod': 'Reconnect period',
  'workbench.editors.request.settings.reconnectPeriodInfo':
    'Wait between reconnect attempts. Empty uses the 5 s default.',
  'workbench.editors.request.settings.reconnectPeriodPlaceholder': '5 s (default)',
  'workbench.editors.request.settings.reconnectMaxAttempts': 'Reconnect attempts',
  'workbench.editors.request.settings.reconnectMaxAttemptsInfo':
    'Cap on consecutive reconnect attempts after one drop — a reconnect that opens resets the count; a spent cap ends the session as Reconnect gave up. Empty keeps trying until the server is back or you disconnect.',
  'workbench.editors.request.settings.reconnectMaxAttemptsPlaceholder': 'Unlimited (default)',
  'workbench.editors.request.settings.reconnectBackoff': 'Exponential backoff',
  'workbench.editors.request.settings.reconnectBackoffInfo':
    'Double the wait after every failed attempt — the period, then 2×, 4× … up to 60 s — with a little random jitter so clients never redial in lockstep. On by default; off waits the exact period every time.',
  'workbench.editors.request.settings.idleTimeout': 'Idle timeout',
  'workbench.editors.request.settings.idleTimeoutInfo':
    'Close the connection as lost when nothing arrives for this long — the liveness check a client cannot make with a ping frame. With Reconnect automatically on, the session redials. Empty sets no idle deadline.',
  'workbench.editors.request.settings.idleTimeoutSocketioInfo':
    'Close the connection as lost when nothing arrives for this long. With Reconnect automatically on, the session redials. Empty follows the server’s handshake — a ping is due every pingInterval and may run pingTimeout late, the official client’s rule.',
  'workbench.editors.request.settings.idleTimeoutPlaceholder': 'Off (default)',
  'workbench.editors.request.settings.idleTimeoutSocketioPlaceholder': 'Server ping cadence (default)',
  'workbench.editors.request.settings.heartbeatMessage': 'Heartbeat message',
  'workbench.editors.request.settings.heartbeatMessageInfo':
    'A text frame sent on the heartbeat interval to keep an idle session alive through load balancers and proxies — whatever your server expects. Neither WebSocket client can send a protocol ping frame, so the keepalive is an application message; it is captured like any sent frame. Templates welcome. Empty sends no heartbeat.',
  'workbench.editors.request.settings.heartbeatMessagePlaceholder': 'No heartbeat',
  'workbench.editors.request.settings.heartbeatMessageExample': 'e.g. ping or {"type":"ping"}',
  'workbench.editors.request.settings.heartbeatInterval': 'Heartbeat interval',
  'workbench.editors.request.settings.heartbeatIntervalInfo':
    'Wait between heartbeat messages. Empty uses the 30 s default — under the 60 s idle cut most load balancers apply.',
  'workbench.editors.request.settings.heartbeatIntervalPlaceholder': '30 s (default)',
  'workbench.editors.request.settings.unixSocket': 'Unix socket',
  'workbench.editors.request.settings.unixSocketInfo':
    "Dial this local socket — an absolute Unix socket path, or a Windows named pipe like \\\\.\\pipe\\name — instead of opening a TCP connection, e.g. a Docker daemon or a local development service listening on a socket. The URL's host no longer decides where the connection goes, but the Host header, TLS server name, and certificate verification still use it, and a redirect to another host also dials this same socket. Leave empty for a normal TCP connection.",
  'workbench.editors.request.settings.unixSocketPlaceholder': 'No socket — TCP connection',
  'workbench.editors.request.settings.unixSocketError':
    'Absolute Unix socket path (/…) or Windows named pipe (\\\\.\\pipe\\…) only.',
  'workbench.editors.request.settings.unixSocketProxyConflict':
    'Also sets a proxy, but a proxy tunnel can’t dial a local socket — sends will fail until one of the two is cleared.',
  'workbench.editors.request.settings.unixSocketResolveConflict':
    'Also sets resolve-to-address, but a socket dial resolves no hostname — sends will fail until one of the two is cleared.',
  'workbench.editors.request.settings.unixSocketExample': 'e.g. /var/run/docker.sock',
  'workbench.editors.request.settings.cookieJar': 'Use cookie jar',
  'workbench.editors.request.settings.cookieJarInfo':
    "Store this request's Set-Cookie responses in the app's own cookie jar and attach matching cookies automatically — so a login request followed by an authenticated call works without copying cookie values by hand. The jar lives in memory per workspace, is used only by requests with this setting on, never syncs, and is cleared when the app quits. A Cookie header you set yourself always wins. Off is the default: no cookies are attached and Set-Cookie responses are discarded.",
  'workbench.editors.request.settings.timeout': 'Request timeout',
  'workbench.editors.request.settings.timeoutInfo':
    "Maximum time the whole request may take — connecting, waiting for the response, and reading the body. When the limit elapses the send is aborted and fails with a timeout error naming it. Leave empty for no per-request limit; only the network stack's own timeouts apply.",
  'workbench.editors.request.settings.timeoutPlaceholder': 'No limit',
  'workbench.editors.request.settings.responseSizeLimit': 'Response size limit',
  'workbench.editors.request.settings.responseSizeLimitInfo':
    'Maximum response body size read off the wire; anything past it is cut off and the response is marked as truncated. Leave empty for the default limit of 2,048 KB (2 MB). Raise it up to 10,240 KB (10 MB) for larger payloads, or lower it to test how a truncated response looks.',
  'workbench.editors.request.settings.executionPlace': 'Runs on',
  'workbench.editors.request.settings.executionPlaceInfo':
    'Where this request’s connection opens: Automatic, or one of the places this device knows, named as the list shows them. Kept on this device only — it never syncs to anyone else. Automatic runs it here when this device can, otherwise on the one place that can. The place button after Save edits the same choice.',
  'workbench.editors.request.settings.executionPlacePlaceholder': 'Automatic',

  // ── Settings tab — runtime-managed fact sheets ─────────────────────
  'workbench.editors.request.settings.maxMessageSize': 'Max message size',
  'workbench.editors.request.settings.maxMessageSizeInfo':
    'Largest inbound message the session accepts. A message over the cap is never captured: the session closes with code 1009 (Message Too Big) naming both sizes, and auto-reconnect does not reopen it — the client asked. Leave empty for no per-request cap; the desktop runtime assembles messages up to 128 MB, the browser sets no limit.',
  'workbench.editors.request.settings.maxMessageSizePlaceholder': 'No limit (default)',
  'workbench.editors.request.settings.followRedirectsWsInfo':
    'Follow a 3xx answer to the handshake and dial its Location — the shape an auth gateway bounces upgrades in. Off by default, the WebSocket standard’s own rule: a redirected handshake fails, naming the redirect. Applies when the session runs on the desktop app or server; browsers never follow.',
  'workbench.editors.request.settings.maxRedirectsWsInfo':
    'How many handshake redirects a connect may follow before failing with an error naming the limit. Leave empty for the default of 20.',
  'workbench.editors.request.settings.managed.browserKicker': 'Browser-managed',
  'workbench.editors.request.settings.managed.nodeKicker': 'Runtime-managed',
  'workbench.editors.request.settings.managed.browserIntro':
    'Fixed by the browser for every request sent from an extension — shown so you know what is not negotiable.',
  'workbench.editors.request.settings.managed.nodeIntro':
    'Fixed by the app’s network runtime for every request — shown so you know what is not negotiable.',
  'workbench.editors.request.settings.managed.hideBrowser': 'Hide browser-managed settings',
  'workbench.editors.request.settings.managed.hideNode': 'Hide runtime-managed settings',
  'workbench.editors.request.settings.managed.countBrowser': '{count} browser-managed',
  'workbench.editors.request.settings.managed.countNode': '{count} runtime-managed',
  'workbench.editors.request.settings.managed.on': 'On',
  'workbench.editors.request.settings.managed.off': 'Off',
  'workbench.editors.request.settings.managed.auto': 'Auto',
  'workbench.editors.request.settings.managed.policy': 'Policy',
  'workbench.editors.request.settings.managed.browser': 'Browser',
  'workbench.editors.request.settings.managed.browserStore': 'Browser store',
  'workbench.editors.request.settings.managed.about20': '~20',
  'workbench.editors.request.settings.managed.notSent': 'Not sent',
  'workbench.editors.request.settings.managed.offered': 'Offered',
  'workbench.editors.request.settings.managed.none': 'None',
  'workbench.editors.request.settings.managed.never': 'Never',
  'workbench.editors.request.settings.managed.websocketOnly': 'WebSocket only',
  'workbench.editors.request.settings.managed.http2': 'HTTP/2',
  'workbench.editors.request.settings.managed.compression': 'Compression',
  'workbench.editors.request.settings.managed.compressionWsDesc':
    'permessage-deflate is offered on every handshake and the server decides whether frames are compressed; the Connected row shows what was negotiated. The offer cannot be withheld per request.',
  'workbench.editors.request.settings.managed.compressionGrpcDesc':
    'Messages go out uncompressed and no grpc-encoding is negotiated; a compressed frame from the server is shown as compressed, not decoded.',
  'workbench.editors.request.settings.managed.transport': 'Transport',
  'workbench.editors.request.settings.managed.transportSocketioDesc':
    'The session dials the WebSocket transport directly, skipping the HTTP long-polling handshake the official client starts with and upgrades from.',
  'workbench.editors.request.settings.managed.httpVersionGrpcDesc':
    'gRPC rides HTTP/2 only: TLS channels negotiate h2 through ALPN, plaintext channels speak h2 with prior knowledge.',
  'workbench.editors.request.settings.managed.connectionReuse': 'Connection reuse',
  'workbench.editors.request.settings.managed.onePerCall': 'One per call',
  'workbench.editors.request.settings.managed.connectionReuseGrpcDesc':
    'Every call opens its own HTTP/2 connection and closes it when the call ends; nothing is pooled or kept alive between calls, so a keepalive only runs while a call is open.',
  'workbench.editors.request.settings.managed.followRedirectsBrowserDesc':
    'The browser never follows a redirected handshake; a 3xx answer fails the connection. Run the session on the desktop app or server to follow redirects.',
  'workbench.editors.request.settings.managed.httpVersion': 'HTTP version',
  'workbench.editors.request.settings.managed.httpVersionDesc':
    'The browser negotiates HTTP/1.1, HTTP/2, or HTTP/3 per connection; the fetch API does not expose a version selector.',
  'workbench.editors.request.settings.managed.sslVerificationDesc':
    'Certificates are verified by browser policy. A request to a host with an invalid certificate fails; verification cannot be disabled per request.',
  'workbench.editors.request.settings.managed.followOriginalMethodDesc':
    'On a 301/302/303 redirect the browser switches non-GET methods to GET per the fetch spec. 307/308 always preserve the method.',
  'workbench.editors.request.settings.managed.followAuthHeaderDesc':
    'The browser strips the Authorization header when a redirect crosses to a different origin; this safety behavior is not overridable.',
  'workbench.editors.request.settings.managed.refererRedirect': 'Remove Referer header on redirect',
  'workbench.editors.request.settings.managed.refererRedirectDesc':
    'Referer handling across redirects follows the browser referrer policy for the extension context.',
  'workbench.editors.request.settings.managed.strictParser': 'Strict HTTP parser',
  'workbench.editors.request.settings.managed.strictParserBrowserDesc':
    'The browser network stack always rejects malformed response headers; there is no lenient mode.',
  'workbench.editors.request.settings.managed.strictParserNodeDesc':
    'The runtime’s HTTP parser rejects malformed response headers; there is no lenient mode.',
  'workbench.editors.request.settings.managed.encodeUrl': 'Encode URL automatically',
  'workbench.editors.request.settings.managed.encodeUrlDesc':
    'The URL path and query are percent-encoded by the URL parser before the request goes on the wire. Type already-encoded sequences to keep them verbatim.',
  'workbench.editors.request.settings.managed.cipherOrder': 'Server cipher suite order',
  'workbench.editors.request.settings.managed.cipherOrderDesc':
    'TLS cipher negotiation is owned by the browser; neither suite list nor order is configurable.',
  'workbench.editors.request.settings.managed.maxRedirectsDesc':
    'The fetch API caps the redirect chain at about 20 hops. A per-request cap is not implementable: manual redirect mode returns an opaque response with no headers to follow.',
  'workbench.editors.request.settings.managed.tlsVersions': 'TLS/SSL protocol versions',
  'workbench.editors.request.settings.managed.tlsVersionsDesc':
    'Enabled TLS protocol versions are fixed by the browser; per-request selection is not exposed.',
  'workbench.editors.request.settings.managed.referer': 'Referer header',
  'workbench.editors.request.settings.managed.refererDesc':
    'The runtime has no page context, so no Referer goes on the wire unless you add one as a header yourself.',
  'workbench.editors.request.settings.managed.scripts': 'Pre-request / post-response scripts',
  'workbench.editors.request.settings.managed.scriptsNotRun': 'Don’t run here',
  'workbench.editors.request.settings.managed.scriptsNotRunDesc':
    'The host answering this surface’s sends has no script runtime, so pre-request and post-response scripts are skipped and the response carries no script results.',
  'workbench.editors.request.settings.managed.scriptsSafeHereDesc':
    'Pre-request and post-response scripts run here, in this tab’s sandboxed Safe runtime: the oh.* script API only — no filesystem, no process access, no module loader. A browser tab has no Developer mode, and each run records the mode it executed under on the response.',
  'workbench.editors.request.settings.managed.scriptsSafeForwarded': 'Safe mode',
  'workbench.editors.request.settings.managed.scriptsSafeForwardedDesc':
    'This surface’s sends execute on the connected back-end, which runs pre-request and post-response scripts in its sandboxed Safe runtime: the oh.* script API only — no filesystem, no process access, no module loader. Forwarded sends never run in Developer mode, and each run records the mode it executed under on the response.',

  // ── Settings tab — script execution chooser (per-workspace,
  //    host-local — never syncs) ───────────────────────────────────────
  'workbench.editors.request.settings.scriptMode': 'Script execution',
  'workbench.editors.request.settings.scriptModeSummary':
    'How pre-request and post-response scripts in this workspace run on this device.',
  'workbench.editors.request.settings.scriptModeDescription':
    'The choice applies to every request in the workspace, stays on this device, and never syncs — each run records the mode it executed under on the response.',
  'workbench.editors.request.settings.scriptModeModesHeading': 'Modes',
  'workbench.editors.request.settings.scriptModeSafe': 'Safe mode',
  'workbench.editors.request.settings.scriptModeDeveloper': 'Developer mode',
  'workbench.editors.request.settings.scriptModeWarning':
    'Developer mode runs this workspace’s scripts with full system access — filesystem, processes, and network. Enable it only if you trust everyone who can edit this workspace’s scripts. Workflow steps and requests forwarded by other devices keep running in Safe mode.',

  // ── Request editor — script-mode tag (tab-bar chip + chooser popover;
  //    same per-workspace host-local slot as the Settings row) ─────────
  'workbench.editors.request.settings.scriptModeTagAria': 'Script execution: {mode}',
  'workbench.editors.request.settings.scriptModeRecommended': 'Recommended',
  'workbench.editors.request.settings.scriptModeSafeCard':
    'Scripts run in the app’s sandboxed script runtime — the oh.* script API only, with no filesystem or process access and no module loader.',
  'workbench.editors.request.settings.scriptModeDeveloperCard':
    'Scripts run in a full Node.js runtime — require, filesystem, processes, and network access.',
  'workbench.editors.request.settings.scriptModeDeveloperTrust':
    'Use only if you trust everyone who can edit this workspace’s scripts',
  'workbench.editors.request.settings.scriptModeScopeNote':
    'Applies to every request in this workspace, on this device only — the choice never syncs.',

  // ── Scripts tab — trust at arrival ─────────────────────────────────
  'workbench.editors.request.arrivalTrust.title': 'Not trusted on this device',
  'workbench.editors.request.arrivalTrust.collectionSentence':
    'Scripts in this collection do not run and its requests read no secret kept on this device until you trust it.',
  'workbench.editors.request.arrivalTrust.workspaceSentence':
    'Scripts in this workspace do not run and its requests read no secret kept on this device until you trust it; whatever its editors change later is trusted with it.',
  'workbench.editors.request.arrivalTrust.developerLine':
    'This workspace runs scripts in Developer mode: once trusted, these get full system access.',
  'workbench.editors.request.arrivalTrust.scriptsLabel': 'Scripts',
  'workbench.editors.request.arrivalTrust.scriptCountCollection': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} script in this collection, its folders and its requests',
      other: '{count} scripts in this collection, its folders and its requests',
    }),
  'workbench.editors.request.arrivalTrust.scriptCountWorkspace': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: "{count} script in this workspace's collections, folders and requests",
      other: "{count} scripts in this workspace's collections, folders and requests",
    }),
  'workbench.editors.request.arrivalTrust.scriptsNone': 'None',
  'workbench.editors.request.arrivalTrust.note': 'On this device only — the choice never syncs.',
  'workbench.editors.request.arrivalTrust.trustCollection': 'Trust this collection',
  'workbench.editors.request.arrivalTrust.trustWorkspace': 'Trust this workspace',
  'workbench.editors.request.arrivalTrust.failed': 'The choice could not be kept. Try again.',

  // ── Response strip — what a held send went without ─────────────────
  'workbench.editors.request.arrivalTrust.leftOutTag': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Not trusted · {count} script not run',
      other: 'Not trusted · {count} scripts not run',
    }),
  'workbench.editors.request.arrivalTrust.leftOutTagBare': 'Not trusted',
  'workbench.editors.request.arrivalTrust.titleSentBefore': 'Sent before it was trusted',
  'workbench.editors.request.arrivalTrust.leftOutTagSentBefore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Sent before trust · {count} script not run',
      other: 'Sent before trust · {count} scripts not run',
    }),
  'workbench.editors.request.arrivalTrust.leftOutTagSentBeforeBare': 'Sent before trust',
  'workbench.editors.request.arrivalTrust.leftOutSentence':
    "This request ran without its scripts and without this device's secrets: it was not trusted on this device.",
  'workbench.editors.request.arrivalTrust.notRun': 'Not run',
  'workbench.editors.request.arrivalTrust.notRead': 'Not read',
  'workbench.editors.request.arrivalTrust.oauthToken': 'OAuth 2.0 token',
  'workbench.editors.request.arrivalTrust.clientCertificate': 'Client certificate',
  'workbench.editors.request.arrivalTrust.proxyCredentials': 'Proxy credentials',
  'workbench.editors.request.arrivalTrust.trustThenTry': 'Trust it, then try again.',
  'workbench.editors.request.arrivalTrust.trustedNow': 'Trusted now: try again.',
  'workbench.editors.request.arrivalTrust.sendAgain': 'Send again',
  'workbench.editors.request.arrivalTrust.leftOutSentenceOpen':
    "This request is running without its scripts and without this device's secrets: it was not trusted on this device when it started.",
  'workbench.editors.request.arrivalTrust.trustThenStart': 'Trust it, then start it again.',
  'workbench.editors.request.arrivalTrust.trustedNowStart': 'Trusted now: start it again.',
  'workbench.editors.request.arrivalTrust.titleStartedBefore': 'Started before it was trusted',
  'workbench.editors.request.arrivalTrust.leftOutTagStartedBefore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Started before trust · {count} script not run',
      other: 'Started before trust · {count} scripts not run',
    }),
  'workbench.editors.request.arrivalTrust.leftOutTagStartedBeforeBare': 'Started before trust',

  // ── Settings tab — cookie jar row ──────────────────────────────────
  'workbench.editors.request.settings.jar.count': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} cookie in this workspace’s jar',
      other: '{count} cookies in this workspace’s jar',
    }),
  'workbench.editors.request.settings.jar.infoTitle': 'Cookie jar contents',
  'workbench.editors.request.settings.jar.infoSummary':
    'Cookies currently held by this workspace’s in-memory jar — stored by jar-enabled sends, attached to jar-enabled sends that match, and gone when the app quits. Values are session credentials and stay inside the app’s network runtime; only name, scope, and expiry are shown.',
  'workbench.editors.request.settings.jar.storedHeading': 'Stored cookies',
  'workbench.editors.request.settings.jar.clear': 'Clear',
  'workbench.editors.request.settings.jar.delete': 'Delete {name}',
  'workbench.editors.request.settings.jar.expires': 'expires {date}',
  'workbench.editors.request.settings.jar.session': 'session',
  'workbench.editors.request.settings.jar.httpsOnly': 'https only',

  // ── Response panel shell (status/duration/size VALUES stay raw —
  //    parity vocabulary and diagnostic measurement, plan §3) ─────────
  'workbench.editors.request.response.title': 'Response',
  'workbench.editors.request.response.clear': 'Clear',
  'workbench.editors.request.response.saveResponse': 'Save Response',
  'workbench.editors.request.response.createWorkflow': 'Create workflow',
  'workbench.editors.request.response.createWorkflowNew': 'Create new workflow',
  'workbench.editors.request.response.createWorkflowAttach': 'Attach to existing workflow',
  'workbench.editors.request.response.createWorkflowNeedsSave':
    'This request is unsaved — save it first to use it in a workflow',
  'workbench.editors.request.response.copyBody': 'Copy body',
  'workbench.editors.request.response.saveBodyToFile': 'Save body to file',
  'workbench.editors.request.response.saveBodyToFileTruncated': 'Save body to file (truncated — saves what was kept)',
  'workbench.editors.request.response.clearResponse': 'Clear response',
  'workbench.editors.request.response.moreActionsAria': 'More response actions',
  'workbench.editors.request.response.copied': 'Copied',
  // View-tab nouns are DevTools parity vocabulary — keyed for uniform
  // lookup, glossary-protected on translator handoff (S4 precedent).
  'workbench.editors.request.response.tab.body': 'Body',
  'workbench.editors.request.response.tab.headers': 'Headers ({count})',
  'workbench.editors.request.response.tab.cookies': 'Cookies ({count})',
  'workbench.editors.request.response.tab.assertions': 'Assertions',
  'workbench.editors.request.response.tab.assertionsFailed': 'Assertions ({count} failed)',
  'workbench.editors.request.response.tab.assertionsPassed': 'Assertions ({count} passed)',
  'workbench.editors.request.response.tab.console': 'Console ({count})',

  // ── Response meta strip (values raw; chip labels + popovers keyed) ──
  'workbench.editors.request.response.meta.kicker': 'Response meta',
  'workbench.editors.request.response.meta.timingTitle': 'Timing',
  'workbench.editors.request.response.meta.timingSummary': 'Measured around the fetch call: {duration}.',
  'workbench.editors.request.response.meta.timingNoEntry':
    'The platform recorded no resource-timing entry for this request, so no phase breakdown is available.',
  'workbench.editors.request.response.meta.timingTotalOnly':
    'Network total {duration}. The server did not expose timing detail to this cross-origin request (no Timing-Allow-Origin header), so the DNS / connect / TTFB / download phases are hidden.',
  // Phase-ladder labels — devtools waterfall parity vocabulary,
  // glossary-protected on translator handoff.
  'workbench.editors.request.response.meta.phase.redirect': 'Redirects',
  'workbench.editors.request.response.meta.phase.stalled': 'Stalled',
  'workbench.editors.request.response.meta.phase.dns': 'DNS lookup',
  'workbench.editors.request.response.meta.phase.connect': 'TCP connect',
  'workbench.editors.request.response.meta.phase.tls': 'TLS handshake',
  'workbench.editors.request.response.meta.phase.waiting': 'Waiting (TTFB)',
  'workbench.editors.request.response.meta.phase.download': 'Content download',
  'workbench.editors.request.response.meta.totalNetwork': 'Total (network)',
  'workbench.editors.request.response.meta.noteNodePhaseLegs':
    'DNS, connect, and TLS are not observable per send from the app’s network runtime — they are included in Waiting.',
  'workbench.editors.request.response.meta.sizeTitle': 'Size',
  'workbench.editors.request.response.meta.sizeSummary': 'Bytes in each direction of this exchange.',
  'workbench.editors.request.response.meta.responseSize': 'Response Size',
  'workbench.editors.request.response.meta.requestSize': 'Request Size',
  'workbench.editors.request.response.meta.rowHeaders': 'Headers',
  'workbench.editors.request.response.meta.rowBody': 'Body',
  'workbench.editors.request.response.meta.rowCompressed': 'Compressed',
  'workbench.editors.request.response.meta.rowTransferred': 'Transferred',
  'workbench.editors.request.response.meta.noteHeaderBytes':
    'Header bytes as visible — HTTP/2+ compresses them on the wire.',
  'workbench.editors.request.response.meta.noteRequestHeaders':
    'Request headers count only what this send set; the browser adds its own (Host, User-Agent, …).',
  'workbench.editors.request.response.meta.noteRequestHeadersNode':
    'Request headers count only what this send set; the runtime adds its own (Host, Accept-Encoding, …).',
  'workbench.editors.request.response.meta.noteTruncatedAtCap':
    'Body truncated at the {cap} response size limit; the full size is counted.',
  'workbench.editors.request.response.meta.noteTruncated': 'Body view truncated; the full size is counted.',
  'workbench.editors.request.response.meta.noteBodyApproximate':
    'Request body size is approximate — the multipart boundary is browser-generated.',
  'workbench.editors.request.response.meta.noteWireHidden':
    'Wire sizes (compressed, transferred) hidden: the server sent no Timing-Allow-Origin.',
  'workbench.editors.request.response.meta.networkTitle': 'Network',
  'workbench.editors.request.response.meta.networkSummary': 'Connection-level facts for this exchange.',
  'workbench.editors.request.response.meta.httpVersion': 'HTTP Version',
  'workbench.editors.request.response.meta.localAddress': 'Local Address',
  'workbench.editors.request.response.meta.remoteAddress': 'Remote Address',
  'workbench.editors.request.response.meta.noteVersionHiddenNode':
    'HTTP version hidden: the negotiated protocol was not observable for this send (proxied sends negotiate inside the tunnel).',
  'workbench.editors.request.response.meta.noteVersionHiddenBrowser':
    'HTTP version hidden: the platform recorded no timing entry for this request.',
  'workbench.editors.request.response.meta.noteNoIp':
    'Remote address unavailable: the wire capture saw nothing for this fetch.',
  'workbench.editors.request.response.meta.tlsProtocol': 'TLS Protocol',
  'workbench.editors.request.response.meta.tlsCipher': 'Cipher Name',
  'workbench.editors.request.response.meta.tlsCertificate': 'Certificate CN',
  'workbench.editors.request.response.meta.tlsIssuer': 'Issuer CN',
  'workbench.editors.request.response.meta.tlsValidUntil': 'Valid Until',
  'workbench.editors.request.response.meta.tlsUnverifiedVerdict': 'Certificate not verified ({code})',
  'workbench.editors.request.response.meta.trustPinned': 'Certificate pinned on this device — send again to verify.',
  'workbench.editors.request.response.meta.noteNoTls':
    'Local address, TLS and certificate details are not exposed to extension code on Chromium.',
  'workbench.editors.request.response.meta.tlsSelfSigned': 'Self-signed certificate',
  'workbench.editors.request.response.meta.tlsUnverified': 'Certificate not verified',
  'workbench.editors.request.response.meta.tlsFloorLowered': 'TLS floor lowered',
  'workbench.editors.request.response.meta.tlsFloorLoweredSummary':
    'This request was sent with its minimum TLS version set below 1.2 in its Settings, so the connection was allowed to negotiate TLS 1.0 or 1.1 — protocol versions with known weaknesses that runtimes disable by default.',
  'workbench.editors.request.response.meta.authForwarded': 'Authorization forwarded',
  'workbench.editors.request.response.meta.authForwardedSummary':
    'A redirect took this request to a different origin, and its Settings keep the Authorization header across origins — so the credentials were re-sent to the new host. Normally the header is dropped when a redirect leaves the original origin.',
  'workbench.editors.request.response.meta.authTitle': 'Authorization',
  'workbench.editors.request.response.meta.authSummaryRequest': 'Sent with the request’s own {type} configuration.',
  'workbench.editors.request.response.meta.authSummaryInherited': '{type} — inherited from {source}.',
  'workbench.editors.request.response.meta.authSummaryNone':
    'Sent without authorization — nothing is set above the request.',
  'workbench.editors.request.response.meta.authDangling':
    'The entry the request picked no longer exists — the default applied instead.',
  // The Inherited settings tag — the knobs the run took from the
  // levels above the request, each listed against its source.
  'workbench.editors.request.response.meta.inheritedSettingsTag': 'Inherited settings · {count}',
  'workbench.editors.request.response.meta.inheritedSettingsTitle': 'Inherited settings',
  'workbench.editors.request.response.meta.inheritedSettingsSummary':
    'Settings the run took from the collection or folder above the request — resolved the way its Settings tab shows them, the request’s own values winning over the chain.',
  'workbench.editors.request.response.meta.inheritedSettingsHeading': 'Setting · source',
  'workbench.editors.request.response.meta.sentAsWrittenTag': 'Sent as written · {count}',
  'workbench.editors.request.response.meta.sentAsWrittenTitle': 'Sent as written',
  'workbench.editors.request.response.meta.sentAsWrittenSummary':
    'Nothing answered these, so they went on the wire exactly as typed — a reference without a scope, or a path parameter without a value. Set each one where the hint says, then send again.',
  'workbench.editors.request.response.meta.sentAsWrittenHeading': 'Reference · how to resolve it',
  'workbench.editors.request.response.meta.scriptsTag': 'Scripts · {count}',
  'workbench.editors.request.response.meta.scriptsTitle': 'Script chain',
  'workbench.editors.request.response.meta.scriptsSummary':
    'Every level of the chain ran and succeeded — the collection’s and folder’s scripts ahead of the request’s own, pre-request and post-response alike. Recorded from what the run actually did.',
  'workbench.editors.request.response.meta.scriptsSummaryFailed':
    'A level of the chain failed — the rows below name which one and why.',
  'workbench.editors.request.response.meta.scriptsLevelRequest': 'Request',
  'workbench.editors.request.response.meta.scriptsDuration': '{ms} ms',
  'workbench.editors.request.response.meta.executedOnTag': 'Sent from {name}',
  'workbench.editors.request.response.meta.executedOnTitle': 'Executed on the connected back-end',
  'workbench.editors.request.response.meta.executedOnSummary':
    'This request was sent by "{name}" — the back-end this surface is connected to — not from this device. The target server saw that machine’s IP address and network location, so geo- or IP-based behavior reflects where the back-end runs. Recorded on this run by the host that executed it.',
  'workbench.editors.request.response.meta.cookieJar': 'Cookie jar',
  'workbench.editors.request.response.meta.cookieJarSummary':
    'This request used the workspace’s in-memory cookie jar: matching stored cookies were attached automatically, and Set-Cookie responses were kept for later jar-enabled sends.',
  'workbench.editors.request.response.meta.jarAttachedLabel': 'Attached to the first request',
  'workbench.editors.request.response.meta.jarAttachedNone':
    'Nothing — no stored cookie matched, or a Cookie header set on the request won.',
  'workbench.editors.request.response.meta.jarStoredLabel': 'Stored from Set-Cookie responses',
  'workbench.editors.request.response.meta.jarStoredNone': 'Nothing — no response set a cookie.',
  'workbench.editors.request.response.meta.proxyTag': 'Proxied',
  'workbench.editors.request.response.meta.proxyTitle': 'Proxy route',
  'workbench.editors.request.response.meta.proxySummaryRequest':
    'This run tunneled through the proxy set in its own request settings — recorded from what the send actually did.',
  'workbench.editors.request.response.meta.proxySummarySystem':
    'This run tunneled through the proxy the executing device’s system names — recorded from what the run actually did, never a live settings read.',
  'workbench.editors.request.response.meta.proxyRowUrl': 'Proxy',
  'workbench.editors.request.response.meta.proxyRowSource': 'Decided by',
  'workbench.editors.request.response.meta.proxySourceRequest': 'Request settings',
  'workbench.editors.request.response.meta.proxySourceDevice': 'Device proxy settings',
  'workbench.editors.request.response.meta.proxySourceEnv': 'Environment variables',
  'workbench.editors.request.response.meta.proxySourceSystem': 'System proxy settings',
  'workbench.editors.request.response.meta.proxySourceManual': 'Manual proxy configuration',
  'workbench.editors.request.response.meta.proxySourcePac': 'PAC script',
  'workbench.editors.request.response.meta.proxyStandDownTag': 'Proxy bypassed',
  'workbench.editors.request.response.meta.proxyStandDownTitle': 'System proxy stood down',
  'workbench.editors.request.response.meta.proxyStandDownUnixSocket':
    'The system names a proxy, but this run targets a local socket a proxy tunnel can’t dial — it proceeded direct.',
  'workbench.editors.request.response.meta.proxyStandDownResolveToAddress':
    'The system names a proxy, but this run pins its own address resolution, which a proxy would override — it proceeded direct.',
  'workbench.editors.request.response.meta.proxyStandDownHttpVersion3':
    'The system names a proxy, but this run is pinned to HTTP/3, which dials its own QUIC path — it proceeded direct.',
  'workbench.editors.request.response.meta.redirects': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} redirect', other: '{count} redirects' }),
  'workbench.editors.request.response.meta.redirectsTitle': 'Redirect chain',
  'workbench.editors.request.response.meta.redirectsSummary':
    'The hops this request followed before the final response — each one shows the request that was sent and the redirect it answered with, recorded when the send ran.',
  'workbench.editors.request.response.meta.redirectMethodChanged': 'Method changed to {method} for the next request',
  'workbench.editors.request.response.meta.redirectAuthStripped':
    'Authorization header dropped — the next request crossed to a different origin',
  'workbench.editors.request.response.meta.redirectAuthForwarded':
    'Authorization header re-sent across origins — kept by this request’s Settings',
  'workbench.editors.request.response.meta.redirectFinal': 'Final response',
  'workbench.editors.request.response.meta.streamedEnd': 'Stream ended',
  'workbench.editors.request.response.meta.streamedStop': 'Stopped',
  'workbench.editors.request.response.meta.streamedCap': 'Stream capped',
  'workbench.editors.request.response.meta.streamedTimeout': 'Timed out mid-stream',
  'workbench.editors.request.response.meta.streamedError': 'Stream failed',
  'workbench.editors.request.response.meta.streamedEndSummary':
    'This response streamed in live until the server closed the stream. The body below is the complete capture.',
  'workbench.editors.request.response.meta.streamedPartialSummary':
    'The response was still streaming when the exchange ended, so the body below is the partial capture up to that point — everything that arrived was kept.',
  'workbench.editors.request.response.streamReceiving': 'Receiving stream — {size}',

  // ── SSE event list (event names like `message`/`comment` are wire
  //    grammar terms and stay untranslated) ────────────────────────────
  'workbench.editors.request.response.sse.connected': 'Connected to {url}',
  'workbench.editors.request.response.sse.closed': 'Connection closed',
  'workbench.editors.request.response.sse.stopped': 'Connection stopped',
  'workbench.editors.request.response.sse.capped': 'Capture capped — the body limit was reached',
  'workbench.editors.request.response.sse.timedOut': 'Connection timed out',
  'workbench.editors.request.response.sse.failed': 'Connection failed',
  'workbench.editors.request.response.sse.searchEvents': 'Search events',
  'workbench.editors.request.response.sse.noMatches': 'No events match.',
  'workbench.editors.request.response.sse.waiting': 'Waiting for events…',
  'workbench.editors.request.response.sse.eventCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} event', other: '{count} events' }),
  'workbench.editors.request.response.sse.clearEvents': 'Clear events (display only)',
  'workbench.editors.request.response.sse.newEvents': 'New events',
  'workbench.editors.request.response.sse.sortOrder': 'Sort order',
  'workbench.editors.request.response.sse.newestFirst': 'Newest first',
  'workbench.editors.request.response.sse.oldestFirst': 'Oldest first',
  'workbench.editors.request.response.sse.groupByName': 'Group by event name',
  'workbench.editors.request.response.sse.rowsPerGroup': 'Rows per group',
  'workbench.editors.request.response.sse.noLimit': 'No limit',
  'workbench.editors.request.response.sse.infoId': 'ID',
  'workbench.editors.request.response.sse.infoSize': 'Size',
  'workbench.editors.request.response.sse.infoRetry': 'Retry',
  'workbench.editors.request.response.sse.eventInfoAria': 'Event details',
  'workbench.editors.request.response.sse.copyEvent': 'Copy event',
  'workbench.editors.request.response.sse.filterAllEvents': 'All events',
  'workbench.editors.request.response.sse.filterLifecycle': 'Lifecycle only',
  'workbench.editors.request.response.sse.eventFilter': 'Event filter',
  'workbench.editors.request.response.sse.eventCountFiltered': '{shown} of {total} events',
  'workbench.editors.request.response.sse.nameFilterAll': 'All event names',
  'workbench.editors.request.response.sse.sortBy': 'Sort by',
  'workbench.editors.request.response.sse.view': 'View',
  'workbench.editors.request.response.sse.viewTooltip': 'Display options',
  'workbench.editors.request.response.sse.viewGroup': 'Group',
  'workbench.editors.request.response.sse.clear': 'Clear',

  // ── Response body view (filter syntax + format examples stay raw) ──
  'workbench.editors.request.response.body.truncatedNotice': 'Response truncated at {cap} (original {size}).',
  'workbench.editors.request.response.body.increaseLimit': 'Increase limit',
  'workbench.editors.request.response.body.limitHint': 'The limit is adjustable in the API Requests settings.',
  'workbench.editors.request.response.body.viewPickerAria': 'Body view',
  'workbench.editors.request.response.body.preview': 'Preview',
  'workbench.editors.request.response.body.wrapLines': 'Wrap lines',
  'workbench.editors.request.response.body.unwrapLines': 'Unwrap lines',
  'workbench.editors.request.response.body.renderAnsi': 'Render ANSI colors',
  'workbench.editors.request.response.body.plainAnsi': 'Show plain text',
  'workbench.editors.request.response.body.filterJsonPathTooltip': 'Filter body (JSONPath)',
  'workbench.editors.request.response.body.filterXPathTooltip': 'Filter body (XPath)',
  'workbench.editors.request.response.body.filterMetricsTooltip': 'Filter body (metric families)',
  'workbench.editors.request.response.body.filterAria': 'Filter body',
  'workbench.editors.request.response.body.filterLabel': 'Filter',
  'workbench.editors.request.response.body.ansiLabel': 'ANSI',
  'workbench.editors.request.response.body.invalidJsonPath': 'Invalid JSONPath expression.',
  'workbench.editors.request.response.body.invalidXPath': 'Invalid XPath expression, or the document does not parse.',
  'workbench.editors.request.response.body.invalidMetricsFilter': 'Invalid metric selector.',
  'workbench.editors.request.response.body.noMatches': 'No matches for this path.',
  'workbench.editors.request.response.body.showingLastMatch': 'Showing the last match.',
  'workbench.editors.request.response.body.hexCapNotice': 'Hex view shows the first {shown} of {total}.',
  'workbench.editors.spec.tab': 'Spec',
  'workbench.editors.spec.noSpecs': 'No {format} spec in this workspace yet.',
  'workbench.editors.spec.goToSpecs': 'Go to Specs',
  'workbench.editors.timelineViewer.format': 'Message view',
  'workbench.editors.request.response.body.previewIframeTitle': 'Response preview',
  'workbench.editors.request.response.body.pdfPreviewIframeTitle': 'PDF preview',
  'workbench.editors.request.response.body.imagePreviewAlt': 'Response image',
  'workbench.editors.request.response.body.imagePreviewFailed':
    'The image data does not decode — see the Hex view for the raw bytes.',
  'workbench.editors.request.response.body.mediaPreviewAria': 'Media preview',
  'workbench.editors.request.response.body.mediaPreviewFailed':
    'The media data does not decode — see the Hex view for the raw bytes.',
  'workbench.editors.request.response.body.requestBodyOmittedNotice':
    'Request body not sent — the browser cannot attach a body to GET or HEAD requests.',
  'workbench.editors.request.response.body.duplicateJsonKeysNotice':
    'Duplicate JSON keys — the last value is shown: {keys}',
  'workbench.editors.request.response.body.partialJsonNotice':
    'Truncated body — Preview and filter show only the values captured completely.',
  'workbench.editors.request.response.body.schemalessDecodeNotice':
    'Schema-less decode (best effort) — field numbers shown; nesting and text are inferred from the wire bytes.',

  // ── Response headers view ──────────────────────────────────────────
  'workbench.editors.request.response.headers.name': 'Name',
  'workbench.editors.request.response.headers.value': 'Value',
  'workbench.editors.request.response.headers.filterPlaceholder': 'Filter headers',
  'workbench.editors.request.response.headers.copyAll': 'Copy all headers',
  'workbench.editors.request.response.headers.copyAria': 'Copy {name}',
  'workbench.editors.request.response.headers.copyTitle': 'Copy header',
  'workbench.editors.request.response.headers.empty': 'No headers',
  'workbench.editors.request.response.headers.noMatch': 'No headers match “{query}”',
  'workbench.editors.request.response.headers.trailers': 'Trailers',

  // ── Response cookies view (Set-Cookie attribute column names stay
  //    raw wire vocabulary: Domain / Path / Expires / HttpOnly /
  //    Secure / SameSite) ─────────────────────────────────────────────
  'workbench.editors.request.response.cookies.name': 'Name',
  'workbench.editors.request.response.cookies.value': 'Value',
  'workbench.editors.request.response.cookies.copyAria': 'Copy Set-Cookie for {name}',
  'workbench.editors.request.response.cookies.copyTitle': 'Copy Set-Cookie line',
  'workbench.editors.request.response.cookies.noteCredentialsInclude':
    'This request ran with credentials included, so the browser may have stored these cookies (subject to each cookie’s own attributes) and will send them on future credentialed requests.',
  'workbench.editors.request.response.cookies.noteCredentialsOmit':
    'The server sent these cookies, but this request ran with credentials omitted (the default), so the browser discarded them — nothing was stored.',
  'workbench.editors.request.response.cookies.noteJarOff':
    'These cookies were not stored — this request ran without the cookie jar (the default), or the jar accepted none of them.',
  'workbench.editors.request.response.cookies.noteJarStored':
    'This request ran with the cookie jar on, which stored {names} in the workspace’s in-memory jar for future jar-enabled requests.',
  'workbench.editors.request.response.cookies.noteJarStoredMidChain':
    'This request ran with the cookie jar on, which stored {names} in the workspace’s in-memory jar for future jar-enabled requests. Some were set on intermediate redirect hops, so their Set-Cookie lines are not listed here — only the final response’s headers are.',

  // ── Response assertions / console views (log levels + script output
  //    stay raw; assertion durations are diagnostic timing — exempt) ──
  'workbench.editors.request.response.assertions.pass': 'PASS',
  'workbench.editors.request.response.assertions.fail': 'FAIL',
  'workbench.editors.request.response.console.preRequest': 'Before request',
  'workbench.editors.request.response.console.postResponse': 'After response',

  // ── Response empty / error states (executor error text stays raw) ──
  'workbench.editors.request.response.empty.sending': 'Sending request…',
  'workbench.editors.request.response.empty.prompt': 'Send the request to see the response here.',
  'workbench.editors.request.response.error.title': 'Could not send request',
  'workbench.editors.request.response.error.openInTab': 'Open in new tab',
  'workbench.editors.request.response.error.trust.title': 'Trust the certificate {origin} presented',
  'workbench.editors.request.response.error.trust.probing': 'Reading the certificate the server presents…',
  'workbench.editors.request.response.error.trust.probeFailed': 'Could not read the server’s certificate: {message}',
  'workbench.editors.request.response.error.trust.retryProbe': 'Try again',
  'workbench.editors.request.response.error.trust.failure': 'Failure',
  'workbench.editors.request.response.error.trust.noAnchor':
    'The server does not present its root certificate, so nothing here can be pinned. Add the issuing CA under Settings › API Requests › TLS.',
  'workbench.editors.request.response.error.trust.trustOnDevice': 'Trust on this device',
  'workbench.editors.request.response.error.trust.addToWorkspace': 'Add to workspace',
  'workbench.editors.request.response.error.certSteps.summary':
    'Local dev servers usually run with a self-signed certificate, which you need to accept.',
  'workbench.editors.request.response.error.certSteps.step1': 'Open the URL in a new tab',
  'workbench.editors.request.response.error.certSteps.step2': 'Accept the certificate warning',
  'workbench.editors.request.response.error.certSteps.step2DetailChromium': 'Advanced → Proceed (unsafe)',
  'workbench.editors.request.response.error.certSteps.step2DetailFirefox': 'Advanced… → Accept the Risk and Continue',
  'workbench.editors.request.response.error.certSteps.step3': 'Send the request again',
  'workbench.editors.request.response.error.certSteps.glyphNewTab': 'new tab',
  'workbench.editors.request.response.error.certSteps.glyphAdvanced': 'Advanced',
  'workbench.editors.request.response.error.certSteps.glyphSend': '▶ Send',
  'workbench.editors.request.response.error.certSteps.glyphProceedChromium': 'Proceed (unsafe)',
  'workbench.editors.request.response.error.certSteps.glyphProceedFirefox': 'Accept the Risk and Continue',
} as const satisfies Catalog;
