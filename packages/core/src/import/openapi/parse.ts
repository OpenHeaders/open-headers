import * as v from 'valibot';
import { parse as parseYaml, YAMLParseError } from 'yaml';
import {
  OPENAPI_WHOLE_QUERY_PLACE,
  type OpenApiBodyRule,
  type OpenApiExampleFault,
  type OpenApiParameterBodyFault,
  type OpenApiWholeQueryFault,
  openApiBodyParameter,
  openApiBodyRule,
  openApiContentTypesListed,
  openApiExampleFaults,
  openApiExampleValue,
  openApiParameterBody,
  openApiParameterBodyFaults,
  openApiResponseContent,
  openApiValueSchema,
  openApiWholeQuery,
  openApiWholeQueryFaults,
} from '../../openapi-bodies';
import {
  OPENAPI_ADDITIONAL_OPERATIONS,
  type OpenApiOperationRule,
  openApiOperationPlaces,
  openApiOperationRule,
} from '../../openapi-operations';
import { openApiPartRule } from '../../openapi-parts';
import {
  type OpenApiServerFault,
  type OpenApiServerRule,
  type OpenApiServers,
  openApiServerNamesWritten,
  openApiServerRule,
  openApiServers,
} from '../../openapi-servers';
import { openApiSignInRule } from '../../openapi-sign-in';
import {
  type OpenApiTagFault,
  type OpenApiTags,
  openApiGroupingTag,
  openApiTagGroupedUnder,
  openApiTagRule,
  openApiTags,
  openApiTagsWritten,
} from '../../openapi-tags';
import { HttpMethodSchema } from '../../schemas/request';
import { numberedSpecVersion } from '../../spec-version';
import type { AuthConfig, PathParam, QueryParam, RequestHeader } from '../../types/request';
import { parsePathParamNames } from '../../utils/url';
import { generateUid } from '../../utils/workspace';
import type { CurlRequest } from '../curl';
import { isRecord } from '../data-scan/json';
import { createReport, type ImportReport, recordDrop, recordTransform } from '../report';
import { readOperationAddress, readRootAddress } from './address';
import { buildOpenApiBody, contentPlace, type OpenApiBodyRead, parametersPlace } from './body';
import { type ResolvedSpecGenerationChoices, resolveSpecGenerationChoices } from './choices';
import { readDocumentedResponses } from './documented';
import { buildResponseExamples } from './examples';
import { buildWholeQueryRows } from './query';
import { createRefResolver, type RefResolver, refDropReason } from './ref';
import { buildSecuritySchemes, resolveSecurityRequirements, type SecuritySchemeTable } from './security';
import type {
  OpenApiCollectionVariable,
  OpenApiDocumentFault,
  OpenApiOperation,
  OpenApiParameter,
  OpenApiParsedFolder,
  OpenApiParsedRequest,
  OpenApiParseOptions,
  OpenApiParseResult,
  OpenApiServer,
  OpenApiSpecFormat,
} from './types';
import { OpenApiParseError } from './types';
import { openApiExamplesWritten, openApiParameterListsWritten } from './written';

/**
 * Path of the schema-only-responses aggregate drop. Exported so
 * report consumers presenting document quality (the spec editor's
 * validation strip) can tell this authoring note — response
 * documentation exists but carries no concrete example to mint —
 * apart from drops that mean generated output loses content.
 */
export const SCHEMA_ONLY_RESPONSES_DROP_PATH = 'paths[operations with schema-only responses]';

// ── Entry point ────────────────────────────────────────────────────

/**
 * Parse an OpenAPI document (JSON or YAML) — a 3.x one, or a 2.0 one,
 * each read by its own version's rules — into one collection of
 * requests: `servers[0]` becomes the `{{baseUrl}}` collection
 * variable — the others are said by the names they go by
 * (`openapi-servers`); the address of a document that lists no servers
 * is its host, its base path and its first scheme (`address.ts`) —
 * `paths` × operations become requests — the operations a
 * path item writes by the version the document declares
 * (`openapi-operations`), `QUERY` and any other method a request can
 * carry among them — the first tag an operation names that lists
 * operations becomes its folder, under the folders of that tag's
 * parents (`openapi-tags`), and path templating (`{id}`) rewrites to
 * the `:id` path
 * parameter segment with its `in: path` declaration as the request's
 * row. Bodies import per media type (`body.ts`), security
 * schemes map onto AuthConfig arms with document-level security
 * landing as the collection's default auth (`security.ts`), and
 * documented responses mint Response Example payloads under
 * `options.responseExamples` (`examples.ts`). An example gives a body,
 * a row and a response its one value, by the version the document
 * declares (`openapi-bodies`); so is a body that is a sequence of JSON
 * texts a text body of them, and a parameter that is the whole query
 * string the request's query rows (`query.ts`); and a content type
 * written as a reference to a reusable one is read through it wherever
 * one is picked (`body.ts`). An operation that says its body among
 * its parameters, and a response that says its own of itself, are read
 * in the same form (`openapi-bodies`); a security scheme that says its
 * type and its flow the older way likewise (`openapi-sign-in`), from
 * where the document keeps its schemes (`openapi-parts`).
 * `options.choices`
 * reshapes the names, the folders, the optional rows, the deprecated
 * operations and where the authorization sits (`choices.ts`). What the
 * document says that it cannot mean is listed beside the collection
 * (`faults`), whatever the choices.
 */
export function parseOpenApi(input: string, options: OpenApiParseOptions = {}): OpenApiParseResult {
  const doc = parseDocument(input);

  const declaration = declarationOf(doc);
  const declared = numberedSpecVersion(declaration);
  // A record's format has no value for 2.0: a 2.0 text is kept under the oldest it has.
  const specFormat: OpenApiSpecFormat =
    doc.swagger !== undefined || declaration.startsWith('3.0') ? 'openapi-3.0' : 'openapi-3.1';
  const report = createReport('openapi', 0);
  const resolver = createRefResolver(doc);

  const info = isRecord(doc.info) ? doc.info : {};
  const collectionName =
    typeof info.title === 'string' && info.title.trim() !== '' ? info.title.trim() : 'Imported API';
  const descriptionParts: string[] = [];
  if (typeof info.description === 'string' && info.description.trim() !== '') {
    descriptionParts.push(info.description.trim());
  }
  if (typeof info.version === 'string' && info.version.trim() !== '') {
    descriptionParts.push(`API version: ${info.version.trim()}`);
  }

  const serverRule = openApiServerRule(declared);
  const servers = openApiServers(serverRule, openApiServerNamesWritten(serverRule.inParts ? undefined : doc.servers));
  const variables = new Map<string, OpenApiCollectionVariable>();
  variables.set('baseUrl', {
    name: 'baseUrl',
    value: serverRule.inParts ? readRootAddress(doc, report) : readRootBaseUrl(doc.servers, servers, report),
    type: 'default',
  });

  const choices = resolveSpecGenerationChoices(options.choices);
  const securitySchemes = buildSecuritySchemes(
    doc,
    resolver,
    report,
    openApiSignInRule(declared),
    openApiPartRule(declared),
  );
  const documentAuth = Array.isArray(doc.security)
    ? resolveSecurityRequirements(doc.security, securitySchemes, 'security', report)
    : undefined;
  // Written on every request, the document's requirement is not also the collection's.
  const collectionAuth = choices.authorization === 'inherited' ? documentAuth : undefined;

  const tags = openApiTags(openApiTagRule(declared), openApiTagsWritten(doc.tags));
  const operationRule = openApiOperationRule(declared);
  const bodyRule = openApiBodyRule(declared);
  const assembly: Assembly = {
    doc,
    report,
    resolver,
    serverRule,
    operationRule,
    bodyRule,
    tags,
    options,
    choices,
    securitySchemes,
    documentAuth,
    variables,
    folders: [],
    folderKeys: new Set<string>(),
    tagDescriptions: readTagDescriptions(doc.tags),
    requests: [],
    cookieParams: 0,
    schemaOnlyResponses: 0,
    unmintedResponses: 0,
    links: 0,
    callbacks: 0,
  };

  const paths = isRecord(doc.paths) ? doc.paths : undefined;
  if (paths === undefined || Object.keys(paths).length === 0) {
    recordDrop(report, {
      path: 'paths',
      reason: 'The document declares no paths — there are no requests to import.',
    });
  } else {
    for (const [pathKey, rawItem] of Object.entries(paths)) {
      walkPathItem(pathKey, rawItem, assembly);
    }
  }

  recordAggregates(doc, assembly);
  report.summary = { ...report.summary, imported: assembly.requests.length };

  return {
    collectionName,
    collectionDescription: descriptionParts.join('\n\n'),
    specFormat,
    collectionVariables: [...variables.values()],
    ...(collectionAuth !== undefined ? { collectionAuth } : {}),
    folders: assembly.folders,
    requests: assembly.requests,
    report,
    faults: [
      ...servers.faults.map(serverFault),
      ...tags.faults.map(tagFault),
      ...exampleFaults(doc, assembly),
      ...wholeQueryFaults(doc, assembly),
      ...parameterBodyFaults(doc, assembly),
    ],
  };
}

/**
 * The version a document declares, as it writes it: a 3.x one under
 * `openapi`, a 2.0 one under `swagger` — which a YAML text often
 * writes as a number. Anything else is no document this reader takes.
 */
function declarationOf(doc: Record<string, unknown>): string {
  if (typeof doc.swagger === 'string' || typeof doc.swagger === 'number') {
    const declaration = String(doc.swagger);
    if (numberedSpecVersion(declaration)?.major === 2) return declaration;
    throw new OpenApiParseError(
      `Swagger ${declaration} documents aren't supported — the oldest version read is 2.0; convert the document and re-import.`,
    );
  }
  if (typeof doc.openapi !== 'string' || !doc.openapi.startsWith('3.')) {
    throw new OpenApiParseError(
      'Not a recognized OpenAPI document — expected an `openapi: 3.x` or a `swagger: 2.0` version field.',
    );
  }
  return doc.openapi;
}

function parseDocument(input: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    try {
      parsed = parseYaml(input);
    } catch (err) {
      throw new OpenApiParseError(
        `OpenAPI document is not valid JSON or YAML: ${err instanceof Error ? err.message : String(err)}`,
        err instanceof YAMLParseError ? err.pos[0] : null,
      );
    }
  }
  if (!isRecord(parsed)) throw new OpenApiParseError('Expected an OpenAPI document object.');
  return parsed;
}

// ── Servers ────────────────────────────────────────────────────────

/**
 * Resolve a Server Object's URL: `{var}` placeholders substitute their
 * declared `default` (else first `enum` entry), recorded as one
 * transform — the substitution is the spec's own resolution rule, but
 * a rewrite is never silent.
 */
function resolveServerUrl(server: OpenApiServer, jsonPath: string, report: ImportReport): string {
  const raw = typeof server.url === 'string' ? server.url : '';
  const vars: Record<string, unknown> = isRecord(server.variables) ? server.variables : {};
  const substituted: string[] = [];
  const resolved = raw.replace(/\{([^{}]+)\}/g, (whole, name: string) => {
    const declared = vars[name];
    if (!isRecord(declared)) return whole;
    substituted.push(`{${name}}`);
    if (typeof declared.default === 'string') return declared.default;
    const enumFirst = Array.isArray(declared.enum) ? declared.enum[0] : undefined;
    return typeof enumFirst === 'string' ? enumFirst : '';
  });
  if (substituted.length > 0) {
    recordTransform(report, {
      path: jsonPath,
      from: `server variable${substituted.length === 1 ? '' : 's'} ${substituted.join(', ')}`,
      to: 'default values',
      reason: 'Server-URL variables were filled from their declared defaults — the spec resolves them the same way.',
    });
  }
  return resolved;
}

/**
 * The `{{baseUrl}}` the document's first server gives. The servers it
 * lists beside that one are said in a transform, each by the name it
 * goes by (`openapi-servers`), by its URL where it goes by none.
 */
function readRootBaseUrl(rawServers: unknown, named: OpenApiServers, report: ImportReport): string {
  const servers = (Array.isArray(rawServers) ? rawServers : []).flatMap((server: unknown, at) =>
    isRecord(server) ? [{ server, at }] : [],
  );
  if (servers.length === 0) {
    recordTransform(report, {
      path: 'servers',
      from: 'document without servers',
      to: 'empty {{baseUrl}} collection variable',
      reason: 'The document declares no servers — set {{baseUrl}} in the collection variables before sending.',
    });
    return '';
  }
  const first = servers[0].server as OpenApiServer;
  const baseUrl = resolveServerUrl(first, 'servers[0]', report);
  if (servers.length > 1) {
    const others = servers
      .slice(1)
      .map(({ server, at }) => named.names.get(at) ?? (typeof server.url === 'string' ? server.url : '(no url)'))
      .join(', ');
    recordTransform(report, {
      path: 'servers',
      from: `${servers.length} servers`,
      to: '{{baseUrl}} = first server',
      reason: `Only one base URL imports — the first server became {{baseUrl}}; also declared: ${others}.`,
    });
  }
  return baseUrl;
}

/** A server's name an earlier server says too, as the document's fault: where it is written, and what is wrong there. */
function serverFault({ at, name, first }: OpenApiServerFault): OpenApiDocumentFault {
  return {
    path: `servers[${at}].name`,
    reason: `Server name "${name}" is also the name of servers[${first}] — both servers go by it.`,
  };
}

// ── Tags → folders ─────────────────────────────────────────────────

function readTagDescriptions(rawTags: unknown): Map<string, string> {
  const descriptions = new Map<string, string>();
  if (!Array.isArray(rawTags)) return descriptions;
  for (const tag of rawTags) {
    if (!isRecord(tag) || typeof tag.name !== 'string' || tag.name === '') continue;
    if (typeof tag.description === 'string' && tag.description !== '') descriptions.set(tag.name, tag.description);
  }
  return descriptions;
}

/** A tag's parent that cannot be followed, as the document's fault: where it is written, and what is wrong there. */
function tagFault({ kind, at, tag, parent }: OpenApiTagFault): OpenApiDocumentFault {
  const wrong = kind === 'unknown-parent' ? 'which is no tag of this document' : 'which leads back to it';
  return {
    path: `tags[${at}].parent`,
    reason: `Tag "${tag}" names the parent "${parent}", ${wrong} — the tag stays at the top level.`,
  };
}

// ── Examples ───────────────────────────────────────────────────────

/** Two keywords an example says together, as the document's fault: where the example is written, and what is wrong there. */
function exampleFault(path: string, { keyword, beside }: OpenApiExampleFault): OpenApiDocumentFault {
  return {
    path,
    reason: `Example says \`${keyword}\` beside \`${beside}\` — the format has an example say one of the two.`,
  };
}

/**
 * What the examples the document writes say that the format has them
 * say apart, wherever one is written (`written.ts`) — none in a
 * document whose examples say their value one way.
 */
function exampleFaults(doc: Record<string, unknown>, { operationRule, bodyRule }: Assembly): OpenApiDocumentFault[] {
  if (!bodyRule.exampleWays) return [];
  return openApiExamplesWritten(doc, { operations: operationRule, bodies: bodyRule }).flatMap(({ path, example }) =>
    openApiExampleFaults(bodyRule, example).map((fault) => exampleFault(path, fault)),
  );
}

// ── The whole query string ─────────────────────────────────────────

/**
 * What a whole query string says that the format has it not, as the
 * document's fault: where the parameter is written — the list, for one
 * the list's path item shares — and what is wrong there.
 */
function wholeQueryFault(list: string, fault: OpenApiWholeQueryFault): OpenApiDocumentFault {
  const called = fault.name !== undefined ? `Parameter "${fault.name}"` : 'A parameter';
  const said = `${called}${fault.at === undefined ? ' the path item shares' : ''} is the whole query string`;
  const path = fault.at !== undefined ? `${list}[${fault.at}]` : list;
  switch (fault.kind) {
    case 'said-with':
      return {
        path,
        reason: `${said} and says ${fault.keywords.map((keyword) => `\`${keyword}\``).join(', ')} — the format has it say its value under \`content\` alone.`,
      };
    case 'more-than-one':
      return { path, reason: `${said}, and so is one before it — the format has an operation say one.` };
    case 'beside-query':
      return {
        path,
        reason: `${said} beside the query parameter${fault.beside.length === 1 ? '' : 's'} ${fault.beside.map((name) => `"${name}"`).join(', ')} — the format has an operation say its query one way.`,
      };
  }
}

/**
 * What the whole query strings the document writes say that the format
 * has them not, in every list of parameters it writes (`written.ts`),
 * each read through the reference it may be written as — none in a
 * document whose parameters are each a name and its value.
 */
function wholeQueryFaults(
  doc: Record<string, unknown>,
  { operationRule, bodyRule, resolver }: Assembly,
): OpenApiDocumentFault[] {
  if (!bodyRule.wholeQuery) return [];
  const read = (list: readonly unknown[]) =>
    list.map((entry) => {
      const resolved = resolver.resolve(entry);
      return resolved.ok ? resolved.value : undefined;
    });
  return openApiParameterListsWritten(doc, { operations: operationRule, bodies: bodyRule }).flatMap(
    ({ path, parameters, shared }) =>
      openApiWholeQueryFaults(bodyRule, read(parameters), read(shared)).map((fault) => wholeQueryFault(path, fault)),
  );
}

// ── A body said among parameters ───────────────────────────────────

/** What a list of parameters says of its call's body that it cannot mean, as the document's fault: where it is written, and what is wrong there. */
function parameterBodyFault(list: string, fault: OpenApiParameterBodyFault): OpenApiDocumentFault {
  const called = fault.name !== undefined ? `Parameter "${fault.name}"` : 'A parameter';
  const said = `${called}${fault.at === undefined ? ' the path item shares' : ''} is the whole body`;
  const path = fault.at !== undefined ? `${list}[${fault.at}]` : list;
  switch (fault.kind) {
    case 'more-than-one':
      return { path, reason: `${said}, and so is one before it — the format has an operation say one.` };
    case 'beside-form':
      return {
        path,
        reason: `${said} beside the form field${fault.fields.length === 1 ? '' : 's'} ${fault.fields.map((name) => `"${name}"`).join(', ')} — the format has an operation say its body one way.`,
      };
  }
}

/**
 * What the lists of parameters the document writes say of a call's body
 * that the format has them not (`written.ts`), each parameter read
 * through the reference it may be written as — none in a document whose
 * operations say their body under `requestBody`.
 */
function parameterBodyFaults(
  doc: Record<string, unknown>,
  { operationRule, bodyRule, resolver }: Assembly,
): OpenApiDocumentFault[] {
  if (!bodyRule.byParameters) return [];
  const read = (list: readonly unknown[]) =>
    list.map((entry) => {
      const resolved = resolver.resolve(entry);
      return resolved.ok ? resolved.value : undefined;
    });
  return openApiParameterListsWritten(doc, { operations: operationRule, bodies: bodyRule }).flatMap(
    ({ path, parameters, shared }) =>
      openApiParameterBodyFaults(bodyRule, read(parameters), read(shared)).map((fault) =>
        parameterBodyFault(path, fault),
      ),
  );
}

// ── Paths × operations ─────────────────────────────────────────────

interface Assembly {
  /** The document, for what an operation takes from its root. */
  doc: Record<string, unknown>;
  report: ImportReport;
  resolver: RefResolver;
  /** How the document says where it is served: its version's way. */
  serverRule: OpenApiServerRule;
  /** How the document's path items write their operations: its version's way. */
  operationRule: OpenApiOperationRule;
  /** What the document's bodies say beside their schema: its version's way. */
  bodyRule: OpenApiBodyRule;
  /** Where the document's tags stand among one another: its version's way. */
  tags: OpenApiTags;
  options: OpenApiParseOptions;
  choices: ResolvedSpecGenerationChoices;
  securitySchemes: SecuritySchemeTable;
  /** The document-level requirement, resolved once — its notes are recorded once. */
  documentAuth: AuthConfig | undefined;
  variables: Map<string, OpenApiCollectionVariable>;
  folders: OpenApiParsedFolder[];
  /** Folder paths already declared: a path's steps joined by `/`, a tag's way down as its JSON. */
  folderKeys: Set<string>;
  tagDescriptions: Map<string, string>;
  requests: OpenApiParsedRequest[];
  cookieParams: number;
  /** Operations whose responses carry only schemas — nothing concrete to mint. */
  schemaOnlyResponses: number;
  /** Operations with documented response content left unminted because
   *  the consumer opted out of example emission. */
  unmintedResponses: number;
  links: number;
  callbacks: number;
}

/** Why a request cannot carry a method, in the request's own words; undefined for one it can. */
function methodRefusal(method: string): string | undefined {
  const judged = v.safeParse(HttpMethodSchema, method);
  return judged.success ? undefined : judged.issues[0].message;
}

function walkPathItem(pathKey: string, rawItem: unknown, assembly: Assembly): void {
  const { report, resolver } = assembly;
  const jsonPath = `paths.${pathKey}`;
  const resolved = resolver.resolve(rawItem);
  if (!resolved.ok) {
    recordDrop(report, { path: jsonPath, reason: refDropReason(resolved.failure) });
    return;
  }
  if (!isRecord(resolved.value)) {
    recordDrop(report, { path: jsonPath, reason: 'Path item is not an object — skipped.' });
    return;
  }
  const item = resolved.value;
  const pathParameters = readParameters(item.parameters, `${jsonPath}.parameters`, assembly);
  const pathServers = Array.isArray(item.servers) ? item.servers.filter(isRecord) : [];

  const { operationRule } = assembly;
  const others = isRecord(item[OPENAPI_ADDITIONAL_OPERATIONS]) ? item[OPENAPI_ADDITIONAL_OPERATIONS] : {};
  const places = openApiOperationPlaces(operationRule, Object.keys(item), Object.keys(others));
  if (operationRule.additional) {
    const read = new Set(places.map(({ method }) => method));
    for (const method of Object.keys(others)) {
      if (read.has(method)) continue;
      recordDrop(report, {
        path: `${jsonPath}.${OPENAPI_ADDITIONAL_OPERATIONS}.${method}`,
        reason: `Operation not imported — a path item writes its ${method.toUpperCase()} operation under \`${method.toLowerCase()}\`, not under ${OPENAPI_ADDITIONAL_OPERATIONS}.`,
      });
    }
  }

  for (const { names, method } of places) {
    const opPath = `${jsonPath}.${names.join('.')}`;
    const refusal = methodRefusal(method);
    if (refusal !== undefined) {
      recordDrop(report, {
        path: opPath,
        reason: `Operation not imported — a request cannot carry the method "${method}": ${refusal}.`,
        tracking: 'PERMANENT: a method a request cannot carry',
      });
      continue;
    }
    const rawOp = names.length === 1 ? item[names[0]] : others[method];
    if (!isRecord(rawOp)) {
      recordDrop(report, { path: opPath, reason: 'Operation is not an object — skipped.' });
      continue;
    }
    if (rawOp.deprecated === true && assembly.choices.deprecatedOperations === 'left-out') continue;
    convertOperation(pathKey, method, rawOp as OpenApiOperation, pathParameters, pathServers, opPath, assembly);
  }
}

/**
 * Resolve a parameter list. Entries that fail to resolve or carry no
 * usable `name`/`in` drop with a reason; everything else returns as a
 * concrete parameter for the merge step. A parameter that is the whole
 * query string (`openapi-bodies`) is read with no name too: its name is
 * no part of what a call carries.
 */
function readParameters(raw: unknown, jsonPath: string, assembly: Assembly): OpenApiParameter[] {
  if (!Array.isArray(raw)) return [];
  const parameters: OpenApiParameter[] = [];
  raw.forEach((entry, i) => {
    const resolved = assembly.resolver.resolve(entry);
    if (!resolved.ok) {
      recordDrop(assembly.report, { path: `${jsonPath}[${i}]`, reason: refDropReason(resolved.failure) });
      return;
    }
    const param = resolved.value;
    if (
      !isRecord(param) ||
      typeof param.in !== 'string' ||
      (!openApiWholeQuery(assembly.bodyRule, param) && (typeof param.name !== 'string' || param.name === ''))
    ) {
      recordDrop(assembly.report, {
        path: `${jsonPath}[${i}]`,
        reason: 'Parameter has no usable `name`/`in` — skipped.',
      });
      return;
    }
    parameters.push(param as OpenApiParameter);
  });
  return parameters;
}

/**
 * Operation-level parameters override path-level ones by `name` + `in`
 * (the spec's merge rule). A call has one query string: of the
 * parameters that are the whole of it (`openapi-bodies`), the last said
 * stands for the call.
 */
function mergeParameters(
  pathLevel: OpenApiParameter[],
  opLevel: OpenApiParameter[],
  rule: OpenApiBodyRule,
): OpenApiParameter[] {
  const byIdentity = new Map<string, OpenApiParameter>();
  for (const param of [...pathLevel, ...opLevel]) {
    byIdentity.set(openApiWholeQuery(rule, param) ? OPENAPI_WHOLE_QUERY_PLACE : `${param.in}\0${param.name}`, param);
  }
  return [...byIdentity.values()];
}

/**
 * Best-effort example value for a parameter row: `example`, first of
 * `examples`, then the schema's `default` / `example` / first `enum`
 * entry — the schema a parameter says its value by, by the document's
 * rule (`openapi-bodies`). Scalars stringify plainly; structured values
 * JSON-encode. An
 * example gives a row its data (`openapi-bodies`): what it says as sent
 * is the parameter as a call carries it, its name with it, and no
 * value of a row.
 */
function exampleValue(param: OpenApiParameter, { resolver, bodyRule }: Assembly): string {
  const direct = scalarString(param.example);
  if (direct !== undefined) return direct;
  if (isRecord(param.examples)) {
    for (const candidate of Object.values(param.examples)) {
      const resolved = resolver.resolve(candidate);
      const fromExample = resolved.ok ? scalarString(openApiExampleValue(bodyRule, resolved.value, false)) : undefined;
      if (fromExample !== undefined) return fromExample;
    }
  }
  const schema = resolver.resolve(openApiValueSchema(bodyRule, param));
  if (schema.ok && isRecord(schema.value)) {
    const fromDefault = scalarString(schema.value.default);
    if (fromDefault !== undefined) return fromDefault;
    const fromExample = scalarString(schema.value.example);
    if (fromExample !== undefined) return fromExample;
    if (Array.isArray(schema.value.enum)) {
      const fromEnum = scalarString(schema.value.enum[0]);
      if (fromEnum !== undefined) return fromEnum;
    }
  }
  return '';
}

function scalarString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value !== null && typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function convertOperation(
  pathKey: string,
  method: string,
  op: OpenApiOperation,
  pathParameters: OpenApiParameter[],
  pathServers: Record<string, unknown>[],
  jsonPath: string,
  assembly: Assembly,
): void {
  const { report, resolver } = assembly;

  const summary = typeof op.summary === 'string' && op.summary.trim() !== '' ? op.summary.trim() : undefined;
  const operationId =
    typeof op.operationId === 'string' && op.operationId.trim() !== '' ? op.operationId.trim() : undefined;
  // By path the name is the path alone: the method is the request's own.
  const name = assembly.choices.requestNames === 'path' ? pathKey : (summary ?? operationId ?? `${method} ${pathKey}`);

  const descriptionParts: string[] = [];
  if (typeof op.description === 'string' && op.description.trim() !== '') descriptionParts.push(op.description.trim());
  if (op.deprecated === true) descriptionParts.push('Deprecated.');
  const description = descriptionParts.join('\n\n');

  // Base URL: {{baseUrl}} unless the operation (or its path item)
  // declares its own servers — those pin the first declared server
  // literally, recorded as a transform. In a document that lists no
  // servers, an operation's own schemes pin its address likewise.
  let base = '{{baseUrl}}';
  const ownServers = Array.isArray(op.servers) ? op.servers.filter(isRecord) : pathServers;
  if (assembly.serverRule.inParts) {
    base = readOperationAddress(assembly.doc, op.schemes, jsonPath, report) ?? base;
  } else if (ownServers.length > 0) {
    base = resolveServerUrl(ownServers[0] as OpenApiServer, `${jsonPath}.servers[0]`, report);
    recordTransform(report, {
      path: `${jsonPath}.servers`,
      from: 'operation-level servers',
      to: base,
      reason: 'This operation declares its own servers — the first one became the request base URL.',
    });
  }

  // Path templating: `{id}` → the `:id` path parameter segment — the
  // one seam where the spec's grammar becomes the URL bar's.
  const templated = pathKey.replace(/\{([^{}]+)\}/g, ':$1');
  if (templated !== pathKey) {
    recordTransform(report, {
      path: `${jsonPath}.url`,
      from: `path template ${pathKey}`,
      to: templated,
      reason: 'OpenAPI path templates became path parameters — their values live on the request, under Params.',
    });
  }

  const merged = mergeParameters(
    pathParameters,
    readParameters(op.parameters, `${jsonPath}.parameters`, assembly),
    assembly.bodyRule,
  );
  const params: QueryParam[] = [];
  const headers: RequestHeader[] = [];
  const pathDeclarations = new Map<string, OpenApiParameter>();
  for (const param of merged) {
    // Said with the body, below.
    if (openApiBodyParameter(assembly.bodyRule, param) !== null) continue;
    const sent = param.required === true || assembly.choices.optionalParameters === 'on';
    if (openApiWholeQuery(assembly.bodyRule, param)) {
      params.push(...buildWholeQueryRows(param, `${jsonPath}.parameters`, sent, resolver, report, assembly.bodyRule));
      continue;
    }
    const paramName = param.name as string;
    const value = exampleValue(param, assembly);
    const rowDescription =
      typeof param.description === 'string' && param.description !== '' ? param.description : undefined;
    const row = {
      uid: generateUid(),
      key: paramName,
      value,
      ...(rowDescription !== undefined ? { description: rowDescription } : {}),
      ...(sent ? {} : { enabled: false }),
    };
    switch (param.in) {
      case 'path':
        pathDeclarations.set(paramName, param);
        break;
      case 'query':
        params.push(row);
        break;
      case 'header':
        headers.push(row);
        break;
      case 'cookie':
        assembly.cookieParams++;
        break;
      default:
        recordDrop(report, {
          path: `${jsonPath}.parameters`,
          reason: `Parameter "${paramName}" has unknown location "${param.in}" — skipped.`,
        });
    }
  }

  const pathParams = buildPathParams(templated, pathDeclarations, `${jsonPath}.parameters`, assembly);

  let body: CurlRequest['body'] = { type: 'none' };
  const read = readBody(op, merged, jsonPath, assembly);
  if (read !== undefined) {
    body = read.body;
    // A body whose kind is sent as another content type than the document names says the document's in a header.
    if (read.contentType !== undefined && !headers.some((header) => header.key.toLowerCase() === 'content-type')) {
      headers.push({ uid: generateUid(), key: 'Content-Type', value: read.contentType });
    }
  }
  const produces = openApiContentTypesListed(op.produces, assembly.doc.produces);

  // Auth: an absent security list means the document-level requirement
  // applies — that's `inherit`, resolving the collection default at
  // send time. An authored list maps through the scheme table;
  // `security: []` (opt-out) and an unmappable authored list land
  // `none` — never `inherit` in place of authored security. Written on
  // every request, the document-level requirement is each request's
  // own copy instead.
  let auth: AuthConfig = { type: 'inherit' };
  if (Array.isArray(op.security)) {
    auth = resolveSecurityRequirements(op.security, assembly.securitySchemes, `${jsonPath}.security`, report) ?? {
      type: 'none',
    };
  } else if (assembly.choices.authorization === 'each-request' && assembly.documentAuth !== undefined) {
    auth = ownAuthCopy(assembly.documentAuth);
  }

  if (isRecord(op.callbacks)) assembly.callbacks += Object.keys(op.callbacks).length;

  const folderPath = operationFolderPath(pathKey, op, jsonPath, assembly);

  const request: CurlRequest = {
    name,
    ...(description !== '' ? { description } : {}),
    method,
    url: `${base}${templated}`,
    headers,
    params,
    ...(pathParams.length > 0 ? { pathParams } : {}),
    auth,
    body,
  };
  const parsed: OpenApiParsedRequest = { folderPath, request };

  // Documented responses — Response Example payloads when the consumer
  // can mint them; a counted honest note otherwise (never a silent
  // discard). Schema-only documentation never mints either way.
  if (isRecord(op.responses) && Object.keys(op.responses).length > 0) {
    if (assembly.options.responseExamples === true) {
      const read = buildResponseExamples(
        op.responses,
        { method, url: request.url, headers, params, ...(pathParams.length > 0 ? { pathParams } : {}), body },
        request.url,
        jsonPath,
        resolver,
        report,
        assembly.bodyRule,
        produces,
      );
      if (read.examples.length > 0) parsed.examples = read.examples;
      if (read.schemaOnly) assembly.schemaOnlyResponses++;
      assembly.links += read.links;
    } else if (hasResponseContent(op.responses, produces, assembly)) {
      assembly.unmintedResponses++;
    }
  }
  if (assembly.options.documentedResponses === true) {
    parsed.documented = {
      path: pathKey,
      responses: isRecord(op.responses)
        ? readDocumentedResponses(op.responses, resolver, assembly.bodyRule, produces)
        : [],
    };
  }
  assembly.requests.push(parsed);
}

/**
 * The body a call of an operation carries: what it says under
 * `requestBody`, or — in a document whose operations say their body
 * among their parameters — what `parameters`, every parameter a call
 * takes, say of it (`openapi-bodies`). A body whose content types
 * nothing lists is read by the format's plain reading, recorded as a
 * transform. Undefined for an operation that says no body.
 */
function readBody(
  op: OpenApiOperation,
  parameters: OpenApiParameter[],
  jsonPath: string,
  { doc, report, resolver, bodyRule }: Assembly,
): OpenApiBodyRead | undefined {
  if (bodyRule.byParameters) {
    const said = openApiParameterBody(parameters, openApiContentTypesListed(op.consumes, doc.consumes));
    if (said === undefined) return undefined;
    const place = parametersPlace(`${jsonPath}.parameters`);
    if (!said.typesListed) {
      const [type] = Object.keys(isRecord(said.said.content) ? said.said.content : {});
      recordTransform(report, {
        path: place.body,
        from: 'body with no content type listed',
        to: type,
        reason: `Neither the operation nor the document lists a content type this body is sent in — it was read as ${type}.`,
      });
    }
    return buildOpenApiBody(said.said, place, resolver, report, bodyRule);
  }
  const requestBody = resolver.resolve(op.requestBody);
  if (!requestBody.ok) {
    recordDrop(report, { path: `${jsonPath}.requestBody`, reason: refDropReason(requestBody.failure) });
    return undefined;
  }
  if (!isRecord(requestBody.value)) return undefined;
  return buildOpenApiBody(requestBody.value, contentPlace(`${jsonPath}.requestBody`), resolver, report, bodyRule);
}

/** A request's own copy of the document-level auth — an OAuth 2.0 config keeps its credentials per request. */
function ownAuthCopy(auth: AuthConfig): AuthConfig {
  const copy = structuredClone(auth);
  if (copy.type === 'oauth2') copy.credentialRef = generateUid();
  return copy;
}

/**
 * The folder an operation's request lives in, declared on first use.
 * By tag: the first tag it names that lists operations, under a folder
 * for each parent of that tag that lists them too (`openapi-tags`) — a
 * request lives in one folder, so the others are named in a transform,
 * and so is an operation none of whose tags lists operations: its
 * request stands in the collection itself. By path: a folder for each
 * step of the path, as the document writes it. None: the collection
 * itself.
 */
function operationFolderPath(pathKey: string, op: OpenApiOperation, jsonPath: string, assembly: Assembly): string[] {
  if (assembly.choices.folders === 'none') return [];

  if (assembly.choices.folders === 'paths') {
    const steps = pathKey.split('/').filter((step) => step !== '');
    for (let depth = 1; depth <= steps.length; depth++) {
      const path = steps.slice(0, depth);
      const key = path.join('/');
      if (assembly.folderKeys.has(key)) continue;
      assembly.folderKeys.add(key);
      assembly.folders.push({ path });
    }
    return steps;
  }

  const tags = Array.isArray(op.tags) ? op.tags.filter((t): t is string => typeof t === 'string' && t !== '') : [];
  if (tags.length === 0) return [];
  const filed = openApiGroupingTag(assembly.tags, tags);
  if (filed === null) {
    recordTransform(assembly.report, {
      path: `${jsonPath}.tags`,
      from: `tags ${tags.join(', ')}`,
      to: 'no folder',
      reason:
        'None of these tags lists operations — each marks the operations that name it — so the request stands in the collection itself.',
    });
    return [];
  }
  const way = [...openApiTagGroupedUnder(assembly.tags, filed), filed];
  for (let depth = 1; depth <= way.length; depth++) {
    const path = way.slice(0, depth);
    const key = JSON.stringify(path);
    if (assembly.folderKeys.has(key)) continue;
    assembly.folderKeys.add(key);
    const tagDescription = assembly.tagDescriptions.get(path[depth - 1]);
    assembly.folders.push({ path, ...(tagDescription !== undefined ? { description: tagDescription } : {}) });
  }
  if (tags.length > 1) {
    recordTransform(assembly.report, {
      path: `${jsonPath}.tags`,
      from: `tags ${tags.join(', ')}`,
      to: `folder "${way.join(' / ')}"`,
      reason:
        filed === tags[0]
          ? 'A request lives in one folder — the first tag became the folder; the others are not represented.'
          : 'A request lives in one folder — the first tag that lists operations became the folder; the others are not represented.',
    });
  }
  return way;
}

/**
 * The Path Parameters rows: one per distinct `:name` the templated
 * path names, in path order (the URL owns the key set), each filled
 * from its `in: path` declaration — example / default / first enum
 * as the value (empty when the declaration carries none; the gate
 * names it on first send), the description carried. The spec pins
 * `required: true`, so a `false` imports as a row anyway, noted; a
 * non-simple `style`, `explode: true` or an array / object schema is
 * noted — the value sends as one percent-encoded segment. A template
 * no declaration describes gets an empty row and a note; a
 * declaration no template names drops with a note. A path parameter
 * is a request field, not a variable — nothing seeds a collection
 * variable.
 */
function buildPathParams(
  templated: string,
  declarations: Map<string, OpenApiParameter>,
  jsonPath: string,
  assembly: Assembly,
): PathParam[] {
  const { report } = assembly;
  const rows: PathParam[] = [];
  for (const { name } of parsePathParamNames(templated)) {
    const declaration = declarations.get(name);
    if (declaration === undefined) {
      recordTransform(report, {
        path: jsonPath,
        from: `path template {${name}} without a declaration`,
        to: `path parameter :${name} with an empty value`,
        reason: `The path names {${name}} but no \`in: path\` parameter declares it — set the value under Params before sending.`,
      });
      rows.push({ uid: generateUid(), key: name, value: '' });
      continue;
    }
    declarations.delete(name);
    const description =
      typeof declaration.description === 'string' && declaration.description !== ''
        ? declaration.description
        : undefined;
    rows.push({
      uid: generateUid(),
      key: name,
      value: exampleValue(declaration, assembly),
      ...(description !== undefined ? { description } : {}),
    });
    if (declaration.required !== true) {
      recordTransform(report, {
        path: jsonPath,
        from: `path parameter "${name}" with required: ${String(declaration.required)}`,
        to: 'always sent',
        reason:
          'A path parameter is always required (the spec pins `required: true`) — the row imported; it is sent with every request.',
      });
    }
    const serialization = unsupportedSerialization(declaration, assembly);
    if (serialization !== undefined) {
      recordTransform(report, {
        path: jsonPath,
        from: `path parameter "${name}" with ${serialization}`,
        to: 'one plain text value',
        reason:
          'Path parameters send one percent-encoded segment — the serialization style is not applied; edit the value under Params if the server expects another form.',
      });
    }
  }
  for (const name of declarations.keys()) {
    recordDrop(report, {
      path: jsonPath,
      reason: `Path parameter "${name}" is not named by the path template — nothing to substitute; dropped.`,
      names: [name],
    });
  }
  return rows;
}

/** Names the serialization the row cannot honour, or undefined for
 *  the default (`style: simple`, no explode, a scalar schema). */
function unsupportedSerialization(param: OpenApiParameter, { resolver, bodyRule }: Assembly): string | undefined {
  const facts: string[] = [];
  if (typeof param.style === 'string' && param.style !== 'simple') facts.push(`style: ${param.style}`);
  if (param.explode === true) facts.push('explode: true');
  const schema = resolver.resolve(openApiValueSchema(bodyRule, param));
  if (schema.ok && isRecord(schema.value) && (schema.value.type === 'array' || schema.value.type === 'object')) {
    facts.push(`${schema.value.type === 'array' ? 'an array' : 'an object'} schema`);
  }
  return facts.length > 0 ? facts.join(', ') : undefined;
}

function hasResponseContent(
  responses: Record<string, unknown>,
  produces: readonly string[],
  { resolver, bodyRule }: Assembly,
): boolean {
  for (const rawResponse of Object.values(responses)) {
    const resolved = resolver.resolve(rawResponse);
    if (!resolved.ok) continue;
    if (Object.keys(openApiResponseContent(bodyRule, resolved.value, produces)).length > 0) return true;
  }
  return false;
}

// ── Document-level aggregates ──────────────────────────────────────

function recordAggregates(doc: Record<string, unknown>, assembly: Assembly): void {
  const { report } = assembly;
  if (assembly.cookieParams > 0) {
    recordDrop(report, {
      path: 'paths[parameters in=cookie]',
      reason: `${assembly.cookieParams} cookie parameter${assembly.cookieParams === 1 ? '' : 's'} not imported — cookies are session state the browser manages, not request authoring data.`,
      tracking: 'PERMANENT: cookies out of scope',
    });
  }
  if (assembly.unmintedResponses > 0) {
    recordDrop(report, {
      path: 'paths[operations with responses]',
      reason: `Documented responses on ${assembly.unmintedResponses} operation${assembly.unmintedResponses === 1 ? '' : 's'} not imported here — they land as Response Examples when the import flow writes examples.`,
      tracking: '#todo-file-import-examples',
    });
  }
  if (assembly.schemaOnlyResponses > 0) {
    recordDrop(report, {
      path: SCHEMA_ONLY_RESPONSES_DROP_PATH,
      reason: `Response documentation on ${assembly.schemaOnlyResponses} operation${assembly.schemaOnlyResponses === 1 ? '' : 's'} carries only schemas (no concrete example) — nothing to mint; add examples to the spec or author them in the editor.`,
      tracking: 'PERMANENT: response schemas without concrete examples',
    });
  }
  if (assembly.links > 0) {
    recordDrop(report, {
      path: 'paths[responses with links]',
      reason: `${assembly.links} response link${assembly.links === 1 ? '' : 's'} not imported — links describe request chaining hints, not importable exchange data.`,
      tracking: 'PERMANENT: response links',
    });
  }
  if (assembly.callbacks > 0) {
    recordDrop(report, {
      path: 'paths[operations with callbacks]',
      reason: `${assembly.callbacks} callback${assembly.callbacks === 1 ? '' : 's'} not imported — callbacks describe requests the SERVER sends, not client requests.`,
      tracking: 'PERMANENT: server-initiated callbacks',
    });
  }
  if (isRecord(doc.webhooks) && Object.keys(doc.webhooks).length > 0) {
    const count = Object.keys(doc.webhooks).length;
    recordDrop(report, {
      path: 'webhooks',
      reason: `${count} webhook${count === 1 ? '' : 's'} not imported — webhooks describe requests the SERVER sends, not client requests.`,
      tracking: 'PERMANENT: server-initiated webhooks',
    });
  }
}
