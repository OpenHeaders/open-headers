/**
 * How the parts of the rules file's check say a refusal: by its reason
 * and where in the file it is. The refusal itself — the closed list of
 * reasons, what each is about, its line — is the plain data that leaves
 * the room (`../../rules-file-refusal`).
 */

import type { RulesFileRefusalReason } from '../../rules-file-refusal';

/** A place in a rules file as its keys and indexes from the top. */
export type RulesFilePath = ReadonlyArray<string | number>;

/** How a part of the check says a refusal, by where in the file it is. */
export type Refuse = (reason: RulesFileRefusalReason, path: RulesFilePath, about?: string) => void;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
