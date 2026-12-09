/**
 * Who asked a host to run a send or open a session — a fact the DOOR
 * states, the door being the place the ask came into this host through.
 * It is never read from the frame the ask carried: a frame says which
 * workspace it means, and anyone may name any workspace.
 *
 *   • `own-window`  — a person, in this host's own window (the desktop
 *     app's window over its bridge, the served tab's own page).
 *   • `other-host`  — another host's send, through the door for peers.
 *   • `script`      — a script's own `oh.sendRequest`, through the host
 *     that answers its calls.
 *
 * An agent's tool call, a schedule's fire and the command line come
 * through no door of these: they reach a script only by the read-only
 * tier, which runs Safe whoever started it.
 */
export type ExecuteAsker = 'own-window' | 'other-host' | 'script';

/**
 * The one rule: the host-local script mode a person chose for a
 * workspace is theirs, for the sends they start in this host's own
 * window. Every other asker's script runs Safe or not at all.
 */
export function askerRidesScriptModeSetting(asker: ExecuteAsker): boolean {
  return asker === 'own-window';
}
