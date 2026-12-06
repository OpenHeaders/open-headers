/**
 * A host's egress rule — the door a server's composition comes through:
 * the administrator's list as its config reads it, and the rule's
 * install at the start. Nothing behind it opens a store, so a config
 * module bundled without one reads a list through it.
 */

export { type EgressRuleSettings, installEgressRule } from './install';
export { EMPTY_PRIVATE_ALLOW_LIST, type PrivateAllowList, parsePrivateAllowList } from './private-allow-list';
