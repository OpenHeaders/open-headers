/**
 * What a plain value of a spec's text can be written as — the shapes,
 * whatever format the text is of. The door that answers by a place is
 * `spec-value-kinds`.
 */

/** A part of the text a value can name: read by its name, written as a pointer to where it is. */
export interface SpecValuePart {
  /** The pointer to the part, as the text writes one. */
  written: string;
  name: string;
  /** Quiet text beside the name: where a channel is reached. */
  detail?: string;
  /** Whether the value names it now. */
  said: boolean;
}

export type SpecValueKind =
  /** Any text. */
  | { kind: 'text' }
  /** A number, as the text's syntax writes one. */
  | { kind: 'number' }
  /** One of a set and no other, each as the text writes it. */
  | { kind: 'oneOf'; values: readonly string[] }
  /** One of the text's own parts, in the order the text writes them. */
  | { kind: 'part'; parts: readonly SpecValuePart[] };
