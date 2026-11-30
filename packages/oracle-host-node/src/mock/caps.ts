/**
 * What a running mock may hold (the mocks plan — caps at the place): the
 * runner shares the engine's process with sync and sign-in.
 */

/** The largest body a call may carry; past it the call is refused. */
export const MOCK_CALL_BODY_CAP_BYTES = 8 * 1024 * 1024;

/** The largest a mock's store may grow, across its lists. */
export const MOCK_STORE_CAP_BYTES = 8 * 1024 * 1024;

/** The connections one mock keeps open at once. */
export const MOCK_MAX_CONNECTIONS = 256;

/** The calls a mock's log keeps, the latest first to stay. */
export const MOCK_LOG_ROWS = 500;

/** Body characters the logs hold across every mock — the workflow runs' budget. */
export const MOCK_LOG_BODY_BUDGET = 32 * 1024 * 1024;
