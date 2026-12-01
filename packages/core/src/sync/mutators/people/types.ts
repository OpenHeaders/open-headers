/**
 * People mutator catalog — routing constants.
 *
 * Singleton entity: one record per workspace at the fixed id
 * `PEOPLE_ID`, holding a row for each person whose work the workspace
 * shows. Set-member identity is the person's id. The server alone
 * writes it (the Permissions plan, section 2).
 */

/** Routing key carried on every people mutation envelope. */
export const PEOPLE_ENTITY_TYPE = 'people';

/** Set path holding the rows on the people entity. */
export const PEOPLE_ROWS_PATH = 'rows';

/** Fixed singleton id — every workspace has exactly one of these. */
export const PEOPLE_ID = 'people';
