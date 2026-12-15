/**
 * The reader of an OpenAPI document — which of its entries are parts,
 * read off the text and never stored. How a part is found, what it
 * names and what names it is every format's reader's (`spec-reading`).
 *
 * A part is an entry the outline has a row for: a server, a tag, a
 * path, a webhook, an operation of either, a security requirement, a
 * reusable part of any kind. It is known by where it is written and by
 * its row's outline key (`openapi-part-keys`), so a name in the
 * document leads to its part only where the outline holds one.
 *
 * A server is named by the name it goes by, where it goes by one by
 * the version the text declares (`openapi-servers`), and by its URL
 * where it goes by none. A text that says where it is served in parts
 * has a server for each address it is served at, written where the
 * text says what makes it one.
 *
 * A reusable part is written where the text keeps its kind, by the
 * version it declares (`openapi-parts`), and goes by the same key
 * wherever that is.
 *
 * An operation is written under its path item: under its path or its
 * webhook, or — where that is written as a reference — under the
 * reusable path item the reference names, which is where the operation
 * is then written. It says the path or the webhook it is listed under,
 * since its own place does not. Which operations a path item writes,
 * and the method a call of each is sent with, go by the version the
 * text declares (`openapi-operations`). So does what its bodies say
 * beside their schema (`openapi-bodies`).
 *
 * What refers to a part is said of the innermost part the reference is
 * written in: an operation before its path, a reusable part before
 * nothing.
 */

import type { OpenApiBodyRule } from '@openheaders/core/openapi-bodies';
import type { OpenApiOperationRule } from '@openheaders/core/openapi-operations';
import type { OpenApiPartRule } from '@openheaders/core/openapi-parts';
import type { OpenApiServerRule } from '@openheaders/core/openapi-servers';
import type { OpenApiSignInRule } from '@openheaders/core/openapi-sign-in';
import type { OpenApiTagRule } from '@openheaders/core/openapi-tags';
import { readDeclaredSpecVersion, type SpecVersion } from '@openheaders/core/spec-version';
import type { Document } from 'yaml';
import { openApiBodyRuleOf } from './openapi-bodies';
import { openApiOperationRuleOf, openApiOperationsIn } from './openapi-operations';
import {
  OPENAPI_COMPONENT_KINDS,
  type OpenApiComponentKind,
  openApiComponentKey,
  openApiOperationKey,
  openApiPathKey,
  openApiSecurityKey,
  openApiServerKey,
  openApiTagKey,
  openApiWebhookKey,
  openApiWebhookOperationKey,
} from './openapi-part-keys';
import { openApiPartRuleOf, openApiPartsSection } from './openapi-parts';
import { openApiSignInRuleOf } from './openapi-security';
import { openApiAddressServers, openApiServerRuleOf, openApiServersOf } from './openapi-servers';
import { openApiTagRuleOf } from './openapi-tags';
import { isRecord, type Json, list, own, valueAt } from './spec-doc-values';
import type { SpecOutlineNode } from './spec-outline';
import {
  heldOutlineKeys,
  SpecDocumentReading,
  type SpecFollowed,
  type SpecPart,
  type SpecReading,
  type SpecUse,
} from './spec-reading';

/** What a part is, by the section it is written under; an operation is of `operations`, wherever its path item stands. */
export type OpenApiPartKind =
  | 'servers'
  | 'tags'
  | 'paths'
  | 'webhooks'
  | 'operations'
  | 'security'
  | OpenApiComponentKind;

export interface OpenApiPart extends SpecPart<OpenApiPartKind> {
  /** The path or the webhook an operation is listed under; its name is what its path item writes it under. */
  under?: OpenApiPart;
  /** The method a call of an operation is sent with. */
  method?: string;
}

export type OpenApiFollowed = SpecFollowed;

export type OpenApiUse = SpecUse<OpenApiPart>;

export interface OpenApiReading extends SpecReading<OpenApiPart> {
  /** The version the text declares; null for a text that declares none. */
  declared: SpecVersion | null;
  /** How the text's path items write their operations: its declared version's way. */
  operationRule: OpenApiOperationRule;
  /** What the text's tags say of themselves: its declared version's way (`openapi-tags`). */
  tagRule: OpenApiTagRule;
  /** What the text's servers say of themselves: its declared version's way (`openapi-servers`). */
  serverRule: OpenApiServerRule;
  /** What the text's bodies say beside their schema: its declared version's way (`openapi-bodies`). */
  bodyRule: OpenApiBodyRule;
  /** What the text's security schemes say of themselves: its declared version's way (`openapi-security`). */
  signInRule: OpenApiSignInRule;
  /** Where the text keeps its reusable parts: its declared version's way (`openapi-parts`). */
  partRule: OpenApiPartRule;
  servers: readonly OpenApiPart[];
  /** The tags, in the order the document's list writes them. */
  tags: readonly OpenApiPart[];
  paths: readonly OpenApiPart[];
  webhooks: readonly OpenApiPart[];
  security: readonly OpenApiPart[];
  /** The operations a path or a webhook lists, in the order its path item writes them. */
  operationsOf(holder: OpenApiPart): readonly OpenApiPart[];
  /** The reusable parts of one kind, in the order the document writes them. */
  componentsOf(kind: OpenApiComponentKind): readonly OpenApiPart[];
}

function entryNames(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

/** A name a list's entry says of itself, as the outline reads one: a word or a number. */
function saidName(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

class Reading extends SpecDocumentReading<OpenApiPart> implements OpenApiReading {
  readonly declared: SpecVersion | null;
  readonly operationRule: OpenApiOperationRule;
  readonly tagRule: OpenApiTagRule;
  readonly serverRule: OpenApiServerRule;
  readonly bodyRule: OpenApiBodyRule;
  readonly signInRule: OpenApiSignInRule;
  readonly partRule: OpenApiPartRule;
  readonly servers: OpenApiPart[] = [];
  readonly tags: OpenApiPart[] = [];
  readonly paths: OpenApiPart[] = [];
  readonly webhooks: OpenApiPart[] = [];
  readonly security: OpenApiPart[] = [];
  private readonly operations = new Map<OpenApiPart, OpenApiPart[]>();
  private readonly components = new Map<OpenApiComponentKind, OpenApiPart[]>();

  constructor(doc: Document, content: string, root: Json, held: ReadonlySet<string>) {
    super(doc, content, root, held);
    this.declared = readDeclaredSpecVersion(content, 'openapi');
    this.operationRule = openApiOperationRuleOf(content);
    this.tagRule = openApiTagRuleOf(content);
    this.serverRule = openApiServerRuleOf(content);
    this.bodyRule = openApiBodyRuleOf(content);
    this.signInRule = openApiSignInRuleOf(content);
    this.partRule = openApiPartRuleOf(content);
    if (this.serverRule.inParts) {
      openApiAddressServers(root).forEach(({ url, path }, index) => {
        this.add(this.servers, { kind: 'servers', name: url, path, outlineKey: openApiServerKey(index) });
      });
    } else {
      const named = openApiServersOf(this).names;
      list(root.servers).forEach((server, index) => {
        const name = named.get(index) ?? saidName(own(server, 'url')) ?? `servers[${index}]`;
        this.add(this.servers, {
          kind: 'servers',
          name,
          path: ['servers', String(index)],
          outlineKey: openApiServerKey(index),
        });
      });
    }
    list(root.tags).forEach((tag, index) => {
      const said = saidName(own(tag, 'name'));
      const part: OpenApiPart = {
        kind: 'tags',
        name: said ?? `tags[${index}]`,
        path: ['tags', String(index)],
        outlineKey: openApiTagKey(said, index),
      };
      this.add(this.tags, part);
    });
    for (const name of entryNames(root.paths)) {
      const path: OpenApiPart = { kind: 'paths', name, path: ['paths', name], outlineKey: openApiPathKey(name) };
      this.addPathItem(this.paths, path, (written) => openApiOperationKey(name, written));
    }
    for (const name of entryNames(root.webhooks)) {
      const webhook: OpenApiPart = {
        kind: 'webhooks',
        name,
        path: ['webhooks', name],
        outlineKey: openApiWebhookKey(name),
      };
      this.addPathItem(this.webhooks, webhook, (written) => openApiWebhookOperationKey(name, written));
    }
    for (const kind of OPENAPI_COMPONENT_KINDS) {
      const listed: OpenApiPart[] = [];
      const section = openApiPartsSection(this, kind);
      if (section !== null) {
        for (const name of entryNames(valueAt(root, section))) {
          this.add(listed, { kind, name, path: [...section, name], outlineKey: openApiComponentKey(kind, name) });
        }
      }
      this.components.set(kind, listed);
    }
    list(root.security).forEach((requirement, index) => {
      const schemes = entryNames(requirement);
      const part: OpenApiPart = {
        kind: 'security',
        name: schemes.length > 0 ? schemes.join(' + ') : `security[${index}]`,
        path: ['security', String(index)],
        outlineKey: openApiSecurityKey(index),
      };
      this.add(this.security, part);
    });
  }

  operationsOf(holder: OpenApiPart): readonly OpenApiPart[] {
    return this.operations.get(holder) ?? [];
  }

  componentsOf(kind: OpenApiComponentKind): readonly OpenApiPart[] {
    return this.components.get(kind) ?? [];
  }

  private add(listed: OpenApiPart[], part: OpenApiPart): boolean {
    if (!this.hold(part)) return false;
    listed.push(part);
    return true;
  }

  /** A path or a webhook, and the operations the path item it is — or names by a reference — writes. */
  private addPathItem(listed: OpenApiPart[], holder: OpenApiPart, operationKey: (name: string) => string): void {
    if (!this.add(listed, holder)) return;
    const item = this.follow(valueAt(this.root, holder.path), holder.path);
    const operations: OpenApiPart[] = [];
    for (const { names, method } of openApiOperationsIn(this.operationRule, item.value)) {
      const name = names[names.length - 1];
      const operation: OpenApiPart = {
        kind: 'operations',
        name,
        path: [...item.path, ...names],
        outlineKey: operationKey(name),
        under: holder,
        method,
      };
      this.add(operations, operation);
    }
    this.operations.set(holder, operations);
  }

  /** The innermost part a place is written in. */
  protected holderOf(path: readonly string[]): OpenApiUse {
    for (let depth = path.length; depth > 0; depth--) {
      const part = this.partAt(path.slice(0, depth));
      if (part !== undefined) return { name: part.name, part };
    }
    return { name: path[0] ?? '' };
  }
}

/**
 * Read an OpenAPI document for its parts. `groups` is the outline of
 * the same text: a part is one only where the outline has its row. Null
 * for a text whose root is no mapping.
 */
export function readOpenApiDocument(
  doc: Document,
  content: string,
  groups: readonly SpecOutlineNode[],
): OpenApiReading | null {
  const root: unknown = doc.toJS();
  return isRecord(root) ? new Reading(doc, content, root, heldOutlineKeys(groups)) : null;
}
