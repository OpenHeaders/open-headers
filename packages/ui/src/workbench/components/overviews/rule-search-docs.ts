/**
 * Rule → search document: what a rule HOLDS, as the flat text the rule
 * Overview's search reads off the UI thread (`use-content-search`).
 *
 * A rule's content is its action's written text, and only what is in
 * force: the headers it sets, where it redirects, the query parameters
 * it writes, the code it injects (or the URL, when it injects by one),
 * the body it sends or serves with its content type and headers, a
 * GraphQL operation filter, a frame filter and the frame it puts in, the
 * credentials it answers with. Its name and its conditions are not here
 * — the list answers those at once, on the keystroke. A choice among a
 * few modes (an operation, a direction, static or dynamic) and a number
 * (a delay, a status code) are not text.
 *
 * A section is named after the field of the rule editor's Actions its
 * text lives in, so a hit can say where it matched in the editor's own
 * words. A row of a table is one line, so a hit's line is the row.
 *
 * The rule array is re-made whole on every change, so no entity
 * reference survives one: a document is versioned by what it says — its
 * section names and texts, which the client compares one by one
 * (`SearchDocInput.version`). A body and a script ride as sections of
 * their own, the entity's very strings.
 */

import type { Rule } from '@openheaders/core/types';
import type { SearchDocCore, SearchDocInput, SearchDocSection } from '@openheaders/ui/shared/search';

export const RULE_SEARCH_SOURCE = 'rule';

export interface RuleSearchDoc extends SearchDocCore {
  source: typeof RULE_SEARCH_SOURCE;
}

/** The field of the rule editor's Actions a section's text lives in. */
export type RuleSearchField =
  | 'requestHeaders'
  | 'responseHeaders'
  | 'redirectTo'
  | 'params'
  | 'code'
  | 'sourceUrl'
  | 'graphqlFilter'
  | 'requestBody'
  | 'contentType'
  | 'responseBody'
  | 'eventName'
  | 'filter'
  | 'replacement'
  | 'injected'
  | 'username'
  | 'password';

const PASSWORD: RuleSearchField = 'password';

/** A field whose text a list never prints: a hit there is named by its field alone. */
export function isWithheldRuleField(field: string): boolean {
  return field === PASSWORD;
}

/** A row's name and what it is set to, as one line; a row that sets nothing is its name. */
function pair(name: string, separator: string, value: string | undefined): string {
  return value ? `${name}${separator}${value}` : name;
}

/** The rows that say something, one a line. */
function lines(rows: readonly string[]): string {
  let text = '';
  for (const row of rows) {
    if (row === '') continue;
    if (text !== '') text += '\n';
    text += row;
  }
  return text;
}

interface GraphqlFiltered {
  resourceType?: 'rest' | 'graphql';
  graphqlFilter?: { key: string; value: string };
}

/** The operation a GraphQL rule is narrowed to — in force for a GraphQL payload alone. */
function graphqlFilterLine(action: GraphqlFiltered): string | undefined {
  if (action.resourceType !== 'graphql' || action.graphqlFilter === undefined) return undefined;
  return pair(action.graphqlFilter.key, ': ', action.graphqlFilter.value);
}

/** A rule's action as sections, in the order its editor lays the fields out. */
export function ruleSections(rule: Rule): SearchDocSection[] {
  const sections: SearchDocSection[] = [];
  const add = (field: RuleSearchField, text: string | undefined): void => {
    if (text) sections.push({ name: field, text });
  };
  switch (rule.type) {
    case 'header':
      add('requestHeaders', lines(rule.action.requestHeaders.map((each) => pair(each.headerName, ': ', each.value))));
      add('responseHeaders', lines(rule.action.responseHeaders.map((each) => pair(each.headerName, ': ', each.value))));
      break;
    case 'redirect':
      add('redirectTo', rule.action.redirectTo);
      break;
    case 'query-param':
      add('params', lines(rule.action.params.map((each) => pair(each.param, '=', each.value))));
      break;
    case 'inject':
      // The other of the two is kept on the rule and is not what it injects.
      if (rule.action.source === 'url') add('sourceUrl', rule.action.sourceUrl);
      else add('code', rule.action.code);
      break;
    case 'request-body':
      add('graphqlFilter', graphqlFilterLine(rule.action));
      add('requestBody', rule.action.requestBody);
      break;
    case 'response':
      add('contentType', rule.action.contentType);
      add('graphqlFilter', graphqlFilterLine(rule.action));
      add(
        'responseHeaders',
        lines(Object.entries(rule.action.responseHeaders).map(([name, value]) => pair(name, ': ', value))),
      );
      add('responseBody', rule.action.responseBody);
      break;
    case 'ws':
      add('filter', rule.action.messageFilter?.value);
      if (rule.action.operation !== 'drop') {
        add(rule.action.operation === 'inject' ? 'injected' : 'replacement', rule.action.payload);
      }
      break;
    case 'sse':
      add('eventName', rule.action.eventName);
      add('filter', rule.action.messageFilter?.value);
      if (rule.action.operation !== 'drop') {
        add(rule.action.operation === 'inject' ? 'injected' : 'replacement', rule.action.payload);
      }
      break;
    case 'auth':
      add('username', rule.action.username);
      add('password', rule.action.password);
      break;
    case 'block':
    case 'delay':
      break;
  }
  return sections;
}

// ── The same action, as a template keeps it ──────────────────────────

type Cell = (row: object) => unknown;
const HEADER_NAME: Cell = (row) => ('headerName' in row ? row.headerName : undefined);
const PARAM: Cell = (row) => ('param' in row ? row.param : undefined);
const NAME: Cell = (row) => ('name' in row ? row.name : undefined);
const VALUE: Cell = (row) => ('value' in row ? row.value : undefined);

const written = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

/** One of the form's lists, a row a line: the cell that names the row, what it is set to. */
function formRows(list: unknown, name: Cell, separator: string): string {
  if (!Array.isArray(list)) return '';
  const rows: string[] = [];
  for (const row of list) {
    if (typeof row !== 'object' || row === null) continue;
    rows.push(pair(written(name(row)) ?? '', separator, written(VALUE(row))));
  }
  return lines(rows);
}

/**
 * The action a template carries, as {@link ruleSections} reads a rule's:
 * the same fields under the same names, in the same order, the same
 * choice of what is in force. A template keeps its action as the rule
 * form's values — the form's field names, both buffers of a body that is
 * static or dynamic — with nothing to say they are whole, so every value
 * is read for what it is.
 */
export function formActionSections(ruleType: string, form: Readonly<Record<string, unknown>>): SearchDocSection[] {
  const sections: SearchDocSection[] = [];
  const add = (field: RuleSearchField, text: string | undefined): void => {
    if (text) sections.push({ name: field, text });
  };
  const graphqlFilter = (resourceType: unknown, key: unknown, value: unknown): string | undefined => {
    const named = written(key)?.trim();
    return resourceType === 'graphql' && named ? pair(named, ': ', written(value)) : undefined;
  };
  const frame = (operation: unknown, payload: unknown): void => {
    if (operation !== 'drop') add(operation === 'inject' ? 'injected' : 'replacement', written(payload));
  };
  const filter = (type: unknown, value: unknown): string | undefined =>
    type === 'contains' || type === 'regex' ? written(value) : undefined;
  switch (ruleType) {
    case 'header':
      add('requestHeaders', formRows(form.requestHeaders, HEADER_NAME, ': '));
      add('responseHeaders', formRows(form.responseHeaders, HEADER_NAME, ': '));
      break;
    case 'redirect':
      add('redirectTo', written(form.redirectTo));
      break;
    case 'query-param':
      add('params', formRows(form.queryParams, PARAM, '='));
      break;
    case 'inject':
      if (form.injectSource === 'url') add('sourceUrl', written(form.injectSourceUrl));
      else add('code', written(form.injectCode));
      break;
    case 'request-body':
      add('graphqlFilter', graphqlFilter(form.requestResourceType, form.requestGraphqlKey, form.requestGraphqlValue));
      add(
        'requestBody',
        written(form.requestBodyType === 'dynamic' ? form.requestDynamicBody : form.requestStaticBody),
      );
      break;
    case 'response':
      add('contentType', written(form.responseContentType));
      add(
        'graphqlFilter',
        graphqlFilter(form.responseResourceType, form.responseGraphqlKey, form.responseGraphqlValue),
      );
      add('responseHeaders', formRows(form.responseHeaderRows, NAME, ': '));
      add(
        'responseBody',
        written(form.responseBodyType === 'dynamic' ? form.responseDynamicBody : form.responseStaticBody),
      );
      break;
    case 'ws':
      add('filter', filter(form.wsFilterType, form.wsFilterValue));
      frame(form.wsOperation, form.wsPayload);
      break;
    case 'sse':
      add('eventName', written(form.sseEventName));
      add('filter', filter(form.sseFilterType, form.sseFilterValue));
      frame(form.sseOperation, form.ssePayload);
      break;
    case 'auth':
      add('username', written(form.authUsername));
      add('password', written(form.authPassword));
      break;
    default:
      break;
  }
  return sections;
}

/**
 * The documents of `listed`, in its order — the order the worker scans
 * them in, so hits come back in the list's own. A rule the rule list has
 * not caught up with, and one whose action is not text, is a document of
 * no sections.
 */
export function ruleDocInputs(
  listed: ReadonlyArray<{ uid: string }>,
  ruleOf: (uid: string) => Rule | undefined,
): SearchDocInput<RuleSearchDoc>[] {
  return listed.map(({ uid }) => {
    const rule = ruleOf(uid);
    const sections = rule === undefined ? [] : ruleSections(rule);
    const doc: RuleSearchDoc = { docId: uid, source: RULE_SEARCH_SOURCE, sections };
    const version: string[] = [];
    for (const section of sections) version.push(section.name, section.text);
    return { docId: uid, source: RULE_SEARCH_SOURCE, version, build: () => doc };
  });
}
