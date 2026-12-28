/**
 * Commands to a spec's editor tab from outside it — the sidebar's
 * outline rows put the caret on the part they name, and their `+` adds
 * a part to the text; the tab's own page asks the same way, and for a
 * part's name written anew, a part taken out, a field a part does not
 * say yet, a plain value saying another text, a part a list of names
 * names from now on or no longer, a value a list of plain values holds
 * from now on or no longer, whose a part's ways to sign in are, a scheme
 * a way to sign in needs from now on or no longer, another name for an
 * entry that is no part with a row of its own, such an entry a part
 * holds from now on or no longer, an item a list holds from now on that
 * is written in place and has no row either, a value of data written
 * anew whole, a schema written in place written as a reference to a
 * reusable one, and a step back or forward through the text's own undo
 * history.
 *
 * A row of the sidebar says that it asked (`fromRows`): the row marked
 * there follows where its own rows lead, under the tab's page too, where
 * nothing else moves it (`spec-live-caret`).
 *
 * A command names an outline key or a part's own names, never an
 * offset: the tab resolves them against its OWN text, so a row drawn
 * from the saved text still lands right in a tab that holds unsaved
 * edits. A
 * command for a spec whose tab is not open yet parks until that tab's
 * editor is up and takes it, exactly once (the workflow-status-reveal
 * posture); a later command for the same spec replaces a parked one.
 */

import type {
  SpecPartData,
  SpecPartEntry,
  SpecPartField,
  SpecPartItem,
  SpecPartListed,
  SpecPartMember,
  SpecPartName,
  SpecPartScheme,
  SpecPartShared,
  SpecPartValue,
  SpecPartWays,
} from './spec-insertion';
import type { SpecInsertTarget } from './spec-outline-insert';

export type SpecEditorCommand =
  /** Put the caret on the part with this outline key and mark its section. */
  | { kind: 'reveal'; outlineKey: string; fromRows?: true }
  /** Add a scaffolded part to the text. */
  | { kind: 'insert'; target: SpecInsertTarget; fromRows?: true }
  /** Write another name for the part with this outline key, and for every reference of the text that goes through it. */
  | { kind: 'rename'; outlineKey: string; name: string }
  /** Take the part with this outline key out of the text. */
  | { kind: 'remove'; outlineKey: string }
  /** Write a field a part does not say yet; the part is named by where it is written, which the tab finds in its own text. */
  | { kind: 'field'; field: SpecPartField }
  /** Write another text for a plain value; the value is named by where it is written, which the tab finds in its own text. */
  | { kind: 'value'; value: SpecPartValue }
  /** Write a part into a list of names, or take it out; the tab finds the list and the part's reference in its own text. */
  | { kind: 'listed'; listed: SpecPartListed }
  /** Write a value into a list of plain values, or take it out; the tab finds the list and the item in its own text. */
  | { kind: 'member'; member: SpecPartMember }
  /** Write whose a part's ways to sign in are; the tab finds the part's own list, and the document's ways, in its own text. */
  | { kind: 'ways'; ways: SpecPartWays }
  /** Give a way to sign in a scheme, a list of ways one more, or take a scheme out; the tab finds the way in its own text. */
  | { kind: 'scheme'; scheme: SpecPartScheme }
  /** Name anew an entry that has no row, with every reference through it; the tab finds it in its own text. */
  | { kind: 'name'; named: SpecPartName }
  /** Write an entry that has no row under the part that holds it, or take it out; the tab finds its place in its own text. */
  | { kind: 'entry'; entry: SpecPartEntry }
  /** Write an item that has no row, in place, into a list under a name; the tab finds the list in its own text. */
  | { kind: 'item'; item: SpecPartItem }
  /** Write a value of data anew whole, as the JSON it was typed as; the tab finds the value in its own text. */
  | { kind: 'data'; data: SpecPartData }
  /** Write a schema written in place as a reference to a reusable one, made of it or held already; the tab finds it in its own text. */
  | { kind: 'shared'; shared: SpecPartShared }
  /** Step through the text's undo history. */
  | { kind: 'history'; step: SpecHistoryStep };

export type SpecHistoryStep = 'undo' | 'redo';

const pending = new Map<string, SpecEditorCommand>();
const listeners = new Map<string, Set<() => void>>();

export function postSpecEditorCommand(specUid: string, command: SpecEditorCommand): void {
  pending.set(specUid, command);
  for (const listener of listeners.get(specUid) ?? []) listener();
}

/** Consume the spec's pending command (once). */
export function takeSpecEditorCommand(specUid: string): SpecEditorCommand | null {
  const taken = pending.get(specUid) ?? null;
  pending.delete(specUid);
  return taken;
}

/** Observe posts for one spec — fired after the command is parked. Returns unsubscribe. */
export function subscribeSpecEditorCommands(specUid: string, listener: () => void): () => void {
  const held = listeners.get(specUid) ?? new Set<() => void>();
  held.add(listener);
  listeners.set(specUid, held);
  return () => {
    held.delete(listener);
    if (held.size === 0 && listeners.get(specUid) === held) listeners.delete(specUid);
  };
}

export function __resetSpecEditorCommandsForTests(): void {
  pending.clear();
  listeners.clear();
}
