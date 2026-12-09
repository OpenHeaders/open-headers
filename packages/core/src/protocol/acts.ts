/**
 * The acts wire type — a server telling one person's connected host
 * what that person may do (the Permissions plan, section 2). Sent only
 * to the person's own sockets, and only by a server whose WELCOME said
 * `tellsActs`.
 *
 * One type, two forms, told apart by `whole`:
 *
 *   - whole — right after the greeting: everything the person holds.
 *     It replaces what the host kept, and carries every act the server
 *     knows so the host can tell "not held" from "not known there".
 *   - a change — only what differs: each workspace named points at its
 *     new list, and one the person lost points at an empty list. The
 *     server's acts ride only when they differ.
 *
 * A workspace's acts are a list of names; each distinct list is carried
 * once and a workspace points at its place. Names are open text: a
 * server may name an act this build does not know, and the receiver
 * leaves that name aside. The message names no person and no role.
 */

import * as v from 'valibot';

export const SYNC_ACTS_TYPE = 'oh.sync.acts' as const;

export interface SyncActsWholeMessage {
  type: typeof SYNC_ACTS_TYPE;
  whole: true;
  /** Every act the server knows. */
  known: readonly string[];
  /** The server's acts the person holds. */
  server: readonly string[];
  /** Each distinct list of a workspace's acts, once. */
  lists: ReadonlyArray<readonly string[]>;
  /** Workspace id → the place of its list in `lists`. A workspace absent here holds nothing. */
  workspaces: Readonly<Record<string, number>>;
}

export interface SyncActsChangeMessage {
  type: typeof SYNC_ACTS_TYPE;
  whole: false;
  /** The server's acts the person holds now; absent when they did not change. */
  server?: readonly string[];
  lists: ReadonlyArray<readonly string[]>;
  /** Only the workspaces whose list changed; one that points at an empty list is lost. */
  workspaces: Readonly<Record<string, number>>;
}

export type SyncActsMessage = SyncActsWholeMessage | SyncActsChangeMessage;

const ActNamesSchema = v.array(v.string());
const ListsSchema = v.array(ActNamesSchema);
const WorkspacesSchema = v.record(v.string(), v.pipe(v.number(), v.integer(), v.minValue(0)));

const SyncActsWholeMessageSchema = v.object({
  type: v.literal(SYNC_ACTS_TYPE),
  whole: v.literal(true),
  known: ActNamesSchema,
  server: ActNamesSchema,
  lists: ListsSchema,
  workspaces: WorkspacesSchema,
}) satisfies v.GenericSchema<SyncActsWholeMessage>;

const SyncActsChangeMessageSchema = v.object({
  type: v.literal(SYNC_ACTS_TYPE),
  whole: v.literal(false),
  server: v.optional(ActNamesSchema),
  lists: ListsSchema,
  workspaces: WorkspacesSchema,
}) satisfies v.GenericSchema<SyncActsChangeMessage>;

/** A workspace that points at no list makes the whole message unreadable, so it is refused whole. */
export const SyncActsMessageSchema = v.pipe(
  v.variant('whole', [SyncActsWholeMessageSchema, SyncActsChangeMessageSchema]),
  v.check((message) => Object.values(message.workspaces).every((place) => place < message.lists.length)),
) satisfies v.GenericSchema<SyncActsMessage>;
