/**
 * Canonical top-level field ordering for every persisted entity.
 *
 * Matches invariant #6 — metadata top, payload nested — from
 * the v5 foundation plan §Phase 0. The codec serializes known
 * fields in this order; unknown keys (preserve-unknown, invariant #4)
 * retain their original position beneath the known block.
 */

export const WORKSPACE_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'order',
  'defaultEnvironmentId',
] as const;

export const COLLECTION_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'order',
  'pinnedEnvironmentIds',
  'defaultEnvironmentId',
  'auth',
  'defaultAuthUid',
  'auths',
  'settings',
  'specLink',
  'variables',
] as const;

export const FOLDER_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'order',
  'auth',
  'defaultAuthUid',
  'auths',
  'settings',
] as const;

/**
 * Rule entries — shared across all 8 variants. Each variant carries its
 * own `type` literal + type-specific `action`, but the base fields
 * always serialize in this order.
 */
export const RULE_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'type',
  'enabled',
  'published',
  'conditions',
  'action',
] as const;

export const TEMPLATE_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'ruleType',
  'icon',
  'description',
  'includes',
  'conditions',
  'formValues',
  'createdAt',
  'updatedAt',
] as const;

/**
 * Spec manifest (`spec.yaml`): identity + scalar metadata, then the
 * file catalog. Source text never serializes into the manifest — each
 * `files[]` row's content fans out into its own verbatim sibling file
 * (see `spec.ts`).
 */
export const SPEC_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'format',
  'rootFileUid',
  'files',
] as const;

export const WORKSPACE_VARIABLES_FIELD_ORDER = ['schemaVersion', 'variables'] as const;

export const VAULT_FIELD_ORDER = ['schemaVersion', 'secrets'] as const;

export const TRUSTED_ROOTS_FIELD_ORDER = ['schemaVersion', 'roots'] as const;

export const ENVIRONMENT_FIELD_ORDER = ['schemaVersion', 'uid', 'name', 'variables'] as const;

export const REQUEST_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'method',
  'url',
  'headers',
  'params',
  'pathParams',
  'auth',
  'specLink',
  'credentialsMode',
  'followRedirects',
  'sslVerification',
  'tlsMinVersion',
  'tlsMaxVersion',
  'tlsCipherSuites',
  'sniServerName',
  'httpVersion',
  'resolveToAddress',
  'clientCertificateRef',
  'proxyMode',
  'proxyUrl',
  'proxyCredentialRef',
  'unixSocketPath',
  'cookieJar',
  'timeoutMs',
  'maxResponseBytes',
  'maxRedirects',
  'followOriginalHttpMethod',
  'followAuthorizationHeader',
  'body',
] as const;

/**
 * gRPC request manifest (`grpc.yaml`): identity + target + method +
 * metadata + spec binding. The message text never serializes into the
 * manifest — it fans out into the `message.json` sibling (see
 * `grpc-request.ts`).
 */
export const GRPC_REQUEST_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'url',
  'tls',
  'authority',
  'method',
  'metadata',
  'auth',
  'specLink',
  'unixSocketPath',
  'resolveToAddress',
  'proxyMode',
  'proxyUrl',
  'proxyCredentialRef',
  'timeoutMs',
  'maxResponseBytes',
  'keepaliveIntervalMs',
  'keepaliveTimeoutMs',
  'sslVerification',
  'clientCertificateRef',
  'tlsMinVersion',
  'tlsMaxVersion',
  'tlsCipherSuites',
  'sniServerName',
] as const;

/**
 * WebSocket request manifest (`websocket.yaml`): identity + target +
 * flavor + rows + spec binding. The compose draft never serializes
 * into the manifest — it fans out into the format-matched message
 * sibling (see `websocket-request.ts`).
 */
export const WEBSOCKET_REQUEST_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'url',
  'flavor',
  'namespace',
  'handshakePath',
  'socketioProtocol',
  'ackTimeoutMs',
  'subprotocols',
  'headers',
  'params',
  'auth',
  'events',
  'savedMessages',
  'eventName',
  'ackEnabled',
  'messageFormat',
  'binaryEncoding',
  'specLink',
  'unixSocketPath',
  'resolveToAddress',
  'proxyMode',
  'proxyUrl',
  'proxyCredentialRef',
  'timeoutMs',
  'maxMessageBytes',
  'followRedirects',
  'maxRedirects',
  'autoReconnect',
  'reconnectPeriodMs',
  'reconnectMaxAttempts',
  'reconnectBackoff',
  'idleTimeoutMs',
  'heartbeatMessage',
  'heartbeatIntervalMs',
  'sslVerification',
  'clientCertificateRef',
  'tlsMinVersion',
  'tlsMaxVersion',
  'tlsCipherSuites',
  'sniServerName',
] as const;

/**
 * MQTT request manifest (`mqtt.yaml`): identity + target + version
 * knob + publish-compose scalars + rows + will + spec binding +
 * connect knobs. The compose payload never serializes into the
 * manifest — it fans out into the format-matched payload sibling
 * (see `mqtt-request.ts`).
 */
export const MQTT_REQUEST_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'url',
  'protocolVersion',
  'topic',
  'payloadFormat',
  'qos',
  'retain',
  'publishProperties',
  'topics',
  'savedMessages',
  'userProperties',
  'auth',
  'lastWill',
  'specLink',
  'clientId',
  'cleanStart',
  'sessionExpiryInterval',
  'keepAlive',
  'receiveMaximum',
  'maximumPacketSize',
  'topicAliasMaximum',
  'requestResponseInformation',
  'requestProblemInformation',
  'resolveToAddress',
  'proxyMode',
  'proxyUrl',
  'proxyCredentialRef',
  'timeoutMs',
  'sslVerification',
  'clientCertificateRef',
  'tlsMinVersion',
  'tlsMaxVersion',
  'tlsCipherSuites',
  'sniServerName',
  'alpnProtocol',
] as const;

/**
 * GraphQL request manifest (`graphql.yaml`): identity + endpoint +
 * the operation pick + header rows + auth + spec binding + the HTTP
 * settings knobs in the HTTP request's own order. The document, the
 * variables and the script pair never serialize into the manifest —
 * they fan out into `query.graphql` / `variables.json` /
 * `pre-request.js` / `post-response.js` (see `graphql-request.ts`).
 */
export const GRAPHQL_REQUEST_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'url',
  'operationName',
  'headers',
  'auth',
  'specLink',
  'credentialsMode',
  'followRedirects',
  'sslVerification',
  'tlsMinVersion',
  'tlsMaxVersion',
  'tlsCipherSuites',
  'sniServerName',
  'httpVersion',
  'resolveToAddress',
  'clientCertificateRef',
  'proxyMode',
  'proxyUrl',
  'proxyCredentialRef',
  'unixSocketPath',
  'cookieJar',
  'timeoutMs',
  'maxResponseBytes',
  'maxRedirects',
  'followOriginalHttpMethod',
  'followAuthorizationHeader',
] as const;

/**
 * `path` is excluded from persisted YAML on purpose — it's the folder
 * name on disk (slug-uid), derivable from the filesystem. The runtime
 * Rule / Collection / Request value carries `path`; the codec strips it
 * on serialize and re-populates it on parse (the caller tells the codec
 * what path the document came from).
 */
export const RUNTIME_ONLY_FIELDS = ['path', 'pathSegment'] as const;

/**
 * Live Workflow manifest (`workflow.yaml`): metadata top, payload nested.
 * `steps` is a structured array — the codec carries it inline rather
 * than splitting each step into its own sibling file (kept simple for
 * v1; the typical workflow has 1–5 steps).
 *
 * Phase I — `parallelExecution` reserved field is serialized AFTER
 * `enabled` and BEFORE `refresh` so the orchestration flags cluster
 * together visually. Within each `WorkflowStep`, the step-level field
 * order is controlled by valibot's shape output and codec round-trip
 * preserves insertion; we don't re-order nested step fields.
 */
export const LIVE_WORKFLOW_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'enabled',
  'published',
  'parallelExecution',
  'waitBetweenCallsMs',
  'refresh',
  'steps',
] as const;

/**
 * Live Variable manifest (`variable.yaml`): thin binding to one
 * workflow step capture.
 */
export const LIVE_VARIABLE_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'description',
  'enabled',
  'published',
  'workflowUid',
  'stepId',
  'captureName',
  'requireFreshOnRuleBuild',
  'manualOverride',
] as const;

/**
 * Mock manifest (`mock.yaml`): identity, the address and who may call,
 * then the routes — carried inline with their answers (see `mock.ts`).
 */
export const MOCK_FIELD_ORDER = [
  'schemaVersion',
  'uid',
  'name',
  'key',
  'port',
  'allowedOrigins',
  'callerKey',
  'routes',
] as const;
