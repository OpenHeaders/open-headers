/**
 * The functional roles a directory user may hold beside their primary
 * role — entries of `OrgMembership.functionalRoles`, toggled per user on
 * the server's admin surface.
 */

/**
 * Grants a directory user the creation of workspaces. A directory
 * `owner` or `admin` and the operator hold it implicitly.
 */
export const WORKSPACE_CREATE_FUNCTIONAL_ROLE = 'workspace.create';

/**
 * Grants a directory user the administration of the server (the
 * front-door plan §4.4 / O5). The operator holds it implicitly.
 *
 * Deliberately NOT implied by an `owner`/`admin` primary role the way
 * workspace creation is: org role is about the Org, administration is
 * about the box, and every directory user sits in the server's single
 * Org — the implication would make everyone an admin.
 */
export const DAEMON_ADMIN_FUNCTIONAL_ROLE = 'daemon.admin';
