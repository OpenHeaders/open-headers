/**
 * What a spec's page changes of a part that is in the text already —
 * the door to planning it. An Add is `spec-outline-insert`'s.
 *
 * `planSpecRename` answers which stretches of the text another name for
 * a part is written over — its key, and every reference that goes
 * through the part, or the name the part says where it goes by one
 * (`asyncapi-insert`), and what names the part by its name where the
 * text names so (`asyncapi-names`) — and where the caret stands before
 * and after;
 * `planSpecRemoval` which lines go for a part to be gone, and where the
 * caret stands after. A part is named by where its outline row says it
 * starts, in the same text; how a name is written, what refers to an
 * entry and which lines are an entry's is the text's syntax's to say
 * (`yaml-rename`, `yaml-remove`). `planSpecName` answers the same of
 * an entry that is no part with a row of its own, named by the names
 * that lead to it: that its name is one a page writes anew, and that a
 * text is a name it takes, is its format's to say — the content type a
 * body of an OpenAPI text is written under, the status a response of an
 * operation is, the name a header of a response is (`openapi-open-sets`),
 * and the name an example of a content type, a parameter or a header
 * goes by, which is any text (`openapi-examples`); and the word an
 * operation of an AsyncAPI text is written under in its channel, which
 * is the other word while the channel has room (`asyncapi-names`).
 * `planSpecEntry` answers what such an entry is first written with, as
 * the last of the map that holds it — with that map's key where the
 * text writes none yet — and which lines go for it to be gone: a
 * response under a status its operation says none under yet, a body
 * under a content type more, a header more. That an operation keeps its
 * last response is its format's to say, which asks every operation for
 * one; what an entry first says is too (`openapi-insert`), and where its
 * lines land and which are its own the syntax's (`yaml-entry-lines`).
 * It answers for an example too — a content type's, a parameter's, a
 * header's — which goes by a name its author chose, or by none: written
 * under a name, taken out either way, and where its holder gave its one
 * with no name, that one written under a name beside the new one
 * (`openapi-examples`). A parameter stands in a list, so what gives an
 * example is found by the names and a list's places that lead to it
 * (`yaml-mapping`). And it answers for a word an entry says by reading
 * true — that a call must carry a parameter or a header: its line
 * written as the entry's last, over what the entry said there, or taken
 * out (`openapi-flags`).
 * `planSpecData` answers which lines a value of data is written over
 * to say another whole — an example's, typed as JSON: which places hold
 * data is its format's to say, how a value reads as the text's own
 * lines the syntax's (`yaml-data`).
 * A part a list holds — a server of an
 * OpenAPI text — starts where its item does (`yaml-list`), and goes as
 * an item goes: its own lines, the list's key with its last. `planSpecField` answers what a part
 * that lacks a field is given to say it, and where: which fields a part
 * has and what each is first written with is its format's to say
 * (`asyncapi-insert`, `openapi-insert`), where the lines land the syntax's
 * (`yaml-insert`). `planSpecValue` answers which stretch a plain value
 * a part says is written over to say another text; which values are
 * plain, and how one is written — as a value of the kind the text
 * writes there — is the syntax's to say (`yaml-value`); so is how a
 * text that may run over lines is, where the value is said to be one
 * (`yaml-text`).
 * `planSpecListed` answers what a list of names is given to name a
 * part it did not, and which lines go for it to name one no longer:
 * what an item that names a part is written as is its format's to say
 * (`asyncapi-insert`, `openapi-insert`), which places hold a list a page
 * can change and which lines are an item's the syntax's (`yaml-list`,
 * `yaml-insert`, `yaml-remove`). Of an OpenAPI text the list is an
 * operation's and a path item's parameters, which a page gives a
 * reference more and takes none from. `planSpecItem` answers what such
 * a list is given to hold a parameter written in place, under a name:
 * where a call carries it by that name, that the name is one, and what
 * the item first says is its format's to say (`openapi-parameters`,
 * `openapi-insert`). `planSpecMember` answers the same of a list of plain
 * values and one value — a property's name among those its schema
 * requires, a value among those it allows, a scope among those a way to
 * sign in asks of a scheme: how such a list is written, in lines or in
 * flow style, and how a value joins and leaves it is the syntax's
 * (`yaml-plain-list`); that a list stays with its last value gone is
 * its format's to say (`openapi-security`). `planSpecWays` answers what an
 * operation of an OpenAPI text writes to say whose its ways to sign in
 * are — the document's, its own, or none: what the entry then says is
 * its format's to say (`openapi-insert`), by what the document's own
 * list says in the text as it stands (`openapi-security`); whether its
 * lines are written as the operation's last, over the entry's own, or
 * taken out is the syntax's (`yaml-entry-lines`). `planSpecScheme`
 * answers what a way to sign in of an OpenAPI text is given to need a
 * scheme more, what a list of ways is given to take one as a way of
 * its own, and which lines go for a way to need a scheme no longer:
 * what a place is, how a scheme is first named, and that a way goes
 * with its last scheme is its format's to say (`openapi-security`,
 * `openapi-insert`); which lists a page can change, where a line lands
 * and which lines are a key's or an item's the syntax's (`yaml-list`,
 * `yaml-insert`, `yaml-remove`).
 * The caller applies the plan to the MONACO BUFFER as one undoable
 * edit, never to the mirror.
 *
 * Only a format written in YAML or JSON, on a text written in YAML, has
 * a plan: the other formats have no page that asks, and JSON is written
 * by neither door. Null too while the text does not parse.
 */

import { asyncApiScopesAt, asyncApiSecurityAt } from '@openheaders/core/asyncapi';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import type { SpecFormat } from '@openheaders/core/types';
import type { Document, YAMLMap } from 'yaml';
import { isMap } from 'yaml';
import {
  asyncApiFieldPlan,
  asyncApiListedIndex,
  asyncApiListedPlan,
  asyncApiRuleWritten,
  asyncApiSaidNameAt,
} from './asyncapi-insert';
import { asyncApiNamedUses, asyncApiOperationTurn } from './asyncapi-names';
import { asyncApiNamesAt } from './asyncapi-relations';
import { openApiBodyRuleOf } from './openapi-bodies';
import {
  OPENAPI_EXAMPLE,
  OPENAPI_EXAMPLES,
  openApiDataAt,
  openApiExampleAt,
  openApiExampleNameFits,
  openApiExampleSnippet,
  openApiExamplesNamed,
} from './openapi-examples';
import { openApiFlagAt, openApiFlagSnippet } from './openapi-flags';
import {
  openApiEntrySnippet,
  openApiFieldPlan,
  openApiListedIndex,
  openApiListedPlan,
  openApiParameterIndex,
  openApiParameterSnippet,
  openApiSchemeSnippet,
  openApiWaysSnippet,
} from './openapi-insert';
import { openApiNameFits, openApiNameSetAt } from './openapi-open-sets';
import { openApiParameterFits, openApiParameterPlace, openApiParametersAt } from './openapi-parameters';
import { openApiPartsKeptOf } from './openapi-parts';
import { openApiScopesAt, openApiSecurityAt, openApiSecurityNamed, openApiSignInAt } from './openapi-security';
import { findOutlineChain, walkOutlineChain } from './outline-card';
import { parseSpecDocument } from './spec-doc-path';
import { own } from './spec-doc-values';
import {
  type SpecInsertion,
  type SpecPartData,
  type SpecPartEntry,
  type SpecPartField,
  type SpecPartItem,
  type SpecPartListed,
  type SpecPartMember,
  type SpecPartName,
  type SpecPartScheme,
  type SpecPartValue,
  type SpecPartWays,
  type SpecReplacement,
  snippetSaying,
  snippetUnder,
} from './spec-insertion';
import type { SpecOutlineNode } from './spec-outline';
import { type SpecTextSyntax, specFormatHasTextSyntax } from './spec-text-syntax';
import { yamlDataLines } from './yaml-data';
import { yamlEntryAt, yamlEntryPath } from './yaml-entry';
import { planYamlEntryLines, yamlEntrySaidAt, yamlEntryTakesAt } from './yaml-entry-lines';
import { findPair, mapAt, nodeRange, parseYamlRoot, placeYamlSnippet, yamlScalar } from './yaml-insert';
import { type YamlList, yamlItemAt, yamlListAt } from './yaml-list';
import { yamlMappingAt } from './yaml-mapping';
import { planYamlPlainItem, type YamlPlainItemPlan } from './yaml-plain-list';
import { planYamlEntryRemoval, planYamlItemRemoval, planYamlRemoval } from './yaml-remove';
import { planYamlRename, planYamlRenameAt, type YamlRename } from './yaml-rename';
import { planYamlText } from './yaml-text';
import { planYamlValue } from './yaml-value';

export type {
  SpecInsertion,
  SpecPartData,
  SpecPartEntry,
  SpecPartField,
  SpecPartItem,
  SpecPartListed,
  SpecPartMember,
  SpecPartName,
  SpecPartScheme,
  SpecPartValue,
  SpecPartWays,
  SpecReplacement,
} from './spec-insertion';

/** A stretch taken out of a spec's text: a part's lines, or what a list held an item by. */
export interface SpecRemoval extends SpecReplacement {
  /**
   * Where the caret stands once it is gone. For a part: on the
   * nearest group above it that still stands, so it is in no other
   * part; the text's start where every group above went with it. For a
   * list's item: on the key the list is written under, so it stays in
   * the part that listed it — or where the item stood, where the
   * list's line stays. A place of the text as it was, and of the text
   * left.
   */
  caret: number;
}

/**
 * A part of a spec's text named anew: its key, and every reference of
 * the text that goes through it, each a stretch written anew. No two
 * share a place, and they stand in the order the text writes them.
 */
export interface SpecRenaming {
  stretches: SpecReplacement[];
  /**
   * Where the part's name starts: `from` in the text as it was, `to` in
   * the text written — a reference above the part may be longer or
   * shorter than it was. In the part in both.
   */
  caret: { from: number; to: number };
}

/** A list of a spec's text holding an item it did not — a part named, a word — or one it held no longer. */
export type SpecListedPlan = { kind: 'add'; plan: SpecInsertion } | { kind: 'take'; plan: SpecRemoval };

/**
 * An entry of a part of a spec's text said anew: lines the part did not
 * hold, written as its last, or the entry's own lines written over —
 * with others, or with none. `caret`: a place of the text as it was and
 * of the text left, on the key of the part that holds the entry — or,
 * for a scheme taken out of a way that stands, where that way starts.
 */
export type SpecEntryPlan =
  | { kind: 'add'; plan: SpecInsertion }
  | { kind: 'over'; plan: SpecReplacement; caret: number };

/**
 * Another name for the part that starts at `offset` of `content`: its
 * key, and every reference of the text that goes through the part. A
 * part that goes by a name it says has that value written over, and
 * its key left as it is.
 */
export function planSpecRename(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  offset: number,
  name: string,
): SpecRenaming | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const said = format === 'asyncapi' ? asyncApiSaidNameAt(root, offset) : null;
  if (said !== null) {
    const over = planYamlValue(root, content, said, name);
    return over === null ? null : { stretches: [over], caret: { from: over.offset, to: over.offset } };
  }
  const plan = planYamlRename(root, offset, name);
  if (plan === null) return null;
  if (format !== 'asyncapi') return renaming(plan);
  // What names the part by its name follows it as a reference does.
  const entry = yamlEntryAt(root, offset);
  const place = entry === null ? null : yamlEntryPath(root, entry);
  const uses = place === null ? [] : asyncApiNamedUses(root, place, name.trim());
  return renaming({ ...plan, references: [...plan.references, ...uses].sort((a, b) => a.offset - b.offset) });
}

/** A key and its references as the stretches a tab writes, in the text's order, with where the caret stands. */
function renaming({ key, references }: YamlRename): SpecRenaming {
  const before = references.filter((reference) => reference.offset < key.offset);
  const grown = before.reduce((sum, { offset: start, end, text }) => sum + text.length - (end - start), 0);
  return {
    stretches: [...before, key, ...references.slice(before.length)],
    caret: { from: key.offset, to: key.offset + grown },
  };
}

/**
 * Whether a text is a name the entry written at a place of an OpenAPI
 * text takes: a member of the open set its name is of
 * (`openapi-open-sets`), or — for an example given by name — any name
 * an example goes by (`openapi-examples`).
 */
function nameFitsAt(path: readonly string[], name: string): boolean {
  if (openApiExampleAt(path) === 'named') return openApiExampleNameFits(name);
  const set = openApiNameSetAt(path);
  return set !== null && openApiNameFits(set, name);
}

/**
 * Another name for an entry of `content` that is no part with a row of
 * its own — the content type a body of an OpenAPI text is written
 * under, the status a response of an operation is, the name an example
 * goes by, and the word an operation of an AsyncAPI text is written
 * under in its channel (`asyncapi-names`): its key, and every
 * reference of the text that goes through the entry. The entry is named
 * by where it is written, so the plan is of the text as it stands. No
 * plan for a place whose name the format leaves no page to write, a
 * text the format takes as no name there — a status that is none — and
 * where a rename has none (`yaml-rename`).
 */
export function planSpecName(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  named: SpecPartName,
): SpecRenaming | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  // Of an AsyncAPI text the entry is an operation its channel writes: the other word, while the channel has room.
  const fits =
    format === 'asyncapi'
      ? asyncApiOperationTurn(root, named.path) === named.name
      : nameFitsAt(named.path, named.name.trim());
  if (!fits) return null;
  const plan = planYamlRenameAt(root, named.path, named.name);
  return plan === null ? null : renaming(plan);
}

/**
 * An entry of `content` that is no part with a row of its own, held
 * from now on — a response under a status its operation says none under
 * yet, a body under a content type, a header of a response under its
 * name: written as the last of the map of its kind, what it first says
 * selected, and with that map's key, as the last of what holds it,
 * where the text writes no such map yet — or held no longer: a
 * response's own lines. The entry is named by where it is written, so
 * the plan is of the text as it stands. The caret of lines taken is
 * left on the key of the map that held them, in the operation. An
 * example goes by a name of no set, or by none, and is written and
 * taken out by rules of its own (`exampleEntry`). A word an entry says
 * by reading true is its one line, said or gone (`openapi-flags`).
 *
 * No plan for a place whose names are of no set, a text that is no
 * name of the set there, a name an entry beside it goes by already, a
 * map's key that says something else or would stand in a reference, an
 * entry to take out that is no
 * response, one the operation does not say, its last one, and a map a
 * page cannot change by itself (`yaml-entry-lines`).
 */
export function planSpecEntry(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  entry: SpecPartEntry,
): SpecEntryPlan | null {
  if (!specFormatHasTextSyntax(format) || format === 'asyncapi' || syntax !== 'yaml') return null;
  const { path, held } = entry;
  const name = path[path.length - 1];
  const under = path.slice(0, -1);
  const key = under[under.length - 1];
  const example = openApiExampleAt(path);
  if (example !== null) {
    const text = parseYamlRoot(content);
    return text === null ? null : exampleEntry(text, content, entry, example);
  }
  if (name !== undefined && openApiFlagAt(path)) {
    const text = parseYamlRoot(content);
    return text === null ? null : planYamlEntryLines(text, content, path, held ? openApiFlagSnippet(name) : null);
  }
  const set = openApiNameSetAt(path);
  if (name === undefined || key === undefined || set === null || !openApiNameFits(set, name)) return null;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const beside = mapAt(root, under);
  const said = beside !== null && findPair(beside, name) !== null;
  if (!held) {
    // Of these a page takes out a response alone, while another stands: the format asks every operation for one.
    if (set !== 'status' || beside === null || !said || beside.items.length === 1) return null;
    return planYamlEntryLines(root, content, path, null);
  }
  if (said) return null;
  const snippet = openApiEntrySnippet(set, name, openApiBodyRuleOf(content));
  if (beside !== null) return planYamlEntryLines(root, content, path, snippet);
  // No map of the kind yet: its key is written with its first entry, where what holds it says none under that key
  // and is no reference, which says what another says.
  const holder = mapAt(root, under.slice(0, -1));
  if (holder === null || findPair(holder, key) !== null || findPair(holder, '$ref') !== null) return null;
  return planYamlEntryLines(root, content, under, snippetUnder(key, snippet));
}

/**
 * An example what holds it gives from now on — a content type, a
 * parameter or a header of an OpenAPI text — under a name its author
 * chose: written as the last of the examples the holder names, with
 * their map's key where the text writes none yet. Or one it gives no
 * longer: its own lines, the map's key with its last, and the lines of
 * the one it gave with no name.
 *
 * A holder gives its examples by name or one with no name, never both
 * (`openapi-examples`): where it gives one with no name, that one's
 * lines are written over by the map of the two — itself under a name,
 * saying what it said as the text wrote it, and the new one beside it.
 *
 * No plan for a text that is no name, a name an example beside it goes
 * by — the name the one with no name takes, too — one with no name to
 * write, a holder written as a reference or that gives its examples
 * both ways, an example to take out that is not there, and a map a page
 * cannot change by itself (`yaml-entry-lines`).
 */
function exampleEntry(
  root: YAMLMap,
  content: string,
  { path, held }: SpecPartEntry,
  example: 'named' | 'unnamed',
): SpecEntryPlan | null {
  const name = path[path.length - 1];
  const under = path.slice(0, -1);
  if (example === 'unnamed') return held ? null : planYamlEntryLines(root, content, path, null);
  const beside = yamlMappingAt(root, under);
  const said = beside !== null && findPair(beside, name) !== null;
  if (!held) {
    if (!said || !yamlEntryTakesAt(root, content, path)) return null;
    // The map's key goes with its last entry: a key left over none says another thing than one that is not there.
    return planYamlEntryLines(root, content, beside.items.length === 1 ? under : path, null);
  }
  const gives = under.slice(0, -1);
  const holder = yamlMappingAt(root, gives);
  if (said || !openApiExampleNameFits(name) || holder === null || findPair(holder, '$ref') !== null) return null;
  const snippet = openApiExampleSnippet(name, gives);
  const named = findPair(holder, OPENAPI_EXAMPLES) !== null;
  if (findPair(holder, OPENAPI_EXAMPLE) !== null) {
    const single = [...gives, OPENAPI_EXAMPLE];
    const written = named || name === OPENAPI_EXAMPLE ? null : yamlEntrySaidAt(root, content, single);
    return written === null ? null : planYamlEntryLines(root, content, single, openApiExamplesNamed(written, snippet));
  }
  if (beside !== null) return planYamlEntryLines(root, content, path, snippet);
  // No map of them yet: its key is written with its first example, where the holder says none under it.
  return named ? null : planYamlEntryLines(root, content, under, snippetUnder(OPENAPI_EXAMPLES, snippet));
}

/**
 * A value of data of `content` written anew whole — what an example of
 * an OpenAPI text says (`openapi-examples`): the lines of its entry
 * written over by the value the JSON is, as the text's syntax writes it
 * under the entry's key (`yaml-data`). The value is named by where it
 * is written, so the plan is of the text as it stands. The caret is
 * left on the key of what holds the entry.
 *
 * No plan for a place that holds no data, a text that is no JSON, a
 * value the text does not write yet, the value it writes already, and
 * an entry a page cannot write by itself (`yaml-entry-lines`).
 */
export function planSpecData(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  data: SpecPartData,
): Extract<SpecEntryPlan, { kind: 'over' }> | null {
  if (!specFormatHasTextSyntax(format) || format === 'asyncapi' || syntax !== 'yaml') return null;
  const keyword = data.path[data.path.length - 1];
  if (keyword === undefined || !openApiDataAt(data.path)) return null;
  const written = yamlDataLines(keyword, data.json);
  const root = parseYamlRoot(content);
  if (root === null || 'fault' in written) return null;
  const over = planYamlEntryLines(root, content, data.path, { lines: written.lines, token: keyword });
  if (over === null || over.kind !== 'over') return null;
  return content.slice(over.plan.offset, over.plan.end) === over.plan.text ? null : over;
}

/**
 * A field a part of `content` does not say yet, written as the part's
 * last lines with its first value selected: the text a page had typed
 * for it, where it had one, in the place of the field's first text. The
 * part is named by where it is written, so the plan is of the text as
 * it stands.
 */
export function planSpecField(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  field: SpecPartField,
): SpecInsertion | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const plan =
    format === 'asyncapi'
      ? asyncApiFieldPlan(root, field)
      : openApiFieldPlan(root, field, readDeclaredSpecVersion(content, 'openapi'));
  if (plan === null) return null;
  const said = field.text === undefined ? plan.snippet : snippetSaying(plan.snippet, yamlScalar(field.text));
  return placeYamlSnippet(content, root, { ...plan, snippet: said });
}

/**
 * A plain value of `content` saying another text. The value is named by
 * where it is written, so the plan is of the text as it stands, and of
 * the kind the text writes there: no plan for a text that is no number
 * where it writes a number. A value said to take lines is a text
 * wherever the text writes a string, and is written as one.
 */
export function planSpecValue(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  value: SpecPartValue,
): SpecReplacement | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  return (value.lines === true ? planYamlText : planYamlValue)(root, content, value.path, value.text);
}

/**
 * A list of `content` naming a part from now on — a reference to it
 * written as the list's last item, the list's key with it where the
 * text writes none yet — or naming one no longer: the lines of the
 * first item that is that reference, the list's key with its last. The
 * list is named by where it is written and the item by the reference
 * it is, so the plan is of the text as it stands. No plan for a list a
 * page cannot change by itself, a part the list names already, and a
 * reference it does not hold. Of an OpenAPI text the list is one of
 * parameters (`openApiListed`). A list of an AsyncAPI text that names
 * its parts by their names (`asyncapi-relations`) takes the part's name
 * as a word, in the style it stands in (`yaml-plain-list`).
 */
export function planSpecListed(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  listed: SpecPartListed,
): SpecListedPlan | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const rule = format === 'asyncapi' ? asyncApiRuleWritten(root) : null;
  // A list that names its parts by their names is one of words: the part's name joins it, or leaves it.
  if (rule !== null && asyncApiNamesAt(rule, listed.path)) {
    return plainListed(planYamlPlainItem(root, content, listed.path, listed.written, listed.listed));
  }
  const list = yamlListAt(root, content, listed.path);
  if (list === null) return null;
  if (format !== 'asyncapi') return openApiListed(content, root, list, listed);
  const index = asyncApiListedIndex(list.items, listed.written);
  if (listed.listed) {
    const written = index === -1 ? asyncApiListedPlan(root, listed) : null;
    const plan = written === null ? null : placeYamlSnippet(content, root, written);
    return plan === null ? null : { kind: 'add', plan };
  }
  const plan = index === -1 ? null : planYamlItemRemoval(content, root, list, index);
  return plan === null ? null : { kind: 'take', plan: { ...plan, caret: list.holder ?? 0 } };
}

/** A word a list of plain values holds from now on, or no longer, as a list's plan. */
function plainListed(written: YamlPlainItemPlan | null): SpecListedPlan | null {
  if (written === null) return null;
  return written.kind === 'add' ? written : { kind: 'take', plan: { ...written.plan, caret: written.caret } };
}

/** Whether what a list is written under says what another says: a reference, which takes no list of its own. */
function namesAnother(root: YAMLMap, path: readonly string[]): boolean {
  const holder = mapAt(root, path.slice(0, -1));
  return holder !== null && findPair(holder, '$ref') !== null;
}

/**
 * A list of parameters of an OpenAPI text naming a reusable parameter
 * from now on: a reference to it written as the list's last item, the
 * list's key with it where the text writes none yet. A parameter is
 * taken out as what its row is, whatever it is written as, so a page
 * takes no reference out here. No plan for one the list names already,
 * and under a holder written as a reference.
 */
function openApiListed(content: string, root: YAMLMap, list: YamlList, listed: SpecPartListed): SpecListedPlan | null {
  if (!listed.listed || namesAnother(root, listed.path)) return null;
  if (openApiListedIndex(list.items, listed.written) !== -1) return null;
  const written = openApiListedPlan(root, listed, openApiPartsKeptOf(content));
  const plan = written === null ? null : placeYamlSnippet(content, root, written);
  return plan === null ? null : { kind: 'add', plan };
}

/**
 * A list of `content` holding from now on an item written in place
 * under a name — a parameter an operation or a path item of an OpenAPI
 * text writes itself: its name, where a call carries it and a schema of
 * one type, written as the list's last item with the type selected, the
 * list's key with it where the text writes none yet. The list is named
 * by where it is written, so the plan is of the text as it stands.
 *
 * No plan for a place that is no such list, a text that is no name
 * there, a name the list holds a parameter under already in the place
 * it would be given — written in place, or named by a reference — a
 * list a page cannot change by itself, and one under a holder written
 * as a reference.
 */
export function planSpecItem(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  item: SpecPartItem,
): SpecInsertion | null {
  if (!specFormatHasTextSyntax(format) || format === 'asyncapi' || syntax !== 'yaml') return null;
  const { path, name, carried } = item;
  if (!openApiParametersAt(path)) return null;
  const place = openApiParameterPlace(path, name, carried);
  if (!openApiParameterFits(place, name)) return null;
  const root = parseYamlRoot(content);
  const list = root === null ? null : yamlListAt(root, content, path);
  if (root === null || list === null || namesAnother(root, path)) return null;
  if (openApiParameterIndex(root, list.items, name, place) !== -1) return null;
  return placeYamlSnippet(content, root, {
    snippet: openApiParameterSnippet(name, place, openApiBodyRuleOf(content)),
    section: { path: [...path], seq: true },
  });
}

/**
 * A list of plain values of `content` holding a value from now on —
 * written as its last item, in the style the list stands in, its key
 * with it where the text writes none yet — or holding it no longer: the
 * first item that says it, the list's key with its last. The list is
 * named by where it is written and the item by what it says — a word,
 * or a value of the kind the member says — so the plan is of the text
 * as it stands. No plan for a list a page cannot change by itself, a
 * text that is no value of that kind, a value the list holds already,
 * and one it does not hold.
 *
 * The scopes a way to sign in asks of a scheme are a list that stays
 * (`openapi-security`, `asyncapi-security`): its last word goes by
 * itself, and the scheme's name is left saying an empty list.
 */
export function planSpecMember(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  member: SpecPartMember,
): SpecListedPlan | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  const { path, text, held, kind } = member;
  if (root === null) return null;
  const rule = format === 'asyncapi' ? asyncApiRuleWritten(root) : null;
  const stays = format === 'asyncapi' ? rule !== null && asyncApiScopesAt(rule, path) : openApiScopesAt(path);
  return plainListed(planYamlPlainItem(root, content, path, text, held, kind, stays));
}

/** What a parsed text says, as plain values; undefined for one whose aliases cannot be written out. */
function saidBy(doc: Document): unknown {
  try {
    return doc.toJS();
  } catch {
    return undefined;
  }
}

/**
 * An operation of `content` saying whose its ways to sign in are from
 * now on: no list of its own, to take the document's; an empty one, for
 * no sign-in; or its own, which starts as the document's ways written
 * out under it. The operation's list is named by where it is written,
 * and the document's ways are read off the same text, so the plan is of
 * the text as it stands. No plan for a place that is no operation's
 * list, and for one a page cannot write by itself.
 */
export function planSpecWays(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  ways: SpecPartWays,
): SpecEntryPlan | null {
  if (!specFormatHasTextSyntax(format) || format === 'asyncapi' || syntax !== 'yaml') return null;
  if (!openApiSignInAt(ways.path)) return null;
  const doc = parseSpecDocument(content);
  const root = doc?.contents;
  const said = doc === null ? undefined : saidBy(doc);
  if (!isMap(root) || said === undefined) return null;
  const asked = openApiSecurityNamed(own(said, 'security'));
  const snippet = openApiWaysSnippet(root, asked, ways.whose, openApiPartsKeptOf(content));
  return planYamlEntryLines(root, content, ways.path, snippet);
}

/**
 * A way to sign in of `content` needing a scheme from now on — one line
 * more, as the way's last — a list of ways taking it as a way of its
 * own, the list's last, or a way needing a scheme no longer: the
 * scheme's own lines, the way's with its last scheme, the list's key
 * with its last way — which for an operation is the document's ways
 * again. The way and the list are named by where they are written, so
 * the plan is of the text as it stands. The caret of lines taken is
 * left in the way while it stands, on its list's key once it is gone,
 * and above the list where that went too.
 *
 * A part of an AsyncAPI text that names its schemes by their names
 * (`asyncapi-security`) writes its ways the same way, and its list
 * takes its first way with its key, there being no document's ways for
 * it to take.
 *
 * No plan for a place that is neither, a list a page cannot change by
 * itself, one of an OpenAPI text that holds no way yet, a scheme the
 * way names already, and one it does not name.
 */
export function planSpecScheme(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  scheme: SpecPartScheme,
): SpecEntryPlan | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const { path, name, held } = scheme;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const rule = format === 'asyncapi' ? asyncApiRuleWritten(root) : null;
  const place = format === 'asyncapi' ? rule !== null && asyncApiSecurityAt(rule, path) : openApiSecurityAt(path);
  if (place === null || place === false) return null;
  const list = yamlListAt(root, content, place === 'list' ? path : path.slice(0, -1));
  // A part of an AsyncAPI text says its own ways alone, so its list takes its first way; an operation of an
  // OpenAPI text says whose its ways are first.
  if (list === null || (list.items.length === 0 && !(format === 'asyncapi' && place === 'list'))) return null;
  if (place === 'list') {
    if (!held || name === null) return null;
    const plan = placeYamlSnippet(content, root, {
      snippet: openApiSchemeSnippet(name),
      section: { path: [...path], seq: true },
    });
    return plan === null ? null : { kind: 'add', plan };
  }
  const index = Number(path[path.length - 1]);
  const way = list.items[index];
  if (!isMap(way)) return null;
  const pair = name === null ? null : findPair(way, name);
  if (held) {
    if (name === null || pair !== null) return null;
    const plan = placeYamlSnippet(content, root, {
      snippet: openApiSchemeSnippet(name),
      section: { path: [...path], seq: false },
    });
    return plan === null ? null : { kind: 'add', plan };
  }
  if (name !== null && pair === null) return null;
  // A way goes with the last scheme it names, and one that names none goes whole.
  if (way.items.length === (pair === null ? 0 : 1)) {
    const plan = planYamlItemRemoval(content, root, list, index);
    const caret = list.items.length > 1 ? list.key : list.holder;
    return plan === null ? null : { kind: 'over', plan, caret: caret ?? 0 };
  }
  const key = nodeRange(pair?.key)?.[0];
  const start = nodeRange(way)?.[0];
  const plan = key === undefined ? null : planYamlEntryRemoval(content, root, key);
  return plan === null || start === undefined ? null : { kind: 'over', plan, caret: start };
}

/** The part with this outline key taken out of `content`, the text `groups` were read from; a group is no part. */
export function planSpecRemoval(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  groups: readonly SpecOutlineNode[],
  outlineKey: string,
): SpecRemoval | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const steps = walkOutlineChain(groups, findOutlineChain(groups, outlineKey));
  const part = steps[steps.length - 1]?.node;
  if (part === undefined || part.kind === 'group' || part.offset === null) return null;
  const root = parseYamlRoot(content);
  if (root === null) return null;
  // A part a list holds starts where its item does; any other where its key does.
  const item = yamlItemAt(root, content, part.offset);
  const plan =
    item === null
      ? planYamlRemoval(content, root, part.offset)
      : item.list === null
        ? null
        : planYamlItemRemoval(content, root, item.list, item.index);
  if (plan === null) return null;
  const above = steps
    .slice(0, -1)
    .reverse()
    .find(({ node }) => node.offset !== null && node.offset < plan.offset);
  return { ...plan, caret: above?.node.offset ?? 0 };
}
