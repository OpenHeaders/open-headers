/**
 * A spec's outline — its shapes, whatever format the text is of. The
 * editor's structure pane is computed from the source text and never
 * stored (the spec text is the source of truth; the outline recomputes
 * on the parse-on-idle result).
 *
 * Each format derives its own groups (`openapi-outline`,
 * `asyncapi-outline`, `proto-outline`, `graphql-outline`); the Files
 * group is entity data (`spec.files`), composed by the pane. What is
 * here is what they share: a row's shape, and where a row's part sits
 * in the text its outline was derived from.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { ProtoStreamingShape } from '@openheaders/core/proto';
import type { SpecInsertTarget } from './spec-outline-insert';

export type SpecOutlineKind =
  | 'group'
  // OpenAPI documents (`openapi-outline.ts` derives these; `component`
  // is a reusable part of any kind but a schema and a security scheme).
  | 'server'
  | 'tag'
  | 'path'
  | 'webhook'
  | 'operation'
  | 'schema'
  | 'securityScheme'
  | 'securityRequirement'
  // Protobuf documents (`proto-outline.ts` derives these).
  | 'package'
  | 'import'
  | 'service'
  | 'rpc'
  | 'message'
  | 'enum'
  // AsyncAPI documents (`asyncapi-outline.ts` derives these; server /
  // operation / message / schema kinds are shared; `component` is a
  // reusable part of any other kind).
  | 'channel'
  | 'component'
  // GraphQL schemas (`graphql-outline.ts` derives these; `enum` is
  // shared with Protobuf).
  | 'type'
  | 'field'
  | 'interface'
  | 'union'
  | 'enumValue'
  | 'input'
  | 'inputField'
  | 'scalar'
  | 'directive';

export interface SpecOutlineNode {
  /** Stable tree key — kind-prefixed path so expansion survives recomputes. */
  key: string;
  label: string;
  kind: SpecOutlineKind;
  /** Character offset of the node's source position; null when the
   *  section is absent from the document (group header only). */
  offset: number | null;
  /** Character offset just past the node's source text — the editor's
   *  section highlight spans offset..end. Absent when the parser gives
   *  no end (protobuf census rows) — the highlight falls back to the
   *  node's own line. */
  end?: number;
  /** HTTP verb, uppercased — operation nodes only. */
  method?: string;
  /** Call shape from the `stream` keywords — rpc nodes only. */
  streaming?: ProtoStreamingShape;
  /** Operation direction — AsyncAPI operation nodes only. */
  action?: AsyncApiOperationAction;
  /** Wire protocol chip — AsyncAPI server nodes only. */
  protocol?: string;
  /** `[String!]!` — the declared type beside a GraphQL field / input field row. */
  typeText?: string;
  /** The row is deprecated — GraphQL fields, arguments and enum values. */
  deprecated?: boolean;
  /** What an Add on the part writes into the text — absent on a part
   *  that takes none. Each format says it of its own text; whether the
   *  text is written in a syntax the snippets come in is the reader's
   *  to ask (`specAcceptsInserts`). */
  insert?: SpecInsertTarget;
  children: SpecOutlineNode[];
}

/** A part's place in the text: where it starts and, when the parser says, where it ends. */
export interface SpecOutlineSpan {
  offset: number;
  end?: number;
}

/** The outline key of a spec's file — the Files group is entity data, composed beside the derived groups. */
export function specFileOutlineKey(fileUid: string): string {
  return `file:${fileUid}`;
}

/**
 * Where the part with this outline key sits in the text the groups
 * were derived from. A file's key is the top of the text: the one root
 * file is the open buffer. Null for a key the outline does not hold, or
 * a group whose section is absent from the document.
 */
export function findSpecOutlineSpan(groups: readonly SpecOutlineNode[] | null, key: string): SpecOutlineSpan | null {
  if (key.startsWith('file:')) return { offset: 0 };
  const pending = [...(groups ?? [])];
  for (let node = pending.shift(); node !== undefined; node = pending.shift()) {
    if (node.key === key) {
      return node.offset === null
        ? null
        : { offset: node.offset, ...(node.end !== undefined ? { end: node.end } : {}) };
    }
    pending.push(...node.children);
  }
  return null;
}
