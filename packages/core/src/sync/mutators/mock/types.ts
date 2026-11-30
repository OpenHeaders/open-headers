/**
 * Mock mutator catalog — routing constants.
 *
 * A Mock is scalar fields (`name`, `key`, `port`, `allowedOrigins`,
 * `callerKey`) plus one set-modeled path: `routes`. Set-member identity
 * = the route's stable `uid`, and the member is the whole route row —
 * its answers ride inside it, so a write to one answer re-emits its
 * route (LWW per route, the rule condition's trade-off). Two surfaces
 * editing two routes converge on both; the order of routes is
 * parent-owned, by order key.
 *
 * `allowedOrigins` is a whole-list scalar: the list is short and saved
 * as one value.
 *
 * No side effects: a stored mock compiles into nothing. A running mock
 * is the place's copy, handed over at Start.
 */

/** Routing key carried on every mock mutation envelope. */
export const MOCK_ENTITY_TYPE = 'mock';

/** Set path holding the routes on a mock entity. */
export const MOCK_ROUTES_PATH = 'routes';

/** Scalar path holding the allowed origins — one value, never flattened. */
export const MOCK_ALLOWED_ORIGINS_PATH = 'allowedOrigins';
