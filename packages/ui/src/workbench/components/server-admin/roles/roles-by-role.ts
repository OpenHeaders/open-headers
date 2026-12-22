/**
 * roles-by-role — the Roles and permissions pane's "By role" view as
 * data: a card a role, a line a thing the role does something with, the
 * line the verbs of its acts on the thing. Read from the table every
 * server enforces; kept free of React so the page's shape is tested
 * without rendering.
 *
 * A workspace's roles each hold every act of the one before, so a card
 * there says only what its role adds and opens with a sentence naming
 * the role it builds on. A server's two roles stand apart: each card
 * says everything its role does.
 */

import type { Act, ServerAct, WorkspaceAct } from '@openheaders/core/identity';
import type { WorkspaceRole } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import { type RoleColumn, SERVER_ROLE_COLUMNS, WORKSPACE_ROLE_COLUMNS } from './role-columns';
import { SERVER_THINGS, serverActsOf, WORKSPACE_THINGS, workspaceActsOf } from './role-things';
import { ACT_VERB, SERVER_THING_NAME, WORKSPACE_THING_NAME } from './role-words';

export interface RoleCardLine {
  readonly thing: string;
  readonly nameKey: MessageKey;
  readonly verbs: readonly MessageKey[];
}

export interface RoleCard {
  /** The role as the table names it. */
  readonly id: string;
  readonly nameKey: MessageKey;
  /** The sentence naming the role this card adds to; `null` where the card says everything its role does. */
  readonly buildsOnKey: MessageKey | null;
  /** The things the card says something of, in the page's order. */
  readonly lines: readonly RoleCardLine[];
}

interface ThingActs<A extends Act> {
  readonly thing: string;
  readonly nameKey: MessageKey;
  readonly acts: readonly A[];
}

/** The sentence a card opens with, by the role it builds on; an owner is built on by none. */
const EVERYTHING_OF: Readonly<Record<Exclude<WorkspaceRole, 'owner'>, MessageKey>> = {
  viewer: 'workbench.settings.rolesPane.buildsOn.viewer',
  editor: 'workbench.settings.rolesPane.buildsOn.editor',
};
const SENTENCE_BY_ROLE: ReadonlyMap<string, MessageKey> = new Map(Object.entries(EVERYTHING_OF));

function linesOf<A extends Act>(things: ReadonlyArray<ThingActs<A>>, said: (act: A) => boolean): RoleCardLine[] {
  return things
    .map(({ thing, nameKey, acts }) => ({ thing, nameKey, verbs: acts.filter(said).map((act) => ACT_VERB[act]) }))
    .filter((line) => line.verbs.length > 0);
}

const WORKSPACE_THING_ACTS: ReadonlyArray<ThingActs<WorkspaceAct>> = WORKSPACE_THINGS.map((thing) => ({
  thing,
  nameKey: WORKSPACE_THING_NAME[thing],
  acts: workspaceActsOf(thing),
}));

const SERVER_THING_ACTS: ReadonlyArray<ThingActs<ServerAct>> = SERVER_THINGS.map((thing) => ({
  thing,
  nameKey: SERVER_THING_NAME[thing],
  acts: serverActsOf(thing),
}));

/** A viewer's card, then what an editor adds to it, then what an owner adds to that. */
export const WORKSPACE_ROLE_CARDS: readonly RoleCard[] = WORKSPACE_ROLE_COLUMNS.map((column, at) => {
  const before: RoleColumn<WorkspaceAct> | undefined = WORKSPACE_ROLE_COLUMNS[at - 1];
  return {
    id: column.id,
    nameKey: column.nameKey,
    buildsOnKey: before === undefined ? null : (SENTENCE_BY_ROLE.get(before.id) ?? null),
    lines: linesOf(WORKSPACE_THING_ACTS, (act) => column.acts.has(act) && before?.acts.has(act) !== true),
  };
});

/** The role that creates workspaces and the administrator, each with everything it does. */
export const SERVER_ROLE_CARDS: readonly RoleCard[] = SERVER_ROLE_COLUMNS.map((column) => ({
  id: column.id,
  nameKey: column.nameKey,
  buildsOnKey: null,
  lines: linesOf(SERVER_THING_ACTS, (act) => column.acts.has(act)),
}));
