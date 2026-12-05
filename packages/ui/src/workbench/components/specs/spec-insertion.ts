/**
 * What an outline row's Add writes into a spec's text — the one shape
 * every format's planner answers with, and the one the spec's tab
 * applies as a single undoable edit.
 */
export interface SpecInsertion {
  /** Character offset the text inserts at. */
  offset: number;
  text: string;
  /** Editable token's absolute offsets after insertion — the caller
   *  selects it so the user can type the real name straight away. */
  selectionStart: number;
  selectionEnd: number;
}
