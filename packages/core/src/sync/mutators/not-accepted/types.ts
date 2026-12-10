/**
 * "Not accepted" mutator catalog — routing constants.
 *
 * Singleton entity: one record per workspace at the fixed id
 * `NOT_ACCEPTED_ID`, holding an entry for each item a person changed on
 * this host and the server did not accept (the Permissions plan,
 * section 5). Set-member identity is the item's kind and id, so an item
 * has one entry.
 *
 * Never on any wire in either direction (`HOST_LOCAL_ENTITY_TYPES`):
 * what was refused here is this host's own to keep. It has no slot in a
 * snapshot, and neither git's files nor an export name it. No side
 * effects.
 */

/** Routing key carried on every not-accepted mutation envelope. */
export const NOT_ACCEPTED_ENTITY_TYPE = 'not-accepted';

/** Set path holding the entries on the record. */
export const NOT_ACCEPTED_ENTRIES_PATH = 'entries';

/** Fixed singleton id — every workspace has exactly one of these. */
export const NOT_ACCEPTED_ID = 'not-accepted';
