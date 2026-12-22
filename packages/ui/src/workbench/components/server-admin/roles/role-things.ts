/**
 * role-things — the things a role's acts are about: the rows of the
 * Roles and permissions pane.
 *
 * An act's name is a thing and a verb (`rule:create`), so a thing holds
 * the acts whose names start with it, in the table's order. The two
 * lists give the things their order on the page — the workspace's as the
 * sidebar has them, the server's as its administration has them.
 */

import { SERVER_ACTS, type ServerAct, WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';

type ThingOf<Name extends string> = Name extends `${infer Thing}:${string}` ? Thing : never;

export type WorkspaceThing = ThingOf<WorkspaceAct>;
export type ServerThing = ThingOf<ServerAct>;

export const WORKSPACE_THINGS: readonly WorkspaceThing[] = [
  'workspace',
  'rule',
  'request',
  'template',
  'environment',
  'workflow',
  'mock',
  'spec',
  'file',
  'script',
  'certificate',
  'activity',
  'cookie',
  'member',
  'git',
];

export const SERVER_THINGS: readonly ServerThing[] = [
  'user',
  'token',
  'audit',
  'license',
  'cli',
  'server',
  'workspace',
];

export function workspaceActsOf(thing: WorkspaceThing): WorkspaceAct[] {
  return WORKSPACE_ACTS.filter((act) => act.startsWith(`${thing}:`));
}

export function serverActsOf(thing: ServerThing): ServerAct[] {
  return SERVER_ACTS.filter((act) => act.startsWith(`${thing}:`));
}
