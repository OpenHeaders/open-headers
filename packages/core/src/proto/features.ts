/**
 * The two features of an edition the census follows — `field_presence`
 * and `message_encoding` — and the one rule that settles a field's
 * `presence` and `delimited` by its file's version. Both readers of a
 * file ask it: the `.proto` text's and the compiled descriptor's.
 */

import type { ProtoField } from './types';

/** What an option says of the two features; null where it says nothing. */
export interface ProtoFeatureSettings {
  implicitPresence: boolean | null;
  delimited: boolean | null;
}

export function noProtoFeatures(): ProtoFeatureSettings {
  return { implicitPresence: null, delimited: null };
}

/**
 * Settle a field by its file's version: proto3 has presence under
 * `optional` alone, proto2 (and a file that declares nothing) on every
 * field, an edition unless the field's `field_presence` — its own,
 * else the file's — is implicit. A group is delimited as declared, an
 * edition's field by its `message_encoding`.
 */
export function settleProtoField(
  field: ProtoField,
  syntax: string | null,
  own: ProtoFeatureSettings,
  file: ProtoFeatureSettings,
): void {
  const proto2 = syntax === null || syntax === 'proto2';
  const labelled = field.label === 'optional' || field.label === 'required';
  if (proto2 || syntax === 'proto3') {
    field.presence = proto2 || labelled;
    return;
  }
  field.presence = labelled || !(own.implicitPresence ?? file.implicitPresence ?? false);
  field.delimited = field.delimited || (own.delimited ?? file.delimited ?? false);
}
